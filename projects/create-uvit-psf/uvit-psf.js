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

  /* ==========================================================================
     ANIMATION 1: Single Gaussian vs. Moffat + Exponential PSF Primer (#context)
     ========================================================================== */
  const primerRoot = document.querySelector("[data-psf-primer]");
  if (primerRoot) {
    const g2dCanvas = primerRoot.querySelector("[data-psf-2d-gauss]");
    const g1dCanvas = primerRoot.querySelector("[data-psf-1d-gauss]");
    const m2dCanvas = primerRoot.querySelector("[data-psf-2d-moffat]");
    const m1dCanvas = primerRoot.querySelector("[data-psf-1d-moffat]");

    const gStatEl = primerRoot.querySelector("[data-psf-stat-gauss]");
    const mStatEl = primerRoot.querySelector("[data-psf-stat-moffat]");
    const statusEl = primerRoot.querySelector("[data-psf-status]");

    const presetBtns = Array.from(primerRoot.querySelectorAll("[data-psf-preset]"));
    const alphaSlider = primerRoot.querySelector("[data-psf-alpha]");
    const betaSlider = primerRoot.querySelector("[data-psf-beta]");
    const ie0Slider = primerRoot.querySelector("[data-psf-ie0]");
    const alphaValEl = primerRoot.querySelector("[data-psf-alpha-val]");
    const betaValEl = primerRoot.querySelector("[data-psf-beta-val]");
    const ie0ValEl = primerRoot.querySelector("[data-psf-ie0-val]");

    if (g2dCanvas && g1dCanvas && m2dCanvas && m1dCanvas) {
      const W2 = 460, H2 = 178;
      const W1 = 460, H1 = 166;
      const g2Ctx = setupHiDPICanvas(g2dCanvas, W2, H2);
      const g1Ctx = setupHiDPICanvas(g1dCanvas, W1, H1);
      const m2Ctx = setupHiDPICanvas(m2dCanvas, W2, H2);
      const m1Ctx = setupHiDPICanvas(m1dCanvas, W1, H1);

      // Exact Star_0 fitted constants from Star_0-PSF-PAR.fits
      const IM0 = 8351.3;
      const H0 = 3.212;
      const PRESETS = {
        star0: { alpha: 1.31, beta: 3.46, ie0: 79 },
        tight: { alpha: 0.95, beta: 4.10, ie0: 35 },
        broad: { alpha: 1.75, beta: 2.50, ie0: 135 }
      };

      let alpha = PRESETS.star0.alpha;
      let beta = PRESETS.star0.beta;
      let ie0 = PRESETS.star0.ie0;
      const prefersReduced =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let sweepR = prefersReduced ? 6.5 : 1.0;
      let sweepDir = 1;
      let lastTs = performance.now();
      let isVisible = true;

      // Deterministic noise dots for authentic UVIT Poisson background texture
      const starNoise = [];
      let s = 2022;
      const rand = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      for (let i = 0; i < 420; i++) {
        const ang = rand() * Math.PI * 2;
        const rad = Math.pow(rand(), 1.4) * 78;
        starNoise.push({ dx: Math.cos(ang) * rad, dy: Math.sin(ang) * rad, a: 0.12 + rand() * 0.35 });
      }

      const fwhmMoffat = () => 2.0 * alpha * Math.sqrt(Math.pow(2.0, 1.0 / beta) - 1.0);
      const moffatVal = (r) => IM0 * Math.pow(1.0 + (r / alpha) * (r / alpha), -beta);
      const expVal = (r) => ie0 * Math.exp(-r / H0);
      const totalModel = (r) => moffatVal(r) + expVal(r);
      const gaussVal = (r) => {
        const fwhm = fwhmMoffat();
        const sigma = fwhm / 2.3548;
        return IM0 * Math.exp(-(r * r) / (2 * sigma * sigma));
      };

      const syncSliders = () => {
        if (alphaSlider) alphaSlider.value = String(alpha);
        if (betaSlider) betaSlider.value = String(beta);
        if (ie0Slider) ie0Slider.value = String(ie0);
        if (alphaValEl) alphaValEl.textContent = `${alpha.toFixed(2)}"`;
        if (betaValEl) betaValEl.textContent = beta.toFixed(2);
        if (ie0ValEl) ie0ValEl.textContent = `${ie0} cts`;
      };

      const updateBanner = () => {
        if (!statusEl) return;
        const fwhm = fwhmMoffat();
        const rProbe = Math.max(6.0, sweepR);
        const trueAt8 = totalModel(8.0);
        const gaussAt8 = gaussVal(8.0);
        const missedPct = Math.min(99.9, Math.max(0, (1 - gaussAt8 / Math.max(1e-3, trueAt8)) * 100));

        const line1 = `<span class="uv-status-line"><strong>Model Params:</strong> Moffat core <strong>α = ${alpha.toFixed(2)}"</strong>, <strong>β = ${beta.toFixed(2)}</strong> (FWHM = <strong>${fwhm.toFixed(3)}"</strong>) · UV halo <strong>I_e0 = ${ie0} cts</strong> · ring <strong>r = ${sweepR.toFixed(1)}"</strong>.</span>`;
        const line2 = `<span class="uv-status-line"><strong>Single Gaussian (Left):</strong> Plunges to ${gaussAt8.toFixed(2)} cts at <code>r = 8"</code>, missing <strong>${missedPct.toFixed(1)}%</strong> of real outer-wing light.</span>`;
        const line3 = `<span class="uv-status-line"><strong>Moffat + Exponential (Right):</strong> Captures both core and <code>r &gt; 6"</code> mirror scatter (<strong>${trueAt8.toFixed(1)} cts</strong> at <code>8"</code>) cleanly.</span>`;
        statusEl.innerHTML = `${line1}${line2}${line3}`;

        if (gStatEl) gStatEl.textContent = `FWHM ${fwhm.toFixed(2)}" · Wing @8": ${gaussAt8.toFixed(2)} cts`;
        if (mStatEl) mStatEl.textContent = `FWHM ${fwhm.toFixed(3)}" · Wing @8": ${trueAt8.toFixed(1)} cts`;
      };

      function draw2DStar(ctx, isMoffat) {
        ctx.clearRect(0, 0, W2, H2);
        const cx = W2 / 2;
        const cy = H2 / 2;
        const pxPerArcsec = 9.0;

        // Faint sky background
        ctx.fillStyle = "#08080b";
        ctx.fillRect(0, 0, W2, H2);

        // Extended halo glow for Moffat+Exp
        if (isMoffat) {
          const haloR = Math.min(84, (ie0 / 80) * 48 + 26);
          const hGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, haloR);
          hGrad.addColorStop(0, "rgba(229, 168, 85, 0.55)");
          hGrad.addColorStop(0.45, `rgba(208, 143, 57, ${Math.min(0.32, ie0 / 320)})`);
          hGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = hGrad;
          ctx.beginPath();
          ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
          ctx.fill();

          for (const d of starNoise) {
            ctx.fillStyle = `rgba(237, 237, 239, ${d.a * Math.min(1, ie0 / 85)})`;
            ctx.fillRect(cx + d.dx, cy + d.dy, 1.5, 1.5);
          }
        }

        // Sharp core
        const coreR = Math.max(10, fwhmMoffat() * pxPerArcsec * 1.35);
        const cGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, coreR);
        cGrad.addColorStop(0, "#ffffff");
        cGrad.addColorStop(0.35, isMoffat ? "#fde68a" : "#cbd5e1");
        cGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = cGrad;
        ctx.beginPath();
        ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
        ctx.fill();

        // Sweeping aperture circle
        const ringPx = sweepR * (W2 * 0.36 / 14);
        ctx.strokeStyle = isMoffat ? "#34d399" : "#f87171";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(cx, cy, ringPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#9b9ba5";
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillText("81×81 px Cutout (0.417\"/px)", 12, 18);
        ctx.fillStyle = isMoffat ? "#34d399" : "#f87171";
        ctx.textAlign = "right";
        ctx.fillText(`r = ${sweepR.toFixed(1)}"`, W2 - 12, 18);
      }

      function draw1DProfile(ctx, isMoffat) {
        ctx.clearRect(0, 0, W1, H1);
        const padL = 44, padR = 14, padT = 16, padB = 26;
        const pw = W1 - padL - padR;
        const ph = H1 - padT - padB;
        const logMin = -3, logMax = 4.2;

        const yForLog = (val) => {
          const lv = Math.max(logMin, Math.min(logMax, Math.log10(Math.max(1e-4, val))));
          return padT + ph - ((lv - logMin) / (logMax - logMin)) * ph;
        };

        // Gridlines at 10^-2, 10^0, 10^2, 10^4
        ctx.strokeStyle = "#202027";
        ctx.lineWidth = 1;
        [-2, 0, 2, 4].forEach((exp) => {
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

        // Reference observed UVIT Star_0 points (Moffat + Exp baseline)
        ctx.fillStyle = "rgba(237, 237, 239, 0.55)";
        for (let r = 0.25; r <= 13.5; r += 0.55) {
          const x = padL + (r / 14) * pw;
          const y = yForLog(totalModel(r));
          ctx.beginPath();
          ctx.arc(x, y, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }

        if (isMoffat) {
          // Moffat component (red dashed)
          ctx.save();
          ctx.strokeStyle = "rgba(248, 113, 113, 0.72)";
          ctx.lineWidth = 1.5;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          for (let i = 0; i <= 100; i++) {
            const r = (i / 100) * 14;
            const x = padL + (r / 14) * pw;
            const y = yForLog(moffatVal(r));
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();

          // Exponential component (blue dashed)
          ctx.strokeStyle = "rgba(96, 165, 250, 0.8)";
          ctx.beginPath();
          for (let i = 0; i <= 100; i++) {
            const r = (i / 100) * 14;
            const x = padL + (r / 14) * pw;
            const y = yForLog(expVal(r));
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
          ctx.restore();
        }

        // Active model total curve
        ctx.strokeStyle = isMoffat ? "#34d399" : "#f87171";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const r = (i / 120) * 14;
          const x = padL + (r / 14) * pw;
          const y = yForLog(isMoffat ? totalModel(r) : gaussVal(r));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Sweeping radius line
        const sx = padL + (sweepR / 14) * pw;
        ctx.strokeStyle = "rgba(229, 168, 85, 0.55)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sx, padT);
        ctx.lineTo(sx, padT + ph);
        ctx.stroke();

        ctx.fillStyle = "#9b9ba5";
        ctx.font = "500 9.5px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        [0, 4, 8, 12].forEach((rv) => {
          ctx.fillText(`${rv}"`, padL + (rv / 14) * pw, padT + ph + 14);
        });
        ctx.fillText("Aperture radius (arcsec)", padL + pw / 2, H1 - 3);
      }

      presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const cfg = PRESETS[btn.dataset.psfPreset];
          if (!cfg) return;
          alpha = cfg.alpha;
          beta = cfg.beta;
          ie0 = cfg.ie0;
          syncSliders();
          presetBtns.forEach((b) => {
            const act = b === btn;
            b.classList.toggle("is-active", act);
            b.setAttribute("aria-pressed", String(act));
          });
          draw2DStar(g2Ctx, false);
          draw1DProfile(g1Ctx, false);
          draw2DStar(m2Ctx, true);
          draw1DProfile(m1Ctx, true);
          updateBanner();
          emit(`uvit-primer-${btn.dataset.psfPreset}`);
        });
      });

      const onSlider = () => {
        if (alphaSlider) alpha = Number(alphaSlider.value);
        if (betaSlider) beta = Number(betaSlider.value);
        if (ie0Slider) ie0 = Number(ie0Slider.value);
        syncSliders();
        presetBtns.forEach((b) => {
          b.classList.remove("is-active");
          b.setAttribute("aria-pressed", "false");
        });
        draw2DStar(g2Ctx, false);
        draw1DProfile(g1Ctx, false);
        draw2DStar(m2Ctx, true);
        draw1DProfile(m1Ctx, true);
        updateBanner();
      };
      if (alphaSlider) alphaSlider.addEventListener("input", onSlider);
      if (betaSlider) betaSlider.addEventListener("input", onSlider);
      if (ie0Slider) ie0Slider.addEventListener("input", onSlider);

      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((e) => e.isIntersecting);
          if (isVisible) lastTs = performance.now();
        },
        { threshold: 0.05 }
      );
      observer.observe(primerRoot);

      function loopPrimer(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        if (isVisible && !prefersReduced) {
          sweepR += sweepDir * dt * 2.4;
          if (sweepR >= 13.0) { sweepR = 13.0; sweepDir = -1; }
          if (sweepR <= 0.8) { sweepR = 0.8; sweepDir = 1; }
          draw2DStar(g2Ctx, false);
          draw1DProfile(g1Ctx, false);
          draw2DStar(m2Ctx, true);
          draw1DProfile(m1Ctx, true);
          updateBanner();
        }
        requestAnimationFrame(loopPrimer);
      }

      syncSliders();
      draw2DStar(g2Ctx, false);
      draw1DProfile(g1Ctx, false);
      draw2DStar(m2Ctx, true);
      draw1DProfile(m1Ctx, true);
      updateBanner();
      if (!prefersReduced) requestAnimationFrame(loopPrimer);
    }
  }

  /* ==========================================================================
     ANIMATION 2: Multi-Band PSF Homogenization & Color Bias Lab (#counterfactuals)
     ========================================================================== */
  const bandRoot = document.querySelector("[data-band-sim]");
  if (bandRoot) {
    const rawCanvas = bandRoot.querySelector("[data-band-raw]");
    const matchCanvas = bandRoot.querySelector("[data-band-matched]");
    const curveCanvas = bandRoot.querySelector("[data-band-curve]");

    const presetBtns = Array.from(bandRoot.querySelectorAll("[data-band-preset]"));
    const playBtn = bandRoot.querySelector("[data-band-play]");
    const resetBtn = bandRoot.querySelector("[data-band-reset]");
    const fwhmASlider = bandRoot.querySelector("[data-band-fwhma]");
    const fwhmBSlider = bandRoot.querySelector("[data-band-fwhmb]");
    const targetSlider = bandRoot.querySelector("[data-band-target]");

    const fwhmAValEl = bandRoot.querySelector("[data-band-fwhma-val]");
    const fwhmBValEl = bandRoot.querySelector("[data-band-fwhmb-val]");
    const targetValEl = bandRoot.querySelector("[data-band-target-val]");
    const rawStatEl = bandRoot.querySelector("[data-band-raw-stat]");
    const matchStatEl = bandRoot.querySelector("[data-band-matched-stat]");
    const curveStatEl = bandRoot.querySelector("[data-band-curve-stat]");
    const statusEl = bandRoot.querySelector("[data-band-status]");

    if (rawCanvas && matchCanvas && curveCanvas) {
      const W2 = 460, H2 = 228;
      const WC = 940, HC = 178;
      const rCtx = setupHiDPICanvas(rawCanvas, W2, H2);
      const mCtx = setupHiDPICanvas(matchCanvas, W2, H2);
      const cCtx = setupHiDPICanvas(curveCanvas, WC, HC);

      const PRESETS = {
        uvit_decals: { a: 1.23, b: 0.90, target: 1.40, label: "UVIT FUV vs. DECaLS r" },
        uvit_hst: { a: 1.45, b: 0.35, target: 1.55, label: "UVIT NUV vs. HST Optical" },
        seeing: { a: 1.23, b: 2.05, target: 2.15, label: "UVIT vs. Broad Ground Seeing" }
      };

      let fwhmA = PRESETS.uvit_decals.a; // UVIT (blue/cyan)
      let fwhmB = PRESETS.uvit_decals.b; // Optical (copper/amber)
      let targetFwhm = PRESETS.uvit_decals.target;
      const prefersReduced2 =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      let sweepR = prefersReduced2 ? 5.0 : 1.5;
      let sweepDir = 1;
      let running = !prefersReduced2;
      let isVisible = true;
      let lastTs = performance.now();

      // Galaxy spiral UV knots + field star
      const knots = [
        { dx: -44, dy: -16, r: 10 },
        { dx: 48, dy: 14, r: 11 },
        { dx: -18, dy: 34, r: 9 },
        { dx: 24, dy: -32, r: 9 }
      ];

      const syncSliders = () => {
        if (fwhmASlider) fwhmASlider.value = String(fwhmA);
        if (fwhmBSlider) fwhmBSlider.value = String(fwhmB);
        if (targetSlider) targetSlider.value = String(targetFwhm);
        if (fwhmAValEl) fwhmAValEl.textContent = `${fwhmA.toFixed(2)}"`;
        if (fwhmBValEl) fwhmBValEl.textContent = `${fwhmB.toFixed(2)}"`;
        if (targetValEl) targetValEl.textContent = `${targetFwhm.toFixed(2)}"`;
      };

      // Analytical enclosed-energy color bias Δmag(r) = -2.5 * log10(E_A(r) / E_B(r))
      const enclosedFrac = (r, fwhm) => {
        const sig = Math.max(0.15, fwhm / 2.3548);
        return 1.0 - Math.exp(-(r * r) / (2 * sig * sig));
      };

      const colorBiasAt = (r, fa, fb) => {
        const ea = Math.max(1e-4, enclosedFrac(r, fa));
        const eb = Math.max(1e-4, enclosedFrac(r, fb));
        return -2.5 * Math.log10(ea / eb);
      };

      const updateBanner = () => {
        const effA = Math.max(fwhmA, targetFwhm);
        const effB = Math.max(fwhmB, targetFwhm);
        const biasAtR = colorBiasAt(sweepR, fwhmA, fwhmB);
        const matchedBiasAtR = colorBiasAt(sweepR, effA, effB);
        const peakRawBias = Math.max(
          Math.abs(colorBiasAt(0.8, fwhmA, fwhmB)),
          Math.abs(colorBiasAt(2.0, fwhmA, fwhmB))
        );

        if (rawStatEl) rawStatEl.textContent = `ΔFWHM ${Math.abs(fwhmA - fwhmB).toFixed(2)}" · Bias ${biasAtR >= 0 ? "+" : ""}${biasAtR.toFixed(2)} mag`;
        if (matchStatEl) matchStatEl.textContent = `Target ${targetFwhm.toFixed(2)}" · Bias ${matchedBiasAtR >= 0 ? "+" : ""}${matchedBiasAtR.toFixed(2)} mag`;
        if (curveStatEl) curveStatEl.textContent = `Aperture r = ${sweepR.toFixed(1)}"`;

        if (statusEl) {
          const line1 = `<span class="uv-status-line"><strong>Resolution Setup:</strong> UVIT <strong>${fwhmA.toFixed(2)}"</strong> vs. Optical <strong>${fwhmB.toFixed(2)}"</strong> → Target kernel <strong>${targetFwhm.toFixed(2)}"</strong> (aperture <strong>r = ${sweepR.toFixed(1)}"</strong>).</span>`;
          const line2 = `<span class="uv-status-line"><strong>Unmatched Bands (Left):</strong> Mismatched blurs create false outer-halo rings and up to <strong>±${peakRawBias.toFixed(2)} mag</strong> color bias.</span>`;
          const line3 = `<span class="uv-status-line"><strong>PSF-Homogenized (Right):</strong> Convolving both frames to common resolution cuts color bias to <strong>${Math.abs(matchedBiasAtR).toFixed(3)} mag</strong>.</span>`;
          statusEl.innerHTML = `${line1}${line2}${line3}`;
        }
      };

      function drawDualBandScene(ctx, fa, fb, isMatched) {
        ctx.clearRect(0, 0, W2, H2);
        ctx.fillStyle = "#08080b";
        ctx.fillRect(0, 0, W2, H2);

        const gx = W2 * 0.40;
        const gy = H2 * 0.52;
        const pxScale = 14.0;

        // Draw Band B (Copper/Amber Optical) & Band A (Cool Cyan UVIT) layered additively
        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        const drawBlob = (x, y, baseR, fwhm, rgb) => {
          const rad = baseR + fwhm * pxScale;
          const grad = ctx.createRadialGradient(x, y, 1, x, y, rad);
          grad.addColorStop(0, `rgba(${rgb}, 0.72)`);
          grad.addColorStop(0.45, `rgba(${rgb}, 0.25)`);
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(x, y, rad, 0, Math.PI * 2);
          ctx.fill();
        };

        // Galaxy disk + core
        drawBlob(gx, gy, 36, fb, "229, 148, 65");
        drawBlob(gx, gy, 36, fa, "96, 185, 255");

        // UV clumps
        for (const k of knots) {
          drawBlob(gx + k.dx, gy + k.dy, k.r, fb, "229, 148, 65");
          drawBlob(gx + k.dx, gy + k.dy, k.r, fa, "96, 185, 255");
        }

        // Reference star on right
        const sx = W2 * 0.80;
        const sy = H2 * 0.48;
        drawBlob(sx, sy, 8, fb, "229, 148, 65");
        drawBlob(sx, sy, 8, fa, "96, 185, 255");
        ctx.restore();

        // Aperture ring on galaxy
        const ringPx = sweepR * (58 / 8);
        ctx.strokeStyle = isMatched ? "#34d399" : "#f87171";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(gx, gy, ringPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#9b9ba5";
        ctx.font = "600 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillText("Galaxy + Star Field", 12, 18);
        ctx.textAlign = "center";
        ctx.fillText("Gaia Ref Star", sx, sy + 42);
      }

      function drawBiasCurve() {
        cCtx.clearRect(0, 0, WC, HC);
        const padL = 52, padR = 20, padT = 18, padB = 28;
        const pw = WC - padL - padR;
        const ph = HC - padT - padB;
        const maxBias = 1.5;

        const yForBias = (b) => {
          const clamped = Math.max(-maxBias, Math.min(maxBias, b));
          return padT + ph / 2 - (clamped / maxBias) * (ph / 2);
        };

        // Horizontal gridlines
        cCtx.strokeStyle = "#202027";
        cCtx.lineWidth = 1;
        [-1.0, 0, 1.0].forEach((b) => {
          const y = yForBias(b);
          cCtx.beginPath();
          cCtx.moveTo(padL, y);
          cCtx.lineTo(padL + pw, y);
          cCtx.stroke();
          cCtx.fillStyle = "#9b9ba5";
          cCtx.font = "500 10px 'JetBrains Mono', monospace";
          cCtx.textAlign = "right";
          cCtx.fillText(`${b > 0 ? "+" : ""}${b.toFixed(1)}`, padL - 8, y + 3.5);
        });

        // Unmatched color bias curve
        cCtx.strokeStyle = "#f87171";
        cCtx.lineWidth = 2.4;
        cCtx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const r = 0.5 + (i / 120) * 11.5;
          const x = padL + ((r - 0.5) / 11.5) * pw;
          const y = yForBias(colorBiasAt(r, fwhmA, fwhmB));
          if (i === 0) cCtx.moveTo(x, y);
          else cCtx.lineTo(x, y);
        }
        cCtx.stroke();

        // Matched color bias curve
        const effA = Math.max(fwhmA, targetFwhm);
        const effB = Math.max(fwhmB, targetFwhm);
        cCtx.strokeStyle = "#34d399";
        cCtx.lineWidth = 2.4;
        cCtx.beginPath();
        for (let i = 0; i <= 120; i++) {
          const r = 0.5 + (i / 120) * 11.5;
          const x = padL + ((r - 0.5) / 11.5) * pw;
          const y = yForBias(colorBiasAt(r, effA, effB));
          if (i === 0) cCtx.moveTo(x, y);
          else cCtx.lineTo(x, y);
        }
        cCtx.stroke();

        // Sweep line
        const sx = padL + ((sweepR - 0.5) / 11.5) * pw;
        cCtx.strokeStyle = "rgba(229, 168, 85, 0.55)";
        cCtx.lineWidth = 1.4;
        cCtx.beginPath();
        cCtx.moveTo(sx, padT);
        cCtx.lineTo(sx, padT + ph);
        cCtx.stroke();

        cCtx.fillStyle = "#9b9ba5";
        cCtx.font = "500 10px 'JetBrains Mono', monospace";
        cCtx.textAlign = "center";
        [1, 3, 6, 9, 12].forEach((rv) => {
          const x = padL + ((rv - 0.5) / 11.5) * pw;
          cCtx.fillText(`${rv}"`, x, padT + ph + 15);
        });
        cCtx.fillText("Aperture Radius (arcsec) · Solid Red: Unmatched Bias · Solid Green: PSF-Matched", padL + pw / 2, HC - 3);
      }

      function drawAll() {
        const effA = Math.max(fwhmA, targetFwhm);
        const effB = Math.max(fwhmB, targetFwhm);
        drawDualBandScene(rCtx, fwhmA, fwhmB, false);
        drawDualBandScene(mCtx, effA, effB, true);
        drawBiasCurve();
        updateBanner();
      }

      presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          const cfg = PRESETS[btn.dataset.bandPreset];
          if (!cfg) return;
          fwhmA = cfg.a;
          fwhmB = cfg.b;
          targetFwhm = cfg.target;
          syncSliders();
          presetBtns.forEach((b) => {
            const act = b === btn;
            b.classList.toggle("is-active", act);
            b.setAttribute("aria-pressed", String(act));
          });
          drawAll();
          emit(`uvit-band-${btn.dataset.bandPreset}`);
        });
      });

      if (playBtn) {
        playBtn.addEventListener("click", () => {
          running = !running;
          playBtn.textContent = running ? "Pause" : "Resume";
          playBtn.classList.toggle("is-active", running);
        });
      }
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          sweepR = 1.5;
          sweepDir = 1;
          drawAll();
        });
      }

      const onSlider = () => {
        if (fwhmASlider) fwhmA = Number(fwhmASlider.value);
        if (fwhmBSlider) fwhmB = Number(fwhmBSlider.value);
        if (targetSlider) targetFwhm = Number(targetSlider.value);
        syncSliders();
        presetBtns.forEach((b) => {
          b.classList.remove("is-active");
          b.setAttribute("aria-pressed", "false");
        });
        drawAll();
      };
      if (fwhmASlider) fwhmASlider.addEventListener("input", onSlider);
      if (fwhmBSlider) fwhmBSlider.addEventListener("input", onSlider);
      if (targetSlider) targetSlider.addEventListener("input", onSlider);

      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((e) => e.isIntersecting);
          if (isVisible) lastTs = performance.now();
        },
        { threshold: 0.05 }
      );
      observer.observe(bandRoot);

      function loopBand(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        if (isVisible && running) {
          sweepR += sweepDir * dt * 1.65;
          if (sweepR >= 11.5) { sweepR = 11.5; sweepDir = -1; }
          if (sweepR <= 0.8) { sweepR = 0.8; sweepDir = 1; }
          drawAll();
        }
        requestAnimationFrame(loopBand);
      }

      syncSliders();
      drawAll();
      requestAnimationFrame(loopBand);
    }
  }
})();
