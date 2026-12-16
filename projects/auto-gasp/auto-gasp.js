(() => {
  const emit = (name) => {
    if (window.goatcounter && typeof window.goatcounter.count === "function") {
      window.goatcounter.count({ path: `evt/${name}`, title: name, event: true });
    }
  };

  const texCache = new Map();
  function tex(expr) {
    if (texCache.has(expr)) return texCache.get(expr);
    let html;
    if (window.katex && typeof window.katex.renderToString === "function") {
      html = window.katex.renderToString(expr, { throwOnError: false });
    } else {
      html = `<em>${expr.replace(/\\chi\^2_\\nu/g, "χ²ᵥ").replace(/_/g, "")}</em>`;
    }
    texCache.set(expr, html);
    return html;
  }

  function setupHiDPICanvas(canvas, logicalW, logicalH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function bnApprox(n) {
    return 2.0 * n - 1.0 / 3.0 + 4.0 / (405.0 * Math.max(0.3, n));
  }

  /* ==========================================================================
     ANIMATION 1: Unmasked Neighbor Bias vs. SExtractor S2.SEGM Mask (#context)
     ========================================================================== */
  const maskRoot = document.querySelector("[data-mask-primer]");
  if (maskRoot) {
    const raw2dCanvas = maskRoot.querySelector("[data-mask-2d-raw]");
    const raw1dCanvas = maskRoot.querySelector("[data-mask-1d-raw]");
    const clean2dCanvas = maskRoot.querySelector("[data-mask-2d-clean]");
    const clean1dCanvas = maskRoot.querySelector("[data-mask-1d-clean]");

    const rawStatEl = maskRoot.querySelector("[data-mask-stat-raw]");
    const cleanStatEl = maskRoot.querySelector("[data-mask-stat-clean]");
    const statusEl = maskRoot.querySelector("[data-mask-status]");

    const presetBtns = Array.from(maskRoot.querySelectorAll("[data-mask-preset]"));
    const fluxSlider = maskRoot.querySelector("[data-mask-flux]");
    const sepSlider = maskRoot.querySelector("[data-mask-sep]");
    const fluxValEl = maskRoot.querySelector("[data-mask-flux-val]");
    const sepValEl = maskRoot.querySelector("[data-mask-sep-val]");

    if (raw2dCanvas && raw1dCanvas && clean2dCanvas && clean1dCanvas) {
      const W2 = 460, H2 = 178;
      const W1 = 460, H1 = 166;
      const r2Ctx = setupHiDPICanvas(raw2dCanvas, W2, H2);
      const r1Ctx = setupHiDPICanvas(raw1dCanvas, W1, H1);
      const c2Ctx = setupHiDPICanvas(clean2dCanvas, W2, H2);
      const c1Ctx = setupHiDPICanvas(clean1dCanvas, W1, H1);

      const PRESETS = {
        companion: { flux: 0.65, sep: 22 },
        brightstar: { flux: 1.25, sep: 19 },
        close: { flux: 0.85, sep: 14 }
      };

      const TRUE_RE = 2.83;
      const TRUE_N = 2.67;
      const PXS = 0.396;
      const prefersReduced =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let neighborFlux = PRESETS.companion.flux;
      let sepPx = PRESETS.companion.sep;
      let sweepR = prefersReduced ? 8.4 : 1.2;
      let sweepDir = 1;
      let lastTs = performance.now();
      let isVisible = true;
      let lastStatusKey = "";

      // Pre-render subtle astronomical background sky grain once onto an offscreen canvas
      const skyBg = document.createElement("canvas");
      skyBg.width = W2;
      skyBg.height = H2;
      {
        const sctx = skyBg.getContext("2d");
        sctx.fillStyle = "#08080c";
        sctx.fillRect(0, 0, W2, H2);
        let s = 4219;
        const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
        for (let i = 0; i < 650; i++) {
          const x = rnd() * W2;
          const y = rnd() * H2;
          const a = 0.04 + rnd() * 0.08;
          sctx.fillStyle = `rgba(220, 224, 232, ${a.toFixed(3)})`;
          sctx.fillRect(x, y, 1.5, 1.5);
        }
      }

      const sersic1D = (r, re, n) => {
        const bn = bnApprox(n);
        return Math.exp(-bn * (Math.pow(Math.max(0.05, r) / re, 1.0 / n) - 1.0));
      };

      const neighborBump = (rArc) => {
        const sepArc = sepPx * PXS;
        const sig = 1.45;
        return neighborFlux * 0.48 * Math.exp(-((rArc - sepArc) * (rArc - sepArc)) / (2 * sig * sig));
      };

      const biasedParams = () => {
        const proximity = Math.max(0.15, 1.0 - (sepPx - 10) / 28);
        const reBias = TRUE_RE * (1.0 + neighborFlux * proximity * 0.42);
        const nBias = Math.max(1.1, TRUE_N - neighborFlux * proximity * 0.62);
        return { reBias, nBias };
      };

      const syncSliders = () => {
        if (fluxSlider) fluxSlider.value = String(neighborFlux);
        if (sepSlider) sepSlider.value = String(sepPx);
        if (fluxValEl) fluxValEl.textContent = `${Math.round(neighborFlux * 100)}%`;
        if (sepValEl) sepValEl.textContent = `${sepPx} px (${(sepPx * PXS).toFixed(1)}")`;
      };

      const updateBanner = () => {
        const { reBias, nBias } = biasedParams();
        const rePct = Math.round(((reBias - TRUE_RE) / TRUE_RE) * 100);
        const key = `${neighborFlux.toFixed(2)}|${sepPx}|${sweepR.toFixed(1)}`;
        if (key === lastStatusKey) return;
        lastStatusKey = key;

        if (rawStatEl) {
          rawStatEl.innerHTML = `Biased ${tex("R_e")} = ${reBias.toFixed(2)}" (+${rePct}%)`;
        }
        if (cleanStatEl) {
          cleanStatEl.innerHTML = `True ${tex("R_e")} = ${TRUE_RE.toFixed(2)}" · ${tex("n")} = ${TRUE_N.toFixed(2)}`;
        }

        if (statusEl) {
          const line1 = `<span class="ag-status-line"><strong>Setup:</strong> Neighbor at <strong>${Math.round(neighborFlux * 100)}%</strong> brightness, <strong>${sepPx} px</strong> (${(sepPx * PXS).toFixed(1)}") away · test ring ${tex("r")} = <strong>${sweepR.toFixed(1)}"</strong>.</span>`;
          const line2 = `<span class="ag-status-line"><strong>Unmasked (Left):</strong> Extra starlight pulls outer rings up, making the galaxy look larger (${tex("R_e")} = <strong>${reBias.toFixed(2)}"</strong>, +${rePct}%) and flatter (${tex("n")} = <strong>${nBias.toFixed(2)}</strong>).</span>`;
          const line3 = `<span class="ag-status-line"><strong>Masked (Right):</strong> <code>S2.SEGM</code> blocks the intruder while sparing the center—recovering true size ${tex("R_e")} = <strong>${TRUE_RE.toFixed(2)}"</strong> and ${tex("n")} = <strong>${TRUE_N.toFixed(2)}</strong>.</span>`;
          statusEl.innerHTML = `${line1}${line2}${line3}`;
        }
      };

      function draw2DCutout(ctx, isMasked) {
        ctx.clearRect(0, 0, W2, H2);
        ctx.drawImage(skyBg, 0, 0);

        const cx = W2 * 0.43;
        const cy = H2 * 0.54;
        const pxScale = 2.05;

        // Target galaxy (centered cleanly at (0, 0) in translated coordinates)
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1.26, 0.88);
        const gGrad = ctx.createRadialGradient(0, 0, 1.5, 0, 0, 56);
        gGrad.addColorStop(0.0, "#ffffff");
        gGrad.addColorStop(0.22, "rgba(254, 240, 199, 0.94)");
        gGrad.addColorStop(0.50, "rgba(229, 168, 85, 0.56)");
        gGrad.addColorStop(0.78, "rgba(208, 143, 57, 0.20)");
        gGrad.addColorStop(1.0, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = gGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 56, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Subtle center label for target galaxy
        ctx.fillStyle = "rgba(237, 237, 239, 0.78)";
        ctx.font = "600 9.5px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText("TARGET GALAXY", cx, cy + 56);

        // Neighbor object at sepPx
        const nx = cx + sepPx * pxScale;
        const ny = cy - 12;
        const nRad = 15 + neighborFlux * 16;

        if (!isMasked) {
          const nGrad = ctx.createRadialGradient(nx, ny, 1, nx, ny, nRad);
          nGrad.addColorStop(0, "rgba(255, 255, 255, 0.96)");
          nGrad.addColorStop(0.36, `rgba(248, 113, 113, ${Math.min(0.78, 0.25 + neighborFlux * 0.45)})`);
          nGrad.addColorStop(0.75, "rgba(248, 113, 113, 0.14)");
          nGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = nGrad;
          ctx.beginPath();
          ctx.arc(nx, ny, nRad, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#fca5a5";
          ctx.font = "600 9px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText("INTRUDER", nx, ny + nRad + 10);
        } else {
          // Masked out by S2.SEGM.fits
          ctx.fillStyle = "rgba(32, 32, 38, 0.95)";
          ctx.strokeStyle = "#d08f39";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(nx, ny, Math.max(13, nRad * 0.72), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = "#e5a855";
          ctx.font = "600 9px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText("MASKED", nx, ny + 3);
        }

        // Sweeping isophote ellipse
        const rx = (sweepR / PXS) * pxScale * 1.15;
        const ry = rx * 0.74;
        ctx.strokeStyle = isMasked ? "#34d399" : "#f87171";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#9b9ba5";
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillText("81×81 Cutout (0.396\"/px)", 12, 18);
        ctx.fillStyle = isMasked ? "#34d399" : "#f87171";
        ctx.textAlign = "right";
        ctx.fillText(`r = ${sweepR.toFixed(1)}"`, W2 - 12, 18);
      }

      function draw1DProfile(ctx, isMasked) {
        ctx.clearRect(0, 0, W1, H1);
        const padL = 44, padR = 14, padT = 16, padB = 26;
        const pw = W1 - padL - padR;
        const ph = H1 - padT - padB;
        const logMin = -2.2, logMax = 1.4;

        const yForLog = (val) => {
          const lv = Math.max(logMin, Math.min(logMax, Math.log10(Math.max(1e-3, val))));
          return padT + ph - ((lv - logMin) / (logMax - logMin)) * ph;
        };

        ctx.strokeStyle = "#202027";
        ctx.lineWidth = 1;
        [-2, -1, 0, 1].forEach((exp) => {
          const y = padT + ph - ((exp - logMin) / (logMax - logMin)) * ph;
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + pw, y);
          ctx.stroke();
          ctx.fillStyle = "#9b9ba5";
          ctx.font = "500 9.5px 'JetBrains Mono', monospace";
          ctx.textAlign = "right";
          ctx.fillText(`10^${exp}`, padL - 6, y + 3);
        });

        // True uncontaminated target profile (dashed faint white)
        ctx.save();
        ctx.strokeStyle = "rgba(237, 237, 239, 0.45)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const r = 0.2 + (i / 100) * 12.8;
          const x = padL + (r / 13) * pw;
          const y = yForLog(sersic1D(r, TRUE_RE, TRUE_N));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();

        // Active measured profile
        ctx.strokeStyle = isMasked ? "#34d399" : "#f87171";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i <= 110; i++) {
          const r = 0.2 + (i / 110) * 12.8;
          const x = padL + (r / 13) * pw;
          const val = isMasked
            ? sersic1D(r, TRUE_RE, TRUE_N)
            : sersic1D(r, TRUE_RE, TRUE_N) + neighborBump(r);
          const y = yForLog(val);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Sweep line
        const sx = padL + (sweepR / 13) * pw;
        ctx.strokeStyle = "rgba(229, 168, 85, 0.55)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx, padT);
        ctx.lineTo(sx, padT + ph);
        ctx.stroke();

        ctx.fillStyle = "#9b9ba5";
        ctx.font = "500 9.5px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        [0, 3, 6, 9, 12].forEach((rv) => {
          ctx.fillText(`${rv}"`, padL + (rv / 13) * pw, padT + ph + 14);
        });
        ctx.fillText("Isophote Radius (arcsec)", padL + pw / 2, H1 - 3);
      }

      presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const cfg = PRESETS[btn.dataset.maskPreset];
          if (!cfg) return;
          neighborFlux = cfg.flux;
          sepPx = cfg.sep;
          syncSliders();
          presetBtns.forEach((b) => {
            const act = b === btn;
            b.classList.toggle("is-active", act);
            b.setAttribute("aria-pressed", String(act));
          });
          draw2DCutout(r2Ctx, false);
          draw1DProfile(r1Ctx, false);
          draw2DCutout(c2Ctx, true);
          draw1DProfile(c1Ctx, true);
          updateBanner();
          emit(`autogasp-mask-${btn.dataset.maskPreset}`);
        });
      });

      const onSlider = () => {
        if (fluxSlider) neighborFlux = Number(fluxSlider.value);
        if (sepSlider) sepPx = Number(sepSlider.value);
        syncSliders();
        presetBtns.forEach((b) => {
          b.classList.remove("is-active");
          b.setAttribute("aria-pressed", "false");
        });
        draw2DCutout(r2Ctx, false);
        draw1DProfile(r1Ctx, false);
        draw2DCutout(c2Ctx, true);
        draw1DProfile(c1Ctx, true);
        updateBanner();
      };
      if (fluxSlider) fluxSlider.addEventListener("input", onSlider);
      if (sepSlider) sepSlider.addEventListener("input", onSlider);

      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((e) => e.isIntersecting);
          if (isVisible) lastTs = performance.now();
        },
        { threshold: 0.05 }
      );
      observer.observe(maskRoot);

      function loopMask(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        if (isVisible && !prefersReduced) {
          sweepR += sweepDir * dt * 2.1;
          if (sweepR >= 11.8) { sweepR = 11.8; sweepDir = -1; }
          if (sweepR <= 1.0) { sweepR = 1.0; sweepDir = 1; }
          draw2DCutout(r2Ctx, false);
          draw1DProfile(r1Ctx, false);
          draw2DCutout(c2Ctx, true);
          draw1DProfile(c1Ctx, true);
          updateBanner();
        }
        requestAnimationFrame(loopMask);
      }

      syncSliders();
      draw2DCutout(r2Ctx, false);
      draw1DProfile(r1Ctx, false);
      draw2DCutout(c2Ctx, true);
      draw1DProfile(c1Ctx, true);
      updateBanner();
      if (!prefersReduced) requestAnimationFrame(loopMask);
    }
  }

  /* ==========================================================================
     ANIMATION 2: Live 2D Sérsic GALFIT + 1D Isophotal Fit Lab (#counterfactuals)
     ========================================================================== */
  const sersicRoot = document.querySelector("[data-sersic-sim]");
  if (sersicRoot) {
    const mainCanvas = sersicRoot.querySelector("[data-sersic-main]");
    const modelCanvas = sersicRoot.querySelector("[data-sersic-model]");
    const resCanvas = sersicRoot.querySelector("[data-sersic-res]");
    const isoCanvas = sersicRoot.querySelector("[data-sersic-1d]");

    const presetBtns = Array.from(sersicRoot.querySelectorAll("[data-sersic-preset]"));
    const fitBtn = sersicRoot.querySelector("[data-sersic-autofit]");
    const misfitBtn = sersicRoot.querySelector("[data-sersic-misfit]");

    const reSlider = sersicRoot.querySelector("[data-sersic-re]");
    const nSlider = sersicRoot.querySelector("[data-sersic-n]");
    const qSlider = sersicRoot.querySelector("[data-sersic-q]");
    const reValEl = sersicRoot.querySelector("[data-sersic-re-val]");
    const nValEl = sersicRoot.querySelector("[data-sersic-n-val]");
    const qValEl = sersicRoot.querySelector("[data-sersic-q-val]");

    const mainStatEl = sersicRoot.querySelector("[data-sersic-main-stat]");
    const modelStatEl = sersicRoot.querySelector("[data-sersic-model-stat]");
    const resStatEl = sersicRoot.querySelector("[data-sersic-res-stat]");
    const isoStatEl = sersicRoot.querySelector("[data-sersic-1d-stat]");
    const statusEl = sersicRoot.querySelector("[data-sersic-status]");

    if (mainCanvas && modelCanvas && resCanvas) {
      const GRID = 81;
      const PXS = 0.396;
      const CW = 280, CH = 246;
      const IW = 940, IH = 224;
      const mCtx = setupHiDPICanvas(mainCanvas, CW, CH);
      const dCtx = setupHiDPICanvas(modelCanvas, CW, CH);
      const rCtx = setupHiDPICanvas(resCanvas, CW, CH);
      const iCtx = isoCanvas ? setupHiDPICanvas(isoCanvas, IW, IH) : null;

      // Offscreen 81x81 pixel buffers rendered crisply
      const makeOffscreen = () => {
        const oc = document.createElement("canvas");
        oc.width = GRID;
        oc.height = GRID;
        return { oc, octx: oc.getContext("2d"), img: oc.getContext("2d").createImageData(GRID, GRID) };
      };
      const offMain = makeOffscreen();
      const offModel = makeOffscreen();
      const offRes = makeOffscreen();

      const PRESETS = {
        sample: { label: "RD=133.256 (Elliptical)", re: 2.83, n: 2.67, q: 0.72 },
        relic: { label: "Compact Relic (Red Nugget)", re: 1.40, n: 3.80, q: 0.80 },
        disk: { label: "Exponential Disk", re: 4.10, n: 1.05, q: 0.56 }
      };

      const prefersReduced2 =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let target = { ...PRESETS.sample };
      let trialRe = prefersReduced2 ? PRESETS.sample.re : 4.40;
      let trialN = prefersReduced2 ? PRESETS.sample.n : 1.40;
      let trialQ = prefersReduced2 ? PRESETS.sample.q : 0.56;
      let autoFitting = !prefersReduced2;
      let isVisible = true;
      let lastTs = performance.now();
      let lastUiKey = "";

      // Fixed sky noise field (mean 0, sigma ~0.045)
      const skyNoise = new Float32Array(GRID * GRID);
      let seed = 133256;
      const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
      for (let i = 0; i < skyNoise.length; i++) {
        const u = Math.max(1e-6, rand()), v = rand();
        skyNoise[i] = 0.045 * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
      }

      const mainField = new Float32Array(GRID * GRID);
      const modelField = new Float32Array(GRID * GRID);
      let radialDataBins = [];

      const sersicVal = (rArc, reArc, n) => {
        const bn = bnApprox(n);
        return Math.exp(-bn * (Math.pow(Math.max(0.08, rArc) / reArc, 1.0 / n) - 1.0));
      };

      function renderSersicGrid(arr, reArc, n, q, addNoise) {
        const rePx = reArc / PXS;
        const bn = bnApprox(n);
        const half = (GRID - 1) / 2;
        for (let y = 0; y < GRID; y++) {
          const dy = (y - half) / q;
          for (let x = 0; x < GRID; x++) {
            const dx = x - half;
            const r = Math.sqrt(dx * dx + dy * dy + 0.6); // PSF core softening
            const val = Math.exp(-bn * (Math.pow(r / rePx, 1.0 / n) - 1.0));
            const idx = y * GRID + x;
            arr[idx] = addNoise ? Math.max(-0.1, val + skyNoise[idx]) : val;
          }
        }
      }

      function computeRadialBins() {
        const bins = [];
        const half = (GRID - 1) / 2;
        const nBins = 22;
        for (let b = 0; b < nBins; b++) {
          const rCenter = 0.45 + b * 0.62;
          const rLo = rCenter - 0.31;
          const rHi = rCenter + 0.31;
          let sum = 0, sum2 = 0, cnt = 0;
          for (let y = 0; y < GRID; y++) {
            const dy = (y - half) / target.q;
            for (let x = 0; x < GRID; x++) {
              const dx = x - half;
              const rArc = Math.sqrt(dx * dx + dy * dy) * PXS;
              if (rArc >= rLo && rArc < rHi) {
                const v = Math.max(0.004, mainField[y * GRID + x]);
                sum += v;
                sum2 += v * v;
                cnt++;
              }
            }
          }
          if (cnt > 0) {
            const mean = sum / cnt;
            const std = Math.sqrt(Math.max(1e-5, sum2 / cnt - mean * mean)) / Math.sqrt(cnt);
            bins.push({ r: rCenter, mean, err: Math.max(0.008, std) });
          }
        }
        radialDataBins = bins;
      }

      function paintGrayscale(off, arr, minV, maxV) {
        const d = off.img.data;
        const span = Math.max(1e-4, maxV - minV);
        for (let i = 0; i < arr.length; i++) {
          const norm = (arr[i] - minV) / span;
          const g = Math.max(0, Math.min(255, Math.round(Math.pow(Math.max(0, norm), 0.52) * 255)));
          const p = i * 4;
          d[p] = g;
          d[p + 1] = g;
          d[p + 2] = g;
          d[p + 3] = 255;
        }
        off.octx.putImageData(off.img, 0, 0);
      }

      function paintResidual(off, mainArr, modArr) {
        const d = off.img.data;
        let chiSum = 0;
        const sigma = 0.064;
        for (let i = 0; i < mainArr.length; i++) {
          const res = mainArr[i] - modArr[i];
          chiSum += (res * res) / (sigma * sigma);
          const norm = 0.5 + res * 1.45;
          const g = Math.max(0, Math.min(255, Math.round(norm * 255)));
          const p = i * 4;
          d[p] = g;
          d[p + 1] = g;
          d[p + 2] = g;
          d[p + 3] = 255;
        }
        off.octx.putImageData(off.img, 0, 0);
        return chiSum / (mainArr.length - 4);
      }

      function drawStampToCanvas(ctx, off, labelText) {
        ctx.clearRect(0, 0, CW, CH);
        ctx.fillStyle = "#08080b";
        ctx.fillRect(0, 0, CW, CH);
        const pad = 16;
        const size = Math.min(CW - 2 * pad, CH - 34);
        const ox = (CW - size) / 2;
        const oy = 12;
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(off.oc, ox, oy, size, size);
        ctx.strokeStyle = "#26262c";
        ctx.lineWidth = 1;
        ctx.strokeRect(ox, oy, size, size);
        ctx.fillStyle = "#9b9ba5";
        ctx.font = "500 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText(labelText, CW / 2, oy + size + 16);
      }

      function draw1DIsophotalFit(converged) {
        if (!iCtx) return 0;
        const ctx = iCtx;
        ctx.clearRect(0, 0, IW, IH);
        ctx.fillStyle = "#08080b";
        ctx.fillRect(0, 0, IW, IH);

        const padL = 56, padR = 20, padT = 16;
        const splitY = 142;
        const resTop = 156, resBot = IH - 26;
        const pw = IW - padL - padR;
        const topH = splitY - padT;
        const resH = resBot - resTop;
        const rMax = 14.0;
        const logMin = -2.4, logMax = 1.4;

        const xForR = (r) => padL + (r / rMax) * pw;
        const yForLog = (val) => {
          const lv = Math.max(logMin, Math.min(logMax, Math.log10(Math.max(1e-3, val))));
          return padT + topH - ((lv - logMin) / (logMax - logMin)) * topH;
        };

        // Top grid (log intensity)
        ctx.strokeStyle = "#1c1c22";
        ctx.lineWidth = 1;
        [-2, -1, 0, 1].forEach((exp) => {
          const y = padT + topH - ((exp - logMin) / (logMax - logMin)) * topH;
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + pw, y);
          ctx.stroke();
          ctx.fillStyle = "#9b9ba5";
          ctx.font = "500 9.5px 'JetBrains Mono', monospace";
          ctx.textAlign = "right";
          ctx.fillText(`10^${exp}`, padL - 8, y + 3);
        });

        // Subtle vertical tick for Target R_e vs Trial R_e
        const xTrueRe = xForR(target.re);
        ctx.strokeStyle = "rgba(237, 237, 239, 0.25)";
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(xTrueRe, padT);
        ctx.lineTo(xTrueRe, splitY);
        ctx.stroke();

        const xTrialRe = xForR(trialRe);
        ctx.strokeStyle = "rgba(208, 143, 57, 0.45)";
        ctx.beginPath();
        ctx.moveTo(xTrialRe, padT);
        ctx.lineTo(xTrialRe, splitY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Ellipticity coupling factor along fixed target aperture
        const qFactor = Math.pow(trialQ / target.q, 0.28);

        // Trial 1D Sérsic curve
        ctx.strokeStyle = "#d08f39";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i <= 140; i++) {
          const r = 0.25 + (i / 140) * (rMax - 0.35);
          const x = xForR(r);
          const val = sersicVal(r, trialRe, trialN) * qFactor;
          const y = yForLog(val);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Sampled azimuthal points + error bars from live MAIN stamp
        let sqSum = 0;
        const deltas = [];
        radialDataBins.forEach((pt) => {
          const x = xForR(pt.r);
          const y = yForLog(pt.mean);
          const yHi = yForLog(pt.mean + pt.err);
          const yLo = yForLog(Math.max(0.002, pt.mean - pt.err));

          ctx.strokeStyle = "rgba(237, 237, 239, 0.42)";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x, yHi);
          ctx.lineTo(x, yLo);
          ctx.stroke();

          ctx.fillStyle = "#ededef";
          ctx.beginPath();
          ctx.arc(x, y, 2.8, 0, Math.PI * 2);
          ctx.fill();

          const modVal = sersicVal(pt.r, trialRe, trialN) * qFactor;
          const dLog = Math.log10(Math.max(1e-3, pt.mean)) - Math.log10(Math.max(1e-3, modVal));
          sqSum += dLog * dLog;
          deltas.push({ r: pt.r, dLog });
        });

        const rmsLog = deltas.length ? Math.sqrt(sqSum / deltas.length) : 0;

        // Bottom residual strip
        ctx.fillStyle = "rgba(18, 18, 22, 0.85)";
        ctx.fillRect(padL, resTop, pw, resH);
        const zeroY = resTop + resH / 2;
        ctx.strokeStyle = converged ? "rgba(52, 211, 153, 0.45)" : "#2d2d36";
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(padL, zeroY);
        ctx.lineTo(padL + pw, zeroY);
        ctx.stroke();
        ctx.setLineDash([]);

        const yForRes = (d) => Math.max(resTop + 3, Math.min(resBot - 3, zeroY - (d / 0.85) * (resH * 0.45)));
        ctx.strokeStyle = converged ? "#34d399" : "#f87171";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        deltas.forEach((pt, idx) => {
          const x = xForR(pt.r);
          const y = yForRes(pt.dLog);
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Axis labels & compact legend
        ctx.fillStyle = "#9b9ba5";
        ctx.font = "500 9.5px 'JetBrains Mono', monospace";
        ctx.textAlign = "right";
        ctx.fillText("Δlog I", padL - 8, zeroY + 3);

        ctx.textAlign = "center";
        [0, 2, 4, 6, 8, 10, 12, 14].forEach((rv) => {
          ctx.fillText(`${rv}"`, xForR(rv), IH - 8);
        });

        ctx.textAlign = "right";
        ctx.fillStyle = "#ededef";
        ctx.fillText("● Azimuthal Data (MAIN)", IW - padR, 26);
        ctx.fillStyle = "#d08f39";
        ctx.fillText("— Trial 1D Sérsic Model", IW - padR, 42);
        ctx.fillStyle = converged ? "#34d399" : "#f87171";
        ctx.fillText(`— 1D Residual RMS: ${rmsLog.toFixed(3)} dex`, IW - padR, 58);

        return rmsLog;
      }

      function syncSliders() {
        if (reSlider) reSlider.value = String(trialRe);
        if (nSlider) nSlider.value = String(trialN);
        if (qSlider) qSlider.value = String(trialQ);
        if (reValEl) reValEl.textContent = `${trialRe.toFixed(2)}" (${(trialRe / PXS).toFixed(1)} px)`;
        if (nValEl) nValEl.textContent = trialN.toFixed(2);
        if (qValEl) qValEl.textContent = trialQ.toFixed(2);
      }

      function rebuildTarget() {
        renderSersicGrid(mainField, target.re, target.n, target.q, true);
        paintGrayscale(offMain, mainField, 0, 2.2);
        computeRadialBins();
      }

      function drawAll() {
        renderSersicGrid(modelField, trialRe, trialN, trialQ, false);
        paintGrayscale(offModel, modelField, 0, 2.2);
        const chi2nu = paintResidual(offRes, mainField, modelField);

        const dRe = trialRe - target.re;
        const dN = trialN - target.n;
        const converged = Math.abs(dRe) < 0.08 && Math.abs(dN) < 0.08 && Math.abs(trialQ - target.q) < 0.04;

        drawStampToCanvas(mCtx, offMain, `81×81 px · Target Re=${target.re.toFixed(2)}", n=${target.n.toFixed(2)}`);
        drawStampToCanvas(dCtx, offModel, `Trial Re=${trialRe.toFixed(2)}", n=${trialN.toFixed(2)}, b/a=${trialQ.toFixed(2)}`);
        drawStampToCanvas(rCtx, offRes, `RESIDUAL (MAIN − MODEL) · χ²=${chi2nu.toFixed(3)}`);
        const rmsLog = draw1DIsophotalFit(converged);

        const uiKey = `${target.label}|${trialRe.toFixed(2)}|${trialN.toFixed(2)}|${trialQ.toFixed(2)}|${chi2nu.toFixed(3)}`;
        if (uiKey === lastUiKey) return;
        lastUiKey = uiKey;

        if (mainStatEl) mainStatEl.textContent = `${target.label}`;
        if (modelStatEl) modelStatEl.innerHTML = `${tex("R_e")} = ${trialRe.toFixed(2)}" · ${tex("n")} = ${trialN.toFixed(2)}`;
        if (resStatEl) resStatEl.innerHTML = `${tex("\\chi^2_\\nu")} = ${chi2nu.toFixed(3)}`;
        if (isoStatEl) isoStatEl.innerHTML = `RMS ${tex("\\Delta\\log_{10} I")} = ${rmsLog.toFixed(3)} dex`;

        if (statusEl) {
          const line1 = `<span class="ag-status-line"><strong>Target vs. Model:</strong> True size ${tex("R_e")} = <strong>${target.re.toFixed(2)}"</strong>, sharpness ${tex("n")} = <strong>${target.n.toFixed(2)}</strong>, ${tex("b/a")} = <strong>${target.q.toFixed(2)}</strong> · Trial ${tex("R_e")} = <strong>${trialRe.toFixed(2)}"</strong>, ${tex("n")} = <strong>${trialN.toFixed(2)}</strong>.</span>`;
          const line2 = converged
            ? `<span class="ag-status-line"><strong>Model Match:</strong> Smooth model light matches both the bright center and outer halo across 2D stamps and the 1D curve.</span>`
            : `<span class="ag-status-line"><strong>Mismatch Seen:</strong> ${dN < -0.2 ? `Lower ${tex("n")} under-predicts the bright core and lifts the outer edge.` : `Offset ${tex("R_e")} or ${tex("n")} leaves bright/dark rings in <code>RESIDUAL</code> and tilts the 1D curve.`}</span>`;
          const line3 = `<span class="ag-status-line"><strong>Leftover Error:</strong> ${tex("\\chi^2_\\nu")} = <strong>${chi2nu.toFixed(3)}</strong> (1D RMS <strong>${rmsLog.toFixed(3)} dex</strong>) — ${converged ? "only faint sky static remains." : "adjust sliders or click Auto-Fit Solver."}</span>`;
          statusEl.innerHTML = `${line1}${line2}${line3}`;
        }
      }

      presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const cfg = PRESETS[btn.dataset.sersicPreset];
          if (!cfg) return;
          target = { ...cfg };
          trialRe = Math.min(5.5, Math.max(0.8, target.re + 1.5));
          trialN = Math.max(0.7, target.n - 1.25);
          trialQ = Math.max(0.45, target.q - 0.14);
          autoFitting = true;
          if (fitBtn) { fitBtn.classList.add("is-active"); fitBtn.textContent = "Auto-Fit Solver: ON"; }
          syncSliders();
          presetBtns.forEach((b) => {
            const act = b === btn;
            b.classList.toggle("is-active", act);
            b.setAttribute("aria-pressed", String(act));
          });
          rebuildTarget();
          drawAll();
          emit(`autogasp-sersic-${btn.dataset.sersicPreset}`);
        });
      });

      if (fitBtn) {
        fitBtn.addEventListener("click", () => {
          autoFitting = !autoFitting;
          fitBtn.classList.toggle("is-active", autoFitting);
          fitBtn.textContent = autoFitting ? "Auto-Fit Solver: ON" : "Auto-Fit Solver: OFF";
        });
      }

      if (misfitBtn) {
        misfitBtn.addEventListener("click", () => {
          trialRe = Math.min(5.5, Math.max(0.8, target.re + 1.55));
          trialN = Math.max(0.7, target.n - 1.30);
          trialQ = Math.max(0.45, target.q - 0.16);
          autoFitting = true;
          if (fitBtn) { fitBtn.classList.add("is-active"); fitBtn.textContent = "Auto-Fit Solver: ON"; }
          syncSliders();
          drawAll();
        });
      }

      const onSlider = () => {
        autoFitting = false;
        if (fitBtn) { fitBtn.classList.remove("is-active"); fitBtn.textContent = "Auto-Fit Solver: OFF"; }
        if (reSlider) trialRe = Number(reSlider.value);
        if (nSlider) trialN = Number(nSlider.value);
        if (qSlider) trialQ = Number(qSlider.value);
        syncSliders();
        drawAll();
      };
      if (reSlider) reSlider.addEventListener("input", onSlider);
      if (nSlider) nSlider.addEventListener("input", onSlider);
      if (qSlider) qSlider.addEventListener("input", onSlider);

      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((e) => e.isIntersecting);
          if (isVisible) lastTs = performance.now();
        },
        { threshold: 0.05 }
      );
      observer.observe(sersicRoot);

      function loopSersic(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        if (isVisible && autoFitting) {
          const rate = 1.15 * dt;
          trialRe += (target.re - trialRe) * rate;
          trialN += (target.n - trialN) * rate;
          trialQ += (target.q - trialQ) * rate;
          if (
            Math.abs(target.re - trialRe) < 0.01 &&
            Math.abs(target.n - trialN) < 0.01 &&
            Math.abs(target.q - trialQ) < 0.005
          ) {
            trialRe = target.re;
            trialN = target.n;
            trialQ = target.q;
            autoFitting = false;
            if (fitBtn) { fitBtn.classList.remove("is-active"); fitBtn.textContent = "Auto-Fit Solver: OFF"; }
          }
          syncSliders();
          drawAll();
        }
        requestAnimationFrame(loopSersic);
      }

      syncSliders();
      rebuildTarget();
      drawAll();
      requestAnimationFrame(loopSersic);
    }
  }
})();
