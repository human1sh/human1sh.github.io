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
      html = `<em>${expr.replace(/_/g, "")}</em>`;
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

  /* ==========================================================================
     OUTCOMES FIGURE SWITCHER (Held-Out Restoration Panels)
     ========================================================================== */
  const figTabs = Array.from(document.querySelectorAll("[data-kn-fig-tab]"));
  const figBtn = document.querySelector("[data-kn-fig-plate]");
  const figImg = document.querySelector("[data-kn-fig-img]");
  const figCap = document.querySelector("[data-kn-fig-cap]");
  if (figTabs.length && figBtn && figImg && figCap) {
    const FIGS = {
      lead: {
        src: "../../images/projects/kinetic.webp?v=20261204m",
        alt: "Three held-out galaxies comparing SDSS r-band guide, blurry GALEX FUV input, KINETIC restored HR FUV, and forward PSF residual",
        title: "KINETIC Headline Restoration: SDSS r Guide, GALEX FUV Input, Restored HR FUV & Residual",
        cap: "<strong>3-Galaxy Restoration Summary:</strong> Recovers compact UV star-forming knots from coarse <code>4.2″ GALEX FUV</code> frames with <code>0.07%–0.73%</code> global flux error and quiet forward PSF residuals."
      },
      panel6: {
        src: "../../images/projects/readme/kinetic/02_test_galaxies_restoration_panel.webp?v=20261204m",
        alt: "Six unseen test galaxies comparing SDSS r-band guide, GALEX FUV input, KINETIC high-resolution restoration, and residual checks",
        title: "KINETIC Full 6-Galaxy Held-Out Test Restoration Panel",
        cap: "<strong>6 Held-Out Test Galaxies (#0, #4, #9, #13, #18, #23):</strong> Resolves clumps and spiral arms sharpened up to <code>47.3%</code> in <code>R_e</code> and <code>3.83×</code> peak intensity while conserving total light."
      }
    };

    figTabs.forEach((btn) => {
      btn.addEventListener("click", () => {
        const cfg = FIGS[btn.dataset.knFigTab];
        if (!cfg) return;
        figImg.src = cfg.src;
        figImg.alt = cfg.alt;
        figBtn.dataset.title = cfg.title;
        figCap.innerHTML = cfg.cap;
        figTabs.forEach((b) => {
          const act = b === btn;
          b.classList.toggle("is-active", act);
          b.setAttribute("aria-pressed", String(act));
        });
        emit(`kinetic-fig-${btn.dataset.knFigTab}`);
      });
    });
  }

  /* ==========================================================================
     ANIMATION 1: Optical Hallucination vs. KINETIC Physics-Constrained Unrolling
     ========================================================================== */
  const unrollRoot = document.querySelector("[data-unroll-sim]");
  if (unrollRoot) {
    const sdssCanvas = unrollRoot.querySelector("[data-unroll-2d-sdss]");
    const sdssCurveCanvas = unrollRoot.querySelector("[data-unroll-1d-sdss]");
    const kinCanvas = unrollRoot.querySelector("[data-unroll-2d-kin]");
    const kinCurveCanvas = unrollRoot.querySelector("[data-unroll-1d-kin]");

    const sdssStatEl = unrollRoot.querySelector("[data-unroll-stat-sdss]");
    const kinStatEl = unrollRoot.querySelector("[data-unroll-stat-kin]");
    const statusEl = unrollRoot.querySelector("[data-unroll-status]");

    const presetBtns = Array.from(unrollRoot.querySelectorAll("[data-unroll-preset]"));
    const replayBtn = unrollRoot.querySelector("[data-unroll-replay]");
    const stepSlider = unrollRoot.querySelector("[data-unroll-step]");
    const nuvSlider = unrollRoot.querySelector("[data-unroll-nuv]");
    const stepValEl = unrollRoot.querySelector("[data-unroll-step-val]");
    const nuvValEl = unrollRoot.querySelector("[data-unroll-nuv-val]");

    if (sdssCanvas && sdssCurveCanvas && kinCanvas && kinCurveCanvas) {
      const W2 = 460, H2 = 184;
      const W1 = 460, H1 = 158;
      const s2Ctx = setupHiDPICanvas(sdssCanvas, W2, H2);
      const s1Ctx = setupHiDPICanvas(sdssCurveCanvas, W1, H1);
      const k2Ctx = setupHiDPICanvas(kinCanvas, W2, H2);
      const k1Ctx = setupHiDPICanvas(kinCurveCanvas, W1, H1);

      const GALAXIES = {
        quenched: {
          label: "Dead Red Bulge + Star-Forming Ring",
          bulgeAmp: 0.92,
          uvCoreTrue: 0.14,
          knots: [
            { dx: -38, dy: -16, amp: 0.90, r: 10 },
            { dx: 34, dy: 20, amp: 0.85, r: 11 },
            { dx: -14, dy: 34, amp: 0.65, r: 9 }
          ]
        },
        merger: {
          label: "Post-Merger Tidal Arms",
          bulgeAmp: 0.55,
          uvCoreTrue: 0.62,
          knots: [
            { dx: -44, dy: -10, amp: 0.95, r: 11 },
            { dx: 42, dy: -18, amp: 0.80, r: 10 },
            { dx: 18, dy: 32, amp: 0.72, r: 9 }
          ]
        },
        starburst: {
          label: "Compact UV-Bright Core",
          bulgeAmp: 0.70,
          uvCoreTrue: 0.95,
          knots: [
            { dx: -26, dy: -14, amp: 0.68, r: 9 },
            { dx: 24, dy: 16, amp: 0.65, r: 9 }
          ]
        }
      };

      const prefersReduced =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let curGal = "quenched";
      let stepFrac = 1.0; // unrolling progress 0..1 (steps 1..12)
      let nuvWeight = 0.95; // NUV suppression weight (0..1)
      let autoPlay = !prefersReduced;
      let lastTs = performance.now();
      let isVisible = true;
      let lastKey = "";

      function draw2DGalaxy(ctx, isKinetic) {
        const g = GALAXIES[curGal];
        ctx.clearRect(0, 0, W2, H2);
        ctx.fillStyle = "#08070d";
        ctx.fillRect(0, 0, W2, H2);

        const cx = W2 * 0.5;
        const cy = H2 * 0.5;
        const blur = 26 * (1 - 0.68 * stepFrac); // PSF sharpens from 4.2" down toward 1.3"

        // Left (SDSS-Only) leaks bulgeAmp into UV; Right (KINETIC) lets NUV suppress quenched core
        const effectiveCore = isKinetic
          ? g.uvCoreTrue + (g.bulgeAmp - g.uvCoreTrue) * (1 - nuvWeight) * stepFrac
          : g.uvCoreTrue + (g.bulgeAmp - g.uvCoreTrue) * 0.85 * stepFrac;

        // Diffuse halo
        const hg = ctx.createRadialGradient(cx, cy, 4, cx, cy, 68 + blur * 0.6);
        hg.addColorStop(0, "rgba(168, 85, 247, 0.34)");
        hg.addColorStop(0.55, "rgba(109, 40, 217, 0.14)");
        hg.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.arc(cx, cy, 74 + blur * 0.6, 0, Math.PI * 2); ctx.fill();

        // Central core (true low UV vs false hallucinated optical bulge)
        if (effectiveCore > 0.05) {
          const coreR = 16 + blur * 0.45;
          const cg = ctx.createRadialGradient(cx, cy, 1, cx, cy, coreR);
          if (!isKinetic && effectiveCore > g.uvCoreTrue + 0.18) {
            cg.addColorStop(0, `rgba(255, 195, 160, ${Math.min(0.98, effectiveCore)})`);
            cg.addColorStop(0.45, "rgba(248, 113, 113, 0.68)");
            cg.addColorStop(1, "rgba(0, 0, 0, 0)");
          } else {
            cg.addColorStop(0, `rgba(254, 243, 199, ${Math.min(0.95, effectiveCore)})`);
            cg.addColorStop(0.5, `rgba(217, 119, 6, ${effectiveCore * 0.45})`);
            cg.addColorStop(1, "rgba(0, 0, 0, 0)");
          }
          ctx.fillStyle = cg;
          ctx.beginPath(); ctx.arc(cx, cy, coreR, 0, Math.PI * 2); ctx.fill();
        }

        // True outer UV star-forming knots sharpened by unrolled RL steps
        g.knots.forEach((k) => {
          const r = k.r * (0.65 + 0.75 * (1 - stepFrac)) + blur * 0.25;
          const kg = ctx.createRadialGradient(cx + k.dx, cy + k.dy, 1, cx + k.dx, cy + k.dy, r);
          const peakAlpha = k.amp * (0.45 + 0.55 * stepFrac);
          kg.addColorStop(0, `rgba(255, 248, 225, ${Math.min(0.98, peakAlpha)})`);
          kg.addColorStop(0.45, `rgba(229, 168, 85, ${peakAlpha * 0.62})`);
          kg.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = kg;
          ctx.beginPath(); ctx.arc(cx + k.dx, cy + k.dy, r, 0, Math.PI * 2); ctx.fill();
        });

        // Labels
        ctx.fillStyle = "rgba(9, 9, 13, 0.78)";
        ctx.fillRect(8, 8, 200, 20);
        ctx.fillStyle = "#ededef";
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "left";
        const effFwhm = 4.2 - (4.2 - 1.35) * stepFrac;
        ctx.fillText(`Step ${Math.max(1, Math.round(stepFrac * 12))}/12 · PSF ${effFwhm.toFixed(1)}"`, 14, 21);

        if (!isKinetic && effectiveCore > g.uvCoreTrue + 0.18) {
          ctx.fillStyle = "#fca5a5";
          ctx.textAlign = "center";
          ctx.fillText("FALSE OPTICAL BULGE", cx, cy + 32);
        } else {
          ctx.fillStyle = isKinetic ? "#34d399" : "#9b9ba5";
          ctx.textAlign = "center";
          ctx.fillText(isKinetic ? "NUV + Flux Lock Active" : "Edge Sharp", cx, cy + 72);
        }
      }

      function radialIntensity(rArc, mode) {
        const g = GALAXIES[curGal];
        // Outer knot ring sits near r ~ 7" to 11"
        const ring = 0.72 * Math.exp(-Math.pow((rArc - 8.2) / 3.0, 2));
        if (mode === "true") {
          return g.uvCoreTrue * Math.exp(-rArc / 2.2) + ring;
        }
        if (mode === "sdss") {
          const leak = g.uvCoreTrue + (g.bulgeAmp - g.uvCoreTrue) * 0.85 * stepFrac;
          return (leak * Math.exp(-rArc / 2.2) + ring * (0.65 + 0.35 * stepFrac)) * (1 + 0.11 * stepFrac);
        }
        // kinetic: conserved flux + NUV core lock
        const kinCore = g.uvCoreTrue + (g.bulgeAmp - g.uvCoreTrue) * (1 - nuvWeight) * stepFrac;
        const blurSpread = 1 - 0.32 * (1 - stepFrac);
        return kinCore * Math.exp(-rArc / 2.2) + ring * (0.62 + 0.38 * stepFrac) * blurSpread;
      }

      function draw1DCurves(ctx, isKinetic) {
        ctx.clearRect(0, 0, W1, H1);
        const padL = 44, padR = 14, padT = 16, padB = 26;
        const pw = W1 - padL - padR;
        const ph = H1 - padT - padB;

        ctx.strokeStyle = "#1d1d24";
        ctx.lineWidth = 1;
        [0.25, 0.5, 0.75, 1.0].forEach((f) => {
          const y = padT + ph * (1 - f);
          ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(padL + pw, y); ctx.stroke();
        });

        const yForV = (v) => padT + ph - Math.min(1.15, Math.max(0, v)) / 1.15 * ph;

        // Ground-truth UV profile (dashed white)
        ctx.save();
        ctx.strokeStyle = "rgba(237, 237, 239, 0.50)";
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const r = (i / 90) * 16;
          const x = padL + (r / 16) * pw;
          const y = yForV(radialIntensity(r, "true"));
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();

        // Active reconstructed curve
        ctx.strokeStyle = isKinetic ? "#34d399" : "#f87171";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i <= 90; i++) {
          const r = (i / 90) * 16;
          const x = padL + (r / 16) * pw;
          const y = yForV(radialIntensity(r, isKinetic ? "kinetic" : "sdss"));
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.fillStyle = "#9b9ba5";
        ctx.font = "500 9.5px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        [0, 4, 8, 12, 16].forEach((rv) => {
          ctx.fillText(`${rv}"`, padL + (rv / 16) * pw, padT + ph + 14);
        });
        ctx.fillText("Radius from Galaxy Center (arcsec)", padL + pw / 2, H1 - 3);
      }

      function computeFluxErrPct(isKinetic) {
        const g = GALAXIES[curGal];
        const gap = Math.abs(g.bulgeAmp - g.uvCoreTrue);
        const excess = isKinetic
          ? gap * (1 - nuvWeight) * 8.2 + 0.366
          : gap * 14.5 * stepFrac + 4.8 * stepFrac + 0.8;
        return Math.max(0.366, excess);
      }

      function renderUnroll() {
        draw2DGalaxy(s2Ctx, false);
        draw1DCurves(s1Ctx, false);
        draw2DGalaxy(k2Ctx, true);
        draw1DCurves(k1Ctx, true);

        const stepNum = Math.max(1, Math.round(stepFrac * 12));
        if (stepSlider) stepSlider.value = String(stepNum);
        if (nuvSlider) nuvSlider.value = String(Math.round(nuvWeight * 100));
        if (stepValEl) stepValEl.textContent = `${stepNum} / 12`;
        if (nuvValEl) nuvValEl.textContent = `${Math.round(nuvWeight * 100)}%`;

        const key = `${curGal}|${stepNum}|${Math.round(nuvWeight * 100)}`;
        if (key === lastKey) return;
        lastKey = key;

        const sdssFe = computeFluxErrPct(false);
        const kinFe = computeFluxErrPct(true);

        if (sdssStatEl) sdssStatEl.textContent = `Core Bias + Flux Err ${sdssFe.toFixed(1)}%`;
        if (kinStatEl) kinStatEl.textContent = `Flux Err ${kinFe.toFixed(2)}% (Conserved)`;

        if (statusEl) {
          const g = GALAXIES[curGal];
          const l1 = `<span class="kn-status-line"><strong>Setup:</strong> <em>${g.label}</em> at sharpening step <strong>${stepNum}/12</strong> with UV safety filter at <strong>${Math.round(nuvWeight * 100)}%</strong>.</span>`;
          const l2 = `<span class="kn-status-line"><strong>Optical-Only (Left):</strong> Without the UV safety check, crisp optical stars bleed into empty UV centers (total light error: <strong>${sdssFe.toFixed(1)}%</strong>).</span>`;
          const l3 = `<span class="kn-status-line"><strong>KINETIC Tri-Band (Right):</strong> <code>NUV</code> shields dead centers while physics unrolling restores real clumps (total light error: <strong>${kinFe.toFixed(2)}%</strong>).</span>`;
          statusEl.innerHTML = `${l1}${l2}${l3}`;
        }
      }

      presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!GALAXIES[btn.dataset.unrollPreset]) return;
          curGal = btn.dataset.unrollPreset;
          stepFrac = 0.08;
          autoPlay = true;
          presetBtns.forEach((b) => {
            const act = b === btn;
            b.classList.toggle("is-active", act);
            b.setAttribute("aria-pressed", String(act));
          });
          renderUnroll();
          emit(`kinetic-preset-${curGal}`);
        });
      });

      if (replayBtn) {
        replayBtn.addEventListener("click", () => {
          stepFrac = 0.08;
          autoPlay = true;
          renderUnroll();
          emit("kinetic-replay");
        });
      }

      const onSlide = () => {
        autoPlay = false;
        if (stepSlider) stepFrac = Number(stepSlider.value) / 12;
        if (nuvSlider) nuvWeight = Number(nuvSlider.value) / 100;
        renderUnroll();
      };
      if (stepSlider) stepSlider.addEventListener("input", onSlide);
      if (nuvSlider) nuvSlider.addEventListener("input", onSlide);

      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((e) => e.isIntersecting);
          if (isVisible) lastTs = performance.now();
        },
        { threshold: 0.05 }
      );
      observer.observe(unrollRoot);

      function loopUnroll(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        if (isVisible && autoPlay && stepFrac < 1.0) {
          stepFrac = Math.min(1.0, stepFrac + dt * 0.45);
          renderUnroll();
        }
        requestAnimationFrame(loopUnroll);
      }

      renderUnroll();
      requestAnimationFrame(loopUnroll);
    }
  }

  /* ==========================================================================
     ANIMATION 2: 5-Way Method Ablation + 24 Held-Out Test Galaxies Explorer
     ========================================================================== */
  const evalRoot = document.querySelector("[data-eval-sim]");
  if (evalRoot) {
    const barCanvas = evalRoot.querySelector("[data-eval-bars]");
    const galCanvas = evalRoot.querySelector("[data-eval-galaxies]");
    const barStatEl = evalRoot.querySelector("[data-eval-bar-stat]");
    const galStatEl = evalRoot.querySelector("[data-eval-gal-stat]");
    const statusEl = evalRoot.querySelector("[data-eval-status]");
    const metricBtns = Array.from(evalRoot.querySelectorAll("[data-eval-metric]"));

    if (barCanvas && galCanvas) {
      const WB = 460, HB = 278;
      const WG = 460, HG = 278;
      const bCtx = setupHiDPICanvas(barCanvas, WB, HB);
      const gCtx = setupHiDPICanvas(galCanvas, WG, HG);

      // Exact held-out metrics from KINETIC/outputs/reports/baseline_comparison.json
      const METHODS = [
        { name: "Bicubic", outFe: 22.879, waldPsnr: 30.28, waldRe: 59.86, sharp: -1.76, globFe: 0.145, color: "#475569" },
        { name: "RL (15 iter)", outFe: 6.332, waldPsnr: 35.56, waldRe: 5.57, sharp: 22.52, globFe: 0.275, color: "#64748b" },
        { name: "No-Guide", outFe: 4.481, waldPsnr: 35.75, waldRe: 6.41, sharp: 27.31, globFe: 0.383, color: "#52525b" },
        { name: "SDSS-Only", outFe: 4.917, waldPsnr: 36.10, waldRe: 8.28, sharp: 30.26, globFe: 0.370, color: "#78716c" },
        { name: "Tri-Band (Ours)", outFe: 4.866, waldPsnr: 36.17, waldRe: 4.96, sharp: 29.05, globFe: 0.366, color: "#e5a855" }
      ];

      const METRIC_META = {
        outFe: { label: "Outer Halo Light Error (Lower = Better)", unit: "%", max: 25, key: "outFe", lowerBetter: true },
        waldPsnr: { label: "Synthetic Focus Clarity PSNR (Higher = Better)", unit: " dB", min: 28, max: 37, key: "waldPsnr", lowerBetter: false },
        waldRe: { label: "Galaxy Size Accuracy Error (Lower = Better)", unit: "%", max: 62, key: "waldRe", lowerBetter: true },
        sharp: { label: "Sharpening Gain (%)", unit: "%", min: -5, max: 33, key: "sharp", lowerBetter: false }
      };

      // Exact 24 held-out galaxy radial color gradients from uv_optical_radial_diagnostics.csv
      // [idx, raw_grad, kin_grad, core_fuv_r, out_fuv_r]
      const GAL24 = [
        [0, -0.813, 1.156, 1.844, 3.000], [1, -0.568, 1.419, 2.358, 3.778],
        [2, -0.883, 0.001, 2.429, 2.430], [3, -0.586, 0.512, 2.654, 3.165],
        [4, -0.794, -0.304, 3.192, 2.888], [5, 0.011, 2.796, 2.645, 5.441],
        [6, -0.570, 0.107, 3.617, 3.724], [7, -0.960, 0.110, 3.129, 3.240],
        [8, -0.674, -0.002, 3.251, 3.249], [9, -0.382, 1.307, 3.229, 4.536],
        [10, -1.234, 0.135, 3.541, 3.676], [11, -1.861, -1.206, 3.733, 2.527],
        [12, -1.065, 0.752, 3.827, 4.579], [13, -1.636, -0.648, 2.885, 2.237],
        [14, -1.942, -1.272, 4.670, 3.398], [15, -1.642, -1.378, 3.519, 2.141],
        [16, -1.076, 0.155, 3.500, 3.655], [17, -2.104, -1.884, 4.465, 2.581],
        [18, -0.963, -0.451, 3.304, 2.853], [19, -1.168, -0.165, 3.000, 2.835],
        [20, -1.398, -0.813, 3.855, 3.042], [21, -1.149, -0.424, 4.016, 3.592],
        [22, -0.678, -0.009, 3.623, 3.614], [23, -1.702, -1.094, 4.069, 2.975]
      ];

      let curMetric = "outFe";
      let selGal = 0;

      function drawBars() {
        const meta = METRIC_META[curMetric];
        bCtx.clearRect(0, 0, WB, HB);
        bCtx.fillStyle = "#08090c";
        bCtx.fillRect(0, 0, WB, HB);

        const padL = 112, padR = 58, padT = 34, padB = 22;
        const pw = WB - padL - padR;
        const ph = HB - padT - padB;
        const rowH = ph / METHODS.length;
        const lo = meta.min || 0;
        const span = meta.max - lo;

        METHODS.forEach((m, idx) => {
          const val = m[meta.key];
          const y = padT + idx * rowH + 6;
          const bh = rowH - 14;
          const frac = Math.max(0.02, Math.min(1, (val - lo) / span));

          bCtx.fillStyle = "#16171d";
          bCtx.fillRect(padL, y, pw, bh);

          bCtx.fillStyle = m.color;
          bCtx.fillRect(padL, y, pw * frac, bh);

          bCtx.fillStyle = idx === 4 ? "#ffffff" : "#9b9ba5";
          bCtx.font = `${idx === 4 ? "600" : "500"} 10.5px 'JetBrains Mono', monospace`;
          bCtx.textAlign = "right";
          bCtx.fillText(m.name, padL - 10, y + bh / 2 + 4);

          bCtx.textAlign = "left";
          bCtx.fillStyle = idx === 4 ? "#e5a855" : "#ededef";
          bCtx.fillText(`${val.toFixed(meta.key === "outFe" ? 2 : 2)}${meta.unit}`, padL + pw * frac + 6, y + bh / 2 + 4);
        });

        bCtx.fillStyle = "#9b9ba5";
        bCtx.font = "600 10px 'JetBrains Mono', monospace";
        bCtx.textAlign = "left";
        bCtx.fillText(meta.label, 14, 18);

        if (barStatEl) {
          const ourVal = METHODS[4][meta.key];
          barStatEl.textContent = `Tri-Band: ${ourVal.toFixed(2)}${meta.unit}`;
        }
      }

      function drawGal24() {
        gCtx.clearRect(0, 0, WG, HG);
        gCtx.fillStyle = "#08090c";
        gCtx.fillRect(0, 0, WG, HG);

        const padL = 44, padR = 16, padT = 34, padB = 34;
        const pw = WG - padL - padR;
        const ph = HG - padT - padB;
        const yMin = -2.4, yMax = 3.2;

        const xForG = (idx) => padL + ((idx + 0.5) / GAL24.length) * pw;
        const yForV = (v) => padT + ph - ((v - yMin) / (yMax - yMin)) * ph;

        // Zero horizontal line (flat color gradient)
        const zY = yForV(0);
        gCtx.strokeStyle = "#3f3f46";
        gCtx.setLineDash([4, 3]);
        gCtx.beginPath(); gCtx.moveTo(padL, zY); gCtx.lineTo(padL + pw, zY); gCtx.stroke();
        gCtx.setLineDash([]);

        GAL24.forEach(([idx, rawG, kinG]) => {
          const x = xForG(idx);
          const yr = yForV(rawG);
          const yk = yForV(kinG);
          const isSel = idx === selGal;

          // Connecting improvement vector
          gCtx.strokeStyle = isSel ? "#ffffff" : "rgba(229, 168, 85, 0.35)";
          gCtx.lineWidth = isSel ? 2.2 : 1.2;
          gCtx.beginPath(); gCtx.moveTo(x, yr); gCtx.lineTo(x, yk); gCtx.stroke();

          // Raw blurred point (slate/red)
          gCtx.fillStyle = "#64748b";
          gCtx.beginPath(); gCtx.arc(x, yr, isSel ? 4.2 : 2.8, 0, Math.PI * 2); gCtx.fill();

          // KINETIC restored point (gold)
          gCtx.fillStyle = isSel ? "#34d399" : "#d08f39";
          gCtx.beginPath(); gCtx.arc(x, yk, isSel ? 5.2 : 3.4, 0, Math.PI * 2); gCtx.fill();
        });

        gCtx.fillStyle = "#9b9ba5";
        gCtx.font = "500 9.5px 'JetBrains Mono', monospace";
        gCtx.textAlign = "right";
        [-2, -1, 0, 1, 2, 3].forEach((v) => {
          gCtx.fillText(`${v > 0 ? "+" : ""}${v}`, padL - 6, yForV(v) + 3);
        });
        gCtx.textAlign = "center";
        [0, 5, 10, 15, 20, 23].forEach((idx) => {
          gCtx.fillText(`#${idx}`, xForG(idx), padT + ph + 14);
        });
        gCtx.fillText("24 Unseen Test Galaxies (Click Any Column)", padL + pw / 2, HG - 6);

        gCtx.textAlign = "left";
        gCtx.fillStyle = "#64748b";
        gCtx.fillText("● Raw Blurred", padL, 18);
        gCtx.fillStyle = "#e5a855";
        gCtx.fillText("● KINETIC Restored", padL + 96, 18);

        gCtx.textAlign = "right";
        gCtx.fillStyle = "rgba(52, 211, 153, 0.78)";
        gCtx.fillText("↑ Star-Forming Outer Ring", WG - padR, padT + 14);
        gCtx.fillStyle = "rgba(148, 163, 184, 0.72)";
        gCtx.fillText("↓ Faded Outskirts", WG - padR, padT + ph - 6);

        const g = GAL24[selGal];
        if (galStatEl && g) galStatEl.textContent = `Test Gal #${g[0]}: Δ(FUV − r) ${g[2] >= 0 ? "+" : ""}${g[2].toFixed(2)}`;
      }

      function updateEvalStatus() {
        const g = GAL24[selGal];
        const m = METHODS[4];
        const meta = METRIC_META[curMetric];
        if (!statusEl || !g) return;
        const l1 = `<span class="kn-status-line"><strong>Selected Metric (${meta.label.split("(")[0].trim()}):</strong> <code>KINETIC Tri-Band</code> achieves <strong>${m[meta.key].toFixed(2)}${meta.unit}</strong> vs. Bicubic (<strong>${METHODS[0][meta.key].toFixed(2)}${meta.unit}</strong>) and RL (<strong>${METHODS[1][meta.key].toFixed(2)}${meta.unit}</strong>).</span>`;
        const l2 = `<span class="kn-status-line"><strong>Held-Out Galaxy #${g[0]}:</strong> Raw blurred UV gave outer-minus-core gradient <strong>${g[1].toFixed(2)} mag</strong>; KINETIC recovers <strong>${g[2] >= 0 ? "+" : ""}${g[2].toFixed(2)} mag</strong>.</span>`;
        const l3 = `<span class="kn-status-line"><strong>Radial Colors:</strong> Core ${tex("\\mathrm{FUV} - r")} = <strong>${g[3].toFixed(2)} mag</strong>, outskirts = <strong>${g[4].toFixed(2)} mag</strong> — ${g[2] > 0.2 ? "reveals quenched core &amp; bluer star-forming outskirts hidden before sharpening." : "tracks radial UV-optical balance cleanly."}</span>`;
        statusEl.innerHTML = `${l1}${l2}${l3}`;
      }

      metricBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          if (!METRIC_META[btn.dataset.evalMetric]) return;
          curMetric = btn.dataset.evalMetric;
          metricBtns.forEach((b) => {
            const act = b === btn;
            b.classList.toggle("is-active", act);
            b.setAttribute("aria-pressed", String(act));
          });
          drawBars();
          updateEvalStatus();
          emit(`kinetic-metric-${curMetric}`);
        });
      });

      galCanvas.addEventListener("click", (e) => {
        const rect = galCanvas.getBoundingClientRect();
        const mx = ((e.clientX - rect.left) / rect.width) * WG;
        const padL = 44, padR = 16;
        const pw = WG - padL - padR;
        const idx = Math.max(0, Math.min(23, Math.round(((mx - padL) / pw) * 24 - 0.5)));
        selGal = idx;
        drawGal24();
        updateEvalStatus();
        emit(`kinetic-gal-${idx}`);
      });

      drawBars();
      drawGal24();
      updateEvalStatus();
    }
  }

  /* ==========================================================================
     WIDGET 3: Live Real-Time Restoration Player on 6 Real Unseen Galaxies
     ========================================================================== */
  const realRoot = document.querySelector("[data-real-sim]");
  if (realRoot) {
    const sdssCanvas = realRoot.querySelector("[data-real-sdss]");
    const blurCanvas = realRoot.querySelector("[data-real-blur]");
    const kinCanvas = realRoot.querySelector("[data-real-kin]");

    const galBtns = Array.from(realRoot.querySelectorAll("[data-real-gal]"));
    const prevBtn = realRoot.querySelector("[data-real-prev]");
    const playBtn = realRoot.querySelector("[data-real-play]");
    const nextBtn = realRoot.querySelector("[data-real-next]");
    const wipeBtn = realRoot.querySelector("[data-real-wipe]");
    const stepSlider = realRoot.querySelector("[data-real-step]");
    const stepValEl = realRoot.querySelector("[data-real-step-val]");

    const kinStatEl = realRoot.querySelector("[data-real-kin-stat]");
    const sdssStatEl = realRoot.querySelector("[data-real-sdss-stat]");
    const vGlobEl = realRoot.querySelector("[data-real-v-glob]");
    const vSharpEl = realRoot.querySelector("[data-real-v-sharp]");
    const vPeakEl = realRoot.querySelector("[data-real-v-peak]");
    const vUncEl = realRoot.querySelector("[data-real-v-unc]");
    const statusEl = realRoot.querySelector("[data-real-status]");

    if (sdssCanvas && blurCanvas && kinCanvas) {
      const CW = 280, CH = 232;
      const GRID = 50;
      const sCtx = setupHiDPICanvas(sdssCanvas, CW, CH);
      const bCtx = setupHiDPICanvas(blurCanvas, CW, CH);
      const kCtx = setupHiDPICanvas(kinCanvas, CW, CH);

      // Authentic astronomical colormaps (256-entry RGB lookup tables)
      const MAGMA_LUT = new Uint8Array(256 * 3);
      {
        const stops = [
          [0.00, 6, 4, 16],
          [0.25, 68, 15, 118],
          [0.50, 182, 54, 121],
          [0.75, 251, 136, 97],
          [1.00, 252, 253, 191]
        ];
        for (let i = 0; i < 256; i++) {
          const t = i / 255;
          let s0 = stops[0], s1 = stops[stops.length - 1];
          for (let k = 0; k < stops.length - 1; k++) {
            if (t >= stops[k][0] && t <= stops[k + 1][0]) {
              s0 = stops[k]; s1 = stops[k + 1]; break;
            }
          }
          const f = (t - s0[0]) / Math.max(1e-6, s1[0] - s0[0]);
          MAGMA_LUT[i * 3] = Math.round(s0[1] + (s1[1] - s0[1]) * f);
          MAGMA_LUT[i * 3 + 1] = Math.round(s0[2] + (s1[2] - s0[2]) * f);
          MAGMA_LUT[i * 3 + 2] = Math.round(s0[3] + (s1[3] - s0[3]) * f);
        }
      }

      const makeOff = () => {
        const oc = document.createElement("canvas");
        oc.width = GRID;
        oc.height = GRID;
        const octx = oc.getContext("2d");
        return { oc, octx, img: octx.createImageData(GRID, GRID) };
      };
      const offS = makeOff();
      const offB = makeOff();
      const offK = makeOff();

      const prefersReducedReal =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let galaxies = [];
      let curIdx = 0;
      let stepPos = prefersReducedReal ? 4.0 : 0.0; // continuous 0..4 index mapping Steps [0, 3, 6, 9, 12]
      let playing = !prefersReducedReal;
      let wipeMode = false;
      let wipeFrac = 0.5;
      let wipeDragging = false;
      let isVisible = true;
      let lastTs = performance.now();
      let holdTimer = 0;

      function paintSDSS(off, arr) {
        const d = off.img.data;
        for (let y = 0; y < GRID; y++) {
          for (let x = 0; x < GRID; x++) {
            // Flip Y (origin='lower' in FITS)
            const src = arr[(GRID - 1 - y) * GRID + x] || 0;
            const g = 248 - Math.round((src / 255) * 238);
            const p = (y * GRID + x) * 4;
            d[p] = g; d[p + 1] = g; d[p + 2] = g; d[p + 3] = 255;
          }
        }
        off.octx.putImageData(off.img, 0, 0);
      }

      function paintMagmaInterpolated(off, stepArrays, pos) {
        const i0 = Math.max(0, Math.min(4, Math.floor(pos)));
        const i1 = Math.min(4, i0 + 1);
        const f = pos - i0;
        const a0 = stepArrays[i0];
        const a1 = stepArrays[i1];
        const d = off.img.data;
        for (let y = 0; y < GRID; y++) {
          for (let x = 0; x < GRID; x++) {
            const sIdx = (GRID - 1 - y) * GRID + x;
            const v = Math.max(0, Math.min(255, Math.round(a0[sIdx] * (1 - f) + a1[sIdx] * f)));
            const p = (y * GRID + x) * 4;
            const lutP = v * 3;
            d[p] = MAGMA_LUT[lutP];
            d[p + 1] = MAGMA_LUT[lutP + 1];
            d[p + 2] = MAGMA_LUT[lutP + 2];
            d[p + 3] = 255;
          }
        }
        off.octx.putImageData(off.img, 0, 0);
      }

      function blitStamp(ctx, off, footerText) {
        ctx.clearRect(0, 0, CW, CH);
        ctx.fillStyle = "#08070d";
        ctx.fillRect(0, 0, CW, CH);
        const pad = 16;
        const size = Math.min(CW - 2 * pad, CH - 34);
        const ox = (CW - size) / 2;
        const oy = 10;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(off.oc, ox, oy, size, size);
        ctx.strokeStyle = "#26262c";
        ctx.lineWidth = 1;
        ctx.strokeRect(ox, oy, size, size);

        ctx.fillStyle = "#9b9ba5";
        ctx.font = "500 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText(footerText, CW / 2, oy + size + 16);
      }

      function blitWipeStamp(ctx, offBefore, offAfter, frac, footerText) {
        ctx.clearRect(0, 0, CW, CH);
        ctx.fillStyle = "#08070d";
        ctx.fillRect(0, 0, CW, CH);
        const pad = 16;
        const size = Math.min(CW - 2 * pad, CH - 34);
        const ox = (CW - size) / 2;
        const oy = 10;
        const splitX = ox + size * frac;

        ctx.imageSmoothingEnabled = true;

        // Left of handle: Blurry GALEX Before
        ctx.save();
        ctx.beginPath();
        ctx.rect(ox, oy, Math.max(0, splitX - ox), size);
        ctx.clip();
        ctx.drawImage(offBefore.oc, ox, oy, size, size);
        ctx.restore();

        // Right of handle: Live KINETIC Restoration
        ctx.save();
        ctx.beginPath();
        ctx.rect(splitX, oy, Math.max(0, ox + size - splitX), size);
        ctx.clip();
        ctx.drawImage(offAfter.oc, ox, oy, size, size);
        ctx.restore();

        // Outer frame + divider hairline + knob
        ctx.strokeStyle = "#26262c";
        ctx.lineWidth = 1;
        ctx.strokeRect(ox, oy, size, size);

        ctx.strokeStyle = "#e5a855";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(splitX, oy);
        ctx.lineTo(splitX, oy + size);
        ctx.stroke();

        ctx.fillStyle = "#e5a855";
        ctx.beginPath();
        ctx.arc(splitX, oy + size / 2, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#09090d";
        ctx.font = "700 8px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText("↔", splitX, oy + size / 2 + 2.8);

        // Micro side tags inside wipe box
        ctx.font = "600 8.5px 'JetBrains Mono', monospace";
        ctx.fillStyle = "rgba(9, 9, 13, 0.78)";
        ctx.fillRect(ox + 5, oy + 5, 58, 15);
        ctx.fillRect(ox + size - 57, oy + 5, 52, 15);
        ctx.fillStyle = "#fca5a5";
        ctx.textAlign = "left";
        ctx.fillText("4.2\" BLUR", ox + 9, oy + 15);
        ctx.fillStyle = "#34d399";
        ctx.textAlign = "right";
        ctx.fillText("KINETIC", ox + size - 9, oy + 15);

        ctx.fillStyle = "#9b9ba5";
        ctx.font = "500 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText(footerText, CW / 2, oy + size + 16);
      }

      function renderReal() {
        const g = galaxies[curIdx];
        if (!g) return;

        paintMagmaInterpolated(offK, g.steps, stepPos);
        const realStep = Math.round(stepPos * 3); // 0, 3, 6, 9, 12

        blitStamp(sCtx, offS, "SDSS Optical Guide (1.3\" Crisp)");
        blitStamp(bCtx, offB, "GALEX UV Before (4.2\" Fuzzy)");
        if (wipeMode) {
          blitWipeStamp(
            kCtx,
            offB,
            offK,
            wipeFrac,
            `Wipe (${Math.round(wipeFrac * 100)}%) · Blurry vs. Step ${realStep}/12`
          );
        } else {
          blitStamp(
            kCtx,
            offK,
            realStep === 0
              ? "Step 0/12 · Raw GALEX Blur"
              : realStep === 12
              ? "Step 12/12 · KINETIC Restored"
              : `Step ${realStep}/12 · Deconvolving…`
          );
        }

        if (stepSlider) stepSlider.value = String(realStep);
        if (stepValEl) stepValEl.textContent = `Step ${realStep} / 12`;
        if (kinStatEl) kinStatEl.textContent = realStep === 12 ? `Restored (Step 12/12)` : `Sharpening ${realStep}/12`;
        if (sdssStatEl) sdssStatEl.textContent = `Test Gal #${g.idx}`;

        if (vGlobEl) vGlobEl.textContent = `${g.metrics.globalFe.toFixed(2)}%`;
        if (vSharpEl) vSharpEl.textContent = `+${g.metrics.sharpPct.toFixed(1)}%`;
        if (vPeakEl) vPeakEl.textContent = `${g.metrics.peakBoost.toFixed(2)}×`;
        if (vUncEl) vUncEl.textContent = `±${g.metrics.d4Unc.toFixed(1)}%`;

        if (statusEl) {
          const l1 = `<span class="kn-status-line"><strong>Real Observation:</strong> <em>${g.label}</em> loaded directly from the held-out <code>GALEX + SDSS</code> test archive.</span>`;
          const l2 = `<span class="kn-status-line"><strong>Live Deconvolution:</strong> ${realStep < 3 ? "Starting from coarse 4.2\" GALEX fuzz — star clumps blur together into a soft blob." : realStep < 12 ? `Unrolling step <strong>${realStep}/12</strong> sharpens spiral clumps while guiding edges from crisp SDSS optical light.` : `<strong>Step 12 Complete:</strong> Resolved knots bounce <strong>${g.metrics.peakBoost.toFixed(2)}×</strong> brighter and tighten half-light radius by <strong>${g.metrics.sharpPct.toFixed(1)}%</strong>.`}</span>`;
          const l3 = `<span class="kn-status-line"><strong>Photometry Guarantee:</strong> Total brightness error stayed at <strong>${g.metrics.globalFe.toFixed(2)}%</strong>, outer halo error at <strong>${g.metrics.outFe.toFixed(2)}%</strong> (${g.metrics.psnr.toFixed(1)} dB re-blur match).</span>`;
          statusEl.innerHTML = `${l1}${l2}${l3}`;
        }
      }

      function loadGalaxy(index) {
        curIdx = index;
        const g = galaxies[curIdx];
        if (!g) return;
        paintSDSS(offS, g.sdss);
        paintMagmaInterpolated(offB, g.steps, 0);
        stepPos = prefersReducedReal ? 4.0 : 0.0;
        holdTimer = 0;
        playing = !prefersReducedReal;
        if (playBtn) {
          playBtn.classList.toggle("is-active", playing);
          playBtn.textContent = playing ? "Pause" : "Play";
        }
        renderReal();
      }

      galBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const targetIdx = Number(btn.dataset.realGal);
          const found = galaxies.findIndex((g) => g.idx === targetIdx);
          if (found < 0) return;
          galBtns.forEach((b) => {
            const act = b === btn;
            b.classList.toggle("is-active", act);
            b.setAttribute("aria-pressed", String(act));
          });
          loadGalaxy(found);
          emit(`kinetic-real-gal-${targetIdx}`);
        });
      });

      if (prevBtn) {
        prevBtn.addEventListener("click", () => {
          playing = false;
          if (playBtn) { playBtn.classList.remove("is-active"); playBtn.textContent = "Play"; }
          const curDiscrete = Math.round(stepPos);
          stepPos = Math.max(0, curDiscrete - 1);
          renderReal();
        });
      }

      if (playBtn) {
        playBtn.addEventListener("click", () => {
          playing = !playing;
          if (playing && stepPos >= 3.98) { stepPos = 0; holdTimer = 0; }
          playBtn.classList.toggle("is-active", playing);
          playBtn.textContent = playing ? "Pause" : "Play";
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener("click", () => {
          playing = false;
          if (playBtn) { playBtn.classList.remove("is-active"); playBtn.textContent = "Play"; }
          const curDiscrete = Math.round(stepPos);
          stepPos = Math.min(4, curDiscrete + 1);
          renderReal();
        });
      }

      if (wipeBtn) {
        wipeBtn.addEventListener("click", () => {
          wipeMode = !wipeMode;
          wipeBtn.classList.toggle("is-active", wipeMode);
          wipeBtn.setAttribute("aria-pressed", String(wipeMode));
          kinCanvas.classList.toggle("kn-canvas--wipe", wipeMode);
          renderReal();
          emit(`kinetic-wipe-${wipeMode ? "on" : "off"}`);
        });
      }

      const updateWipePointer = (clientX) => {
        const rect = kinCanvas.getBoundingClientRect();
        const pad = 16;
        const size = Math.min(CW - 2 * pad, CH - 34);
        const ox = (CW - size) / 2;
        const localX = ((clientX - rect.left) / rect.width) * CW;
        wipeFrac = Math.max(0.06, Math.min(0.94, (localX - ox) / size));
        if (!wipeMode) {
          wipeMode = true;
          if (wipeBtn) { wipeBtn.classList.add("is-active"); wipeBtn.setAttribute("aria-pressed", "true"); }
          kinCanvas.classList.add("kn-canvas--wipe");
        }
        renderReal();
      };

      kinCanvas.addEventListener("pointerdown", (e) => {
        wipeDragging = true;
        kinCanvas.setPointerCapture(e.pointerId);
        updateWipePointer(e.clientX);
      });
      kinCanvas.addEventListener("pointermove", (e) => {
        if (!wipeDragging) return;
        updateWipePointer(e.clientX);
      });
      kinCanvas.addEventListener("pointerup", () => { wipeDragging = false; });
      kinCanvas.addEventListener("pointercancel", () => { wipeDragging = false; });

      // ArrowLeft / ArrowRight step navigation when focused inside player controls or restoration canvas
      realRoot.addEventListener("keydown", (e) => {
        if (e.target === stepSlider) return; // range input handles arrows natively
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          if (prevBtn) prevBtn.click();
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          if (nextBtn) nextBtn.click();
        }
      });

      if (stepSlider) {
        stepSlider.addEventListener("input", () => {
          playing = false;
          if (playBtn) { playBtn.classList.remove("is-active"); playBtn.textContent = "Play"; }
          stepPos = Number(stepSlider.value) / 3;
          renderReal();
        });
      }

      const obs = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((e) => e.isIntersecting);
          if (isVisible) lastTs = performance.now();
        },
        { threshold: 0.05 }
      );
      obs.observe(realRoot);

      function loopReal(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        if (isVisible && playing && galaxies.length) {
          if (stepPos < 4.0) {
            stepPos = Math.min(4.0, stepPos + dt * 1.15);
            renderReal();
          } else {
            holdTimer += dt;
            if (holdTimer > 2.0) {
              stepPos = 0.0;
              holdTimer = 0;
              renderReal();
            }
          }
        }
        requestAnimationFrame(loopReal);
      }

      fetch("./real-galaxies.json?v=20261216b")
        .then((r) => r.json())
        .then((data) => {
          galaxies = Array.isArray(data.galaxies) ? data.galaxies : [];
          if (galaxies.length) {
            loadGalaxy(0);
            requestAnimationFrame(loopReal);
          }
        })
        .catch(() => {
          if (statusEl) statusEl.textContent = "Unable to load real galaxy showcase archive.";
        });
    }
  }
})();
