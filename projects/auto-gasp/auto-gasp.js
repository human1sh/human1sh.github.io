(() => {
  const emit = (name) => {
    if (window.goatcounter && typeof window.goatcounter.count === "function") {
      window.goatcounter.count({ path: `evt/${name}`, title: name, event: true });
    }
  };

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
      let neighborFlux = PRESETS.companion.flux;
      let sepPx = PRESETS.companion.sep;
      let sweepR = 1.2;
      let sweepDir = 1;
      let lastTs = performance.now();
      let isVisible = true;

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
        if (rawStatEl) rawStatEl.textContent = `Biased R_e ${reBias.toFixed(2)}" (+${rePct}%)`;
        if (cleanStatEl) cleanStatEl.textContent = `True R_e ${TRUE_RE.toFixed(2)}" · n ${TRUE_N.toFixed(2)}`;

        if (statusEl) {
          const line1 = `<span class="ag-status-line"><strong>Setup:</strong> Neighbor flux <strong>${Math.round(neighborFlux * 100)}%</strong> at <strong>${sepPx} px</strong> (${(sepPx * PXS).toFixed(1)}") · active ring <strong>r = ${sweepR.toFixed(1)}"</strong>.</span>`;
          const line2 = `<span class="ag-status-line"><strong>Unmasked (Left):</strong> Neighbor light pulls outer isophotes up, inflating <code>R_e</code> to <strong>${reBias.toFixed(2)}" (+${rePct}%)</strong> and distorting <code>n</code> to <strong>${nBias.toFixed(2)}</strong>.</span>`;
          const line3 = `<span class="ag-status-line"><strong>S2.SEGM Masked (Right):</strong> Target-safe segmentation excludes the intruder while recovering <code>R_e = ${TRUE_RE.toFixed(2)}"</code> and <code>n = ${TRUE_N.toFixed(2)}</code>.</span>`;
          statusEl.innerHTML = `${line1}${line2}${line3}`;
        }
      };

      function draw2DCutout(ctx, isMasked) {
        ctx.clearRect(0, 0, W2, H2);
        ctx.fillStyle = "#09090d";
        ctx.fillRect(0, 0, W2, H2);

        const cx = W2 * 0.43;
        const cy = H2 * 0.52;
        const pxScale = 2.05; // 81x81 stamp scaled cleanly

        // Target galaxy (RD=133.256 style elliptical)
        const gGrad = ctx.createRadialGradient(cx, cy, 2, cx, cy, 46);
        gGrad.addColorStop(0, "#ffffff");
        gGrad.addColorStop(0.32, "rgba(253, 230, 138, 0.85)");
        gGrad.addColorStop(0.7, "rgba(208, 143, 57, 0.25)");
        gGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1.22, 0.88);
        ctx.fillStyle = gGrad;
        ctx.beginPath();
        ctx.arc(0, 0, 46, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Neighbor object at sepPx
        const nx = cx + sepPx * pxScale;
        const ny = cy - 12;
        const nRad = 14 + neighborFlux * 16;

        if (!isMasked) {
          const nGrad = ctx.createRadialGradient(nx, ny, 1, nx, ny, nRad);
          nGrad.addColorStop(0, "rgba(248, 250, 252, 0.95)");
          nGrad.addColorStop(0.4, `rgba(248, 113, 113, ${Math.min(0.65, neighborFlux * 0.48)})`);
          nGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = nGrad;
          ctx.beginPath();
          ctx.arc(nx, ny, nRad, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Masked out by S2.SEGM.fits
          ctx.fillStyle = "rgba(38, 38, 44, 0.92)";
          ctx.strokeStyle = "#d08f39";
          ctx.lineWidth = 1.6;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.arc(nx, ny, Math.max(12, nRad * 0.72), 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);

          ctx.fillStyle = "#e5a855";
          ctx.font = "600 9px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText("MASKED", nx, ny + 3);
        }

        // Sweeping isophote ellipse
        const rx = sweepR / PXS * pxScale * 1.15;
        const ry = rx * 0.76;
        ctx.strokeStyle = isMasked ? "#34d399" : "#f87171";
        ctx.lineWidth = 1.5;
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
        if (isVisible) {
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
      updateBanner();
      requestAnimationFrame(loopMask);
    }
  }

  /* ==========================================================================
     ANIMATION 2: Live 2D Sérsic GALFIT Decomposition Lab (#counterfactuals)
     ========================================================================== */
  const sersicRoot = document.querySelector("[data-sersic-sim]");
  if (sersicRoot) {
    const mainCanvas = sersicRoot.querySelector("[data-sersic-main]");
    const modelCanvas = sersicRoot.querySelector("[data-sersic-model]");
    const resCanvas = sersicRoot.querySelector("[data-sersic-res]");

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
    const statusEl = sersicRoot.querySelector("[data-sersic-status]");

    if (mainCanvas && modelCanvas && resCanvas) {
      const GRID = 81;
      const PXS = 0.396;
      const CW = 280, CH = 246;
      const mCtx = setupHiDPICanvas(mainCanvas, CW, CH);
      const dCtx = setupHiDPICanvas(modelCanvas, CW, CH);
      const rCtx = setupHiDPICanvas(resCanvas, CW, CH);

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

      let target = { ...PRESETS.sample };
      let trialRe = 4.40;
      let trialN = 1.40;
      let trialQ = 0.56;
      let autoFitting = true;
      let isVisible = true;
      let lastTs = performance.now();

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

      function paintGrayscale(off, arr, minV, maxV) {
        const d = off.img.data;
        const span = Math.max(1e-4, maxV - minV);
        for (let i = 0; i < arr.length; i++) {
          // Asinh-like stretch for astronomical dynamic range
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
      }

      function drawAll() {
        renderSersicGrid(modelField, trialRe, trialN, trialQ, false);
        paintGrayscale(offModel, modelField, 0, 2.2);
        const chi2nu = paintResidual(offRes, mainField, modelField);

        drawStampToCanvas(mCtx, offMain, `81×81 px · Target R_e=${target.re.toFixed(2)}", n=${target.n.toFixed(2)}`);
        drawStampToCanvas(dCtx, offModel, `Trial R_e=${trialRe.toFixed(2)}", n=${trialN.toFixed(2)}, b/a=${trialQ.toFixed(2)}`);
        drawStampToCanvas(rCtx, offRes, `RESIDUAL (MAIN − MODEL) · χ²_ν = ${chi2nu.toFixed(3)}`);

        if (mainStatEl) mainStatEl.textContent = `${target.label}`;
        if (modelStatEl) modelStatEl.textContent = `R_e ${trialRe.toFixed(2)}" · n ${trialN.toFixed(2)}`;
        if (resStatEl) resStatEl.textContent = `χ²_ν = ${chi2nu.toFixed(3)}`;

        if (statusEl) {
          const dRe = trialRe - target.re;
          const dN = trialN - target.n;
          const converged = Math.abs(dRe) < 0.08 && Math.abs(dN) < 0.08 && Math.abs(trialQ - target.q) < 0.04;
          const line1 = `<span class="ag-status-line"><strong>Target vs. Trial:</strong> True <code>R_e=${target.re.toFixed(2)}"</code>, <code>n=${target.n.toFixed(2)}</code>, <code>b/a=${target.q.toFixed(2)}</code> · Trial <code>R_e=${trialRe.toFixed(2)}"</code>, <code>n=${trialN.toFixed(2)}</code>.</span>`;
          const line2 = converged
            ? `<span class="ag-status-line"><strong>Model Match:</strong> Trial Sérsic core &amp; wing slopes align cleanly with <code>MAIN</code>, eliminating systematic error rings.</span>`
            : `<span class="ag-status-line"><strong>Mismatched Structure:</strong> ${dN < -0.2 ? "Lower trial n under-predicts the steep central core and over-subtracts outer wings." : "Offset R_e / n leaves concentric bright/dark bias rings in RESIDUAL."}</span>`;
          const line3 = `<span class="ag-status-line"><strong>Residual Verdict:</strong> <code>χ²_ν = ${chi2nu.toFixed(3)}</code> — ${converged ? "converged to pure background sky noise (~0.50)." : "adjust sliders or click Auto-Fit Solver to minimize residuals."}</span>`;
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
