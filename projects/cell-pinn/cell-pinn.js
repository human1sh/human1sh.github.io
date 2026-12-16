/* ==========================================================================
   CELL-PINN — OOD Extrapolation Primer, Digital Twin Lab & C++17 Benchmark
   ========================================================================== */
(function () {
  "use strict";

  const reducedMotion = () => Boolean(window.__hbReducedMotion);

  const katexCache = new Map();
  function tex(expr) {
    if (!window.katex) return expr;
    if (katexCache.has(expr)) return katexCache.get(expr);
    try {
      const html = window.katex.renderToString(expr, { throwOnError: false });
      katexCache.set(expr, html);
      return html;
    } catch {
      return expr;
    }
  }

  /* ========================================================================
     1. Interactive Primer 1: Future-Cycle OOD Extrapolation Lab
     ======================================================================== */
  function initOodPrimer() {
    const canvas = document.getElementById("cp-primer-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const tempSlider = document.getElementById("cp-temp-slider");
    const tempVal = document.getElementById("cp-temp-val");
    const modeBtns = document.querySelectorAll("[data-cp-mode]");
    const stTemp = document.getElementById("cp-st-temp");
    const stEol = document.getElementById("cp-st-eol");
    const stMono = document.getElementById("cp-st-mono");

    let mode = "all"; // all | pinn | base
    let tempC = parseFloat(tempSlider ? tempSlider.value : "24");

    function render() {
      const w = canvas.width;
      const h = canvas.height;
      const pad = { l: 44, r: 16, t: 24, b: 28 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#070b14";
      ctx.fillRect(0, 0, w, h);

      // Arrhenius acceleration factor relative to 24 C
      const accel = Math.exp(0.022 * (tempC - 24));
      const maxN = 170;
      const trainCut = 84;

      const sx = (n) => pad.l + (n / maxN) * pw;
      const sy = (soh) => pad.t + (1 - (soh - 60) / 45) * ph;

      // Train vs Future OOD shading
      ctx.fillStyle = "rgba(56, 189, 248, 0.06)";
      ctx.fillRect(pad.l, pad.t, sx(trainCut) - pad.l, ph);
      ctx.fillStyle = "rgba(245, 158, 11, 0.05)";
      ctx.fillRect(sx(trainCut), pad.t, w - pad.r - sx(trainCut), ph);

      // 80% EOL dashed threshold
      const y80 = sy(80);
      ctx.strokeStyle = "rgba(244, 63, 94, 0.55)";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(pad.l, y80);
      ctx.lineTo(w - pad.r, y80);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#fda4af";
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      ctx.fillText("80% EOL", w - 62, y80 - 5);

      // Train horizon divider
      ctx.strokeStyle = "rgba(148, 163, 184, 0.35)";
      ctx.beginPath();
      ctx.moveTo(sx(trainCut), pad.t);
      ctx.lineTo(sx(trainCut), h - pad.b);
      ctx.stroke();
      ctx.fillStyle = "#94a3b8";
      ctx.fillText("Train ≤50%", pad.l + 6, pad.t + 12);
      ctx.fillText("Future OOD >60%", sx(trainCut) + 6, pad.t + 12);

      // True physics SOH curve
      const trueSoh = (n) => 100 - 11.2 * accel * Math.sqrt(n / 100) - 7.8 * accel * Math.pow(n / 100, 1.35);

      // Plot HistGBR (flatlines past trainCut)
      if (mode === "all" || mode === "base") {
        ctx.strokeStyle = "#f59e0b";
        ctx.setLineDash([6, 4]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let n = 0; n <= maxN; n += 2) {
          const val = n <= trainCut ? trueSoh(n) : trueSoh(trainCut);
          const x = sx(n);
          const y = sy(Math.max(60, Math.min(104, val)));
          if (n === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        // Unconstrained MLP (oscillates / unphysical healing past trainCut)
        ctx.strokeStyle = "#f43f5e";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let n = 0; n <= maxN; n += 2) {
          let val = trueSoh(n);
          if (n > trainCut) {
            const d = (n - trainCut) / 40;
            val += Math.sin(d * 2.2) * 4.5 + d * d * 2.6;
          }
          const x = sx(n);
          const y = sy(Math.max(60, Math.min(104, val)));
          if (n === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // CELL-PINN (Monotonic physics-constrained)
      if (mode === "all" || mode === "pinn") {
        ctx.strokeStyle = "#34d399";
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        for (let n = 0; n <= maxN; n += 2) {
          const val = trueSoh(n);
          const x = sx(n);
          const y = sy(Math.max(60, Math.min(104, val)));
          if (n === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Estimate EOL cycle
      let eolCycle = maxN;
      for (let n = 1; n <= maxN; n++) {
        if (trueSoh(n) <= 80) {
          eolCycle = n;
          break;
        }
      }

      // Axes labels
      ctx.fillStyle = "#94a3b8";
      ctx.font = "500 10px 'JetBrains Mono', monospace";
      ctx.fillText("100%", 6, sy(100) + 3);
      ctx.fillText("80%", 10, sy(80) + 3);
      ctx.fillText("65%", 10, sy(65) + 3);
      ctx.fillText("Cycle N", w / 2 - 20, h - 8);

      if (tempVal) tempVal.textContent = tempC.toFixed(0) + "°C";
      if (stTemp) stTemp.innerHTML = "Temp " + tex("T = " + tempC.toFixed(0) + "^\\circ\\text{C}");
      if (stEol) stEol.textContent = "Est. 80% EOL: ~" + eolCycle + " cycles";
      if (stMono) stMono.innerHTML = tex("\\partial\\text{SOH}/\\partial N \\le 0") + " (0.00% viol)";
    }

    if (tempSlider) {
      tempSlider.addEventListener("input", () => {
        tempC = parseFloat(tempSlider.value);
        render();
      });
    }

    modeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        modeBtns.forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        mode = btn.getAttribute("data-cp-mode") || "all";
        render();
      });
    });

    render();
    window.addEventListener("load", render);
  }

  /* ========================================================================
     2. Interactive Digital Twin Lab: NASA 18650 Cells
     ======================================================================== */
  const CELLS = [
    { id: "B0005", temp: "24°C", load: "2.0 A", eol: 124, maxN: 168, kSei: 10.6, kLam: 7.4 },
    { id: "B0006", temp: "24°C", load: "2.0 A", eol: 108, maxN: 168, kSei: 12.1, kLam: 9.2 },
    { id: "B0007", temp: "24°C", load: "2.0 A", eol: 136, maxN: 168, kSei: 9.8, kLam: 6.5 },
    { id: "B0018", temp: "24°C", load: "2.0 A", eol: 96, maxN: 132, kSei: 11.8, kLam: 8.8 }
  ];

  function initBatteryLab() {
    const canvas = document.getElementById("cp-twin-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const cellBtns = document.querySelectorAll("[data-cell-idx]");
    const cycleSlider = document.getElementById("cp-cycle-slider");
    const cycleVal = document.getElementById("cp-cycle-val");
    const btnPrev = document.getElementById("cp-btn-prev");
    const btnPlay = document.getElementById("cp-btn-play");
    const btnNext = document.getElementById("cp-btn-next");

    const telSoh = document.getElementById("cp-tel-soh");
    const telRul = document.getElementById("cp-tel-rul");
    const telEol = document.getElementById("cp-tel-eol");
    const telSlope = document.getElementById("cp-tel-slope");

    let cellIdx = 0;
    let curCycle = 124;
    let playing = false;
    let rafId = null;

    function sohAt(c, n) {
      return Math.max(58, 100 - c.kSei * Math.sqrt(n / 100) - c.kLam * Math.pow(n / 100, 1.32));
    }

    function draw() {
      const c = CELLS[cellIdx];
      const w = canvas.width;
      const h = canvas.height;
      const pad = { l: 42, r: 18, t: 24, b: 30 };
      const pw = w - pad.l - pad.r;
      const ph = h - pad.t - pad.b;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#080c17";
      ctx.fillRect(0, 0, w, h);

      const sx = (n) => pad.l + (n / c.maxN) * pw;
      const sy = (s) => pad.t + (1 - (s - 58) / 45) * ph;

      // 80% EOL line
      ctx.strokeStyle = "rgba(244, 63, 94, 0.55)";
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(pad.l, sy(80));
      ctx.lineTo(w - pad.r, sy(80));
      ctx.stroke();
      ctx.setLineDash([]);

      // Full curve (faint)
      ctx.strokeStyle = "rgba(52, 211, 153, 0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let n = 0; n <= c.maxN; n += 2) {
        const x = sx(n);
        const y = sy(sohAt(c, n));
        if (n === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Active curve up to curCycle
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let n = 0; n <= curCycle; n += 1) {
        const x = sx(n);
        const y = sy(sohAt(c, n));
        if (n === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Marker
      const curSoh = sohAt(c, curCycle);
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(sx(curCycle), sy(curSoh), 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Header badge
      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.fillRect(10, 8, 250, 22);
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 11px 'JetBrains Mono', monospace";
      ctx.fillText(`NASA ${c.id} · ${c.temp} · ${c.load}`, 18, 23);

      const rul = Math.max(0, c.eol - curCycle);
      const slope = (sohAt(c, Math.min(c.maxN, curCycle + 1)) - sohAt(c, Math.max(0, curCycle - 1))) / 2;

      if (cycleVal) cycleVal.textContent = `Cycle ${Math.round(curCycle)}`;
      if (telSoh) telSoh.innerHTML = `<span class="cp-tel-label">Predicted SOH</span><span class="cp-tel-val">${curSoh.toFixed(1)}%</span><span class="cp-tel-sub">80% EOL threshold</span>`;
      if (telRul) telRul.innerHTML = `<span class="cp-tel-label">Remaining Life</span><span class="cp-tel-val">${rul} cycles</span><span class="cp-tel-sub">${rul === 0 ? "Past EOL" : "To 80% SOH"}</span>`;
      if (telEol) telEol.innerHTML = `<span class="cp-tel-label">EOL Crossing</span><span class="cp-tel-val">Cycle ${c.eol}</span><span class="cp-tel-sub">±8.9 cyc OOD MAE</span>`;
      if (telSlope) telSlope.innerHTML = `<span class="cp-tel-label">Fade Slope</span><span class="cp-tel-val">${slope.toFixed(3)}%/cyc</span><span class="cp-tel-sub">Monotonic ≤ 0</span>`;
    }

    function stepAnim() {
      if (!playing) return;
      const c = CELLS[cellIdx];
      curCycle += 1;
      if (curCycle >= c.maxN) {
        curCycle = c.maxN;
        playing = false;
        if (btnPlay) btnPlay.textContent = "▶ Play";
      }
      if (cycleSlider) cycleSlider.value = String(Math.round(curCycle));
      draw();
      if (playing) rafId = requestAnimationFrame(stepAnim);
    }

    cellBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        cellBtns.forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        cellIdx = parseInt(btn.getAttribute("data-cell-idx") || "0", 10);
        const c = CELLS[cellIdx];
        if (cycleSlider) {
          cycleSlider.max = String(c.maxN);
          curCycle = Math.min(curCycle, c.maxN);
          cycleSlider.value = String(curCycle);
        }
        draw();
      });
    });

    if (cycleSlider) {
      cycleSlider.addEventListener("input", () => {
        playing = false;
        if (btnPlay) btnPlay.textContent = "▶ Play";
        curCycle = parseFloat(cycleSlider.value);
        draw();
      });
    }

    if (btnPrev) {
      btnPrev.addEventListener("click", () => {
        playing = false;
        if (btnPlay) btnPlay.textContent = "▶ Play";
        curCycle = Math.max(0, curCycle - 10);
        if (cycleSlider) cycleSlider.value = String(Math.round(curCycle));
        draw();
      });
    }

    if (btnNext) {
      btnNext.addEventListener("click", () => {
        const c = CELLS[cellIdx];
        playing = false;
        if (btnPlay) btnPlay.textContent = "▶ Play";
        curCycle = Math.min(c.maxN, curCycle + 10);
        if (cycleSlider) cycleSlider.value = String(Math.round(curCycle));
        draw();
      });
    }

    if (btnPlay) {
      btnPlay.addEventListener("click", () => {
        const c = CELLS[cellIdx];
        if (reducedMotion()) {
          curCycle = c.maxN;
          if (cycleSlider) cycleSlider.value = String(c.maxN);
          draw();
          return;
        }
        playing = !playing;
        if (playing) {
          if (curCycle >= c.maxN) curCycle = 0;
          btnPlay.textContent = "❚❚ Pause";
          rafId = requestAnimationFrame(stepAnim);
        } else {
          btnPlay.textContent = "▶ Play";
          if (rafId) cancelAnimationFrame(rafId);
        }
      });
    }

    draw();
  }

  /* ========================================================================
     3. C++17 vs Python ONNX Runtime Latency Bar Chart
     ======================================================================== */
  function initLatencyChart() {
    const canvas = document.getElementById("cp-bench-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const bars = [
      { label: "PyTorch Py", ms: 0.488, sub: "1.00×", color: "#94a3b8" },
      { label: "ONNX Py", ms: 0.172, sub: "2.84×", color: "#38bdf8" },
      { label: "C++17 FP32", ms: 0.101, sub: "4.81×", color: "#34d399" },
      { label: "C++17 INT8", ms: 0.115, sub: "4.24×", color: "#f59e0b" }
    ];

    const w = canvas.width;
    const h = canvas.height;
    const pad = { l: 38, r: 16, t: 24, b: 36 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    ctx.fillStyle = "#080c17";
    ctx.fillRect(0, 0, w, h);

    const maxMs = 0.55;
    const barW = pw / bars.length - 16;
    bars.forEach((b, i) => {
      const x = pad.l + i * (pw / bars.length) + 8;
      const bh = (b.ms / maxMs) * ph;
      const y = pad.t + ph - bh;

      ctx.fillStyle = b.color;
      ctx.fillRect(x, y, barW, bh);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 10.5px 'JetBrains Mono', monospace";
      ctx.fillText(b.ms.toFixed(3) + " ms", x - 2, y - 6);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "500 10px 'JetBrains Mono', monospace";
      ctx.fillText(b.label, x, h - 14);
    });
  }

  /* ========================================================================
     4. Interactive EV Ride Lab: 5 PM India Commute (34°C Ambient)
     ======================================================================== */
  function initEvRideLab() {
    const canvas = document.getElementById("cp-ride-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const knob = document.getElementById("cp-power-knob");
    const powerVal = document.getElementById("cp-power-val");
    const presets = document.querySelectorAll("[data-ride-preset]");
    const btnPlay = document.getElementById("cp-ride-play");
    const btnReset = document.getElementById("cp-ride-reset");

    const telAmb = document.getElementById("cp-ride-amb");
    const telTint = document.getElementById("cp-ride-tint");
    const telSoc = document.getElementById("cp-ride-soc");
    const telGap = document.getElementById("cp-ride-gap");

    const T_AMB = 34.0; // Standard 5 PM ride in India (°C)
    const MAX_PTS = 120;

    let cRate = parseFloat(knob ? knob.value : "1.8");
    let tInt = T_AMB;
    let soc = 100.0;
    let predCap = 100.0;
    let actualCap = 100.0;
    let history = [{ pred: 100, act: 100, temp: T_AMB }];
    let running = !reducedMotion();
    let tick = 0;

    function resetRide() {
      tInt = T_AMB;
      soc = 100.0;
      predCap = 100.0;
      actualCap = 100.0;
      history = [{ pred: 100, act: 100, temp: T_AMB }];
      tick = 0;
      draw();
    }

    function stepPhysics() {
      if (soc <= 5.0 || history.length >= MAX_PTS) {
        if (history.length >= MAX_PTS) {
          resetRide();
        }
        return;
      }
      // Internal Joule heating (I^2 * R) minus passive cooling toward 34°C ambient
      const targetTemp = T_AMB + 1.85 * cRate * cRate;
      tInt += (targetTemp - tInt) * 0.085;

      // Naive isothermal prediction (assumes fixed 34°C ambient)
      const baseDrop = 0.22 * cRate;
      predCap = Math.max(60, predCap - baseDrop * 0.55);

      // Actual thermal-coupled decrease (Arrhenius acceleration from internal temp rise)
      const thermalFactor = Math.exp(0.032 * (tInt - T_AMB));
      actualCap = Math.max(55, actualCap - baseDrop * 0.55 * thermalFactor);

      soc = Math.max(5, soc - 0.45 * cRate);
      history.push({ pred: predCap, act: actualCap, temp: tInt });
    }

    function draw() {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = "#080c17";
      ctx.fillRect(0, 0, w, h);

      // Left panel (x: 0..270): Animated Battery & Internal Temp Gauge
      const bx = 42;
      const by = 46;
      const bw = 96;
      const bh = 166;

      // Battery terminal cap
      ctx.fillStyle = "#475569";
      ctx.fillRect(bx + 28, by - 10, 40, 10);

      // Battery outer shell
      ctx.strokeStyle = "#64748b";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(bx, by, bw, bh);

      // Battery fill (color shifts green -> amber -> coral with internal temp)
      const fillH = Math.max(4, ((soc / 100) * (bh - 8)));
      const fillColor = tInt > 46 ? "#f43f5e" : tInt > 40 ? "#f59e0b" : "#34d399";
      ctx.fillStyle = fillColor;
      ctx.fillRect(bx + 4, by + bh - 4 - fillH, bw - 8, fillH);

      // SoC text inside battery
      ctx.fillStyle = "#f8fafc";
      ctx.font = "700 15px 'JetBrains Mono', monospace";
      ctx.fillText(Math.round(soc) + "%", bx + 26, by + bh / 2 + 5);

      // Internal Temp Thermometer bar next to battery
      const tx = 176;
      const ty = 46;
      const tw = 22;
      const th = 166;
      ctx.strokeStyle = "#475569";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx, ty, tw, th);
      const tNorm = Math.min(1, Math.max(0.05, (tInt - 25) / 35));
      const tFill = tNorm * (th - 6);
      ctx.fillStyle = tInt > 46 ? "#f43f5e" : "#f59e0b";
      ctx.fillRect(tx + 3, ty + th - 3 - tFill, tw - 6, tFill);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 11px 'JetBrains Mono', monospace";
      ctx.fillText("EV PACK", bx + 20, 28);
      ctx.fillText("T_int", tx - 6, 28);
      ctx.fillStyle = tInt > 46 ? "#fda4af" : "#fcd34d";
      ctx.fillText(tInt.toFixed(1) + "°C", tx - 10, ty + th + 18);

      // Right panel (x: 260..940): Predicted vs Actual Capacity Decrease Graph
      const gx = 276;
      const gy = 34;
      const gw = w - gx - 24;
      const gh = h - gy - 36;

      ctx.fillStyle = "rgba(15, 23, 42, 0.55)";
      ctx.fillRect(gx, gy, gw, gh);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
      ctx.lineWidth = 1;
      ctx.strokeRect(gx, gy, gw, gh);

      const sx = (i) => gx + (i / (MAX_PTS - 1)) * gw;
      const sy = (v) => gy + (1 - (v - 60) / 42) * gh;

      // Grid lines
      [100, 90, 80, 70].forEach((val) => {
        const y = sy(val);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.12)";
        ctx.beginPath();
        ctx.moveTo(gx, y);
        ctx.lineTo(gx + gw, y);
        ctx.stroke();
        ctx.fillStyle = "#94a3b8";
        ctx.font = "500 10px 'JetBrains Mono', monospace";
        ctx.fillText(val + "%", gx - 34, y + 3);
      });

      // Predicted (Naive Isothermal @ 34°C, dashed amber)
      ctx.save();
      ctx.strokeStyle = "#f59e0b";
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      history.forEach((pt, i) => {
        const x = sx(i);
        const y = sy(Math.max(60, pt.pred));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();

      // Actual (Thermal-Coupled CELL-PINN, solid cyan/coral)
      ctx.strokeStyle = tInt > 46 ? "#f43f5e" : "#34d399";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      history.forEach((pt, i) => {
        const x = sx(i);
        const y = sy(Math.max(60, pt.act));
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Legend
      ctx.fillStyle = "#f59e0b";
      ctx.font = "600 10.5px 'JetBrains Mono', monospace";
      ctx.fillText("-- Naive Predicted (Fixed 34°C)", gx + 12, gy + 18);
      ctx.fillStyle = tInt > 46 ? "#fda4af" : "#6ee7b7";
      ctx.fillText("— Actual Thermal-Coupled (T_int = " + tInt.toFixed(1) + "°C)", gx + 250, gy + 18);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "500 10px 'JetBrains Mono', monospace";
      ctx.fillText("Ride Time (5 PM India Commute · Ambient 34°C)", gx + gw / 2 - 135, h - 12);

      // Update telemetry
      const kw = Math.round(cRate * 30);
      const gap = Math.max(0, predCap - actualCap);
      if (powerVal) powerVal.textContent = `${cRate.toFixed(1)}C (${kw} kW)`;
      if (telAmb) telAmb.innerHTML = `<span class="cp-tel-label">Ambient (5 PM IN)</span><span class="cp-tel-val">${T_AMB.toFixed(0)}°C</span><span class="cp-tel-sub">Baseline assumption</span>`;
      if (telTint) telTint.innerHTML = `<span class="cp-tel-label">Internal Temp</span><span class="cp-tel-val">${tInt.toFixed(1)}°C</span><span class="cp-tel-sub">+${(tInt - T_AMB).toFixed(1)}°C Joule rise</span>`;
      if (telSoc) telSoc.innerHTML = `<span class="cp-tel-label">Effective Health</span><span class="cp-tel-val">${actualCap.toFixed(1)}%</span><span class="cp-tel-sub">Naive pred ${predCap.toFixed(1)}%</span>`;
      if (telGap) telGap.innerHTML = `<span class="cp-tel-label">Thermal Fade Gap</span><span class="cp-tel-val">-${gap.toFixed(2)}%</span><span class="cp-tel-sub">Missed by isothermal ML</span>`;
    }

    function loop() {
      tick++;
      if (running && tick % 4 === 0) {
        stepPhysics();
        draw();
      }
      requestAnimationFrame(loop);
    }

    if (knob) {
      knob.addEventListener("input", () => {
        cRate = parseFloat(knob.value);
        presets.forEach((b) => b.classList.remove("is-active"));
        draw();
      });
    }

    presets.forEach((btn) => {
      btn.addEventListener("click", () => {
        presets.forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        cRate = parseFloat(btn.getAttribute("data-ride-preset") || "1.8");
        if (knob) knob.value = String(cRate);
        draw();
      });
    });

    if (btnPlay) {
      btnPlay.addEventListener("click", () => {
        running = !running;
        btnPlay.textContent = running ? "❚❚ Pause" : "▶ Ride";
      });
    }

    if (btnReset) {
      btnReset.addEventListener("click", () => {
        resetRide();
      });
    }

    // Seed initial 15 steps so the graph is immediately readable on load
    for (let i = 0; i < 15; i++) stepPhysics();
    draw();
    requestAnimationFrame(loop);
  }

  document.addEventListener("DOMContentLoaded", () => {
    initOodPrimer();
    initBatteryLab();
    initLatencyChart();
    initEvRideLab();
  });
})();
