(() => {
  const root = document.querySelector("[data-emp-sim]");
  if (!root) return;

  const curveCanvas = root.querySelector("[data-emp-curve]");
  const histCanvas = root.querySelector("[data-emp-hist]");
  const countryBtns = Array.from(root.querySelectorAll("[data-emp-country]"));
  const modeBtns = Array.from(root.querySelectorAll("[data-emp-mode]"));
  const playBtn = root.querySelector("[data-emp-play]");
  const speedBtn = root.querySelector("[data-emp-speed]");
  const resetBtn = root.querySelector("[data-emp-reset]");

  const decaySlider = root.querySelector("[data-emp-decay]");
  const eSlider = root.querySelector("[data-emp-e]");
  const escSlider = root.querySelector("[data-emp-esc]");
  const decayValEl = root.querySelector("[data-emp-decay-val]");
  const eValEl = root.querySelector("[data-emp-e-val]");
  const escValEl = root.querySelector("[data-emp-esc-val]");

  const curveStatEl = root.querySelector("[data-emp-curve-stat]");
  const histStatEl = root.querySelector("[data-emp-hist-stat]");
  const statusEl = root.querySelector("[data-emp-status]");
  const peaksBody = document.querySelector("[data-emp-peaks-body]");
  const peaksTitle = document.querySelector("[data-emp-peaks-title]");

  if (!curveCanvas || !histCanvas) return;

  function setupHiDPICanvas(canvas, logicalW, logicalH) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(logicalW * dpr);
    canvas.height = Math.round(logicalH * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  function id50ToColor(id50) {
    const t = Math.max(0, Math.min(1, id50 / 240));
    if (t < 0.5) {
      const k = t * 2;
      const r = Math.round(96 + k * (208 - 96));
      const g = Math.round(165 + k * (143 - 165));
      const b = Math.round(250 + k * (57 - 250));
      return `rgb(${r},${g},${b})`;
    }
    const k = (t - 0.5) * 2;
    const r = Math.round(208 + k * (52 - 208));
    const g = Math.round(143 + k * (211 - 143));
    const b = Math.round(57 + k * (153 - 57));
    return `rgb(${r},${g},${b})`;
  }

  function createRng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function pearsonCorr(a, b, len) {
    if (len < 4) return 0;
    let ma = 0, mb = 0;
    for (let i = 0; i < len; i++) {
      ma += a[i];
      mb += b[i];
    }
    ma /= len;
    mb /= len;
    let num = 0, da = 0, db = 0;
    for (let i = 0; i < len; i++) {
      const va = a[i] - ma;
      const vb = b[i] - mb;
      num += va * vb;
      da += va * va;
      db += vb * vb;
    }
    const den = Math.sqrt(da * db);
    return den > 1e-9 ? num / den : 0;
  }

  const CW = 600, CH = 290;
  const HW = 380, HH = 290;
  const cCtx = setupHiDPICanvas(curveCanvas, CW, CH);
  const hCtx = setupHiDPICanvas(histCanvas, HW, HH);

  const N_AGENTS = 1200;
  const P_R = 0.35;
  const K_HALF = 180.0;
  const I_MF = 180.0;
  const I_SCE = 16.0;
  const I_C = 22.0;

  let dataset = null;
  let currentCountry = "India";
  let currentMode = "variant"; // "variant" | "stationary" | "custom"
  const prefersReduced =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let running = !prefersReduced;
  let simSpeed = 1;
  let isVisible = true;
  let lastTs = performance.now();
  let frameAcc = 0;

  // Live simulation parameters
  let paramR = 0.18;
  let paramId = 1.8;
  let paramE = 9.0;
  let paramInitId = 100.0;
  let paramEscStrength = 1.0; // multiplier on variant shock intensity
  let activeShocks = [];
  let activeScale = 250;

  // Live typed-array agent state
  let rng = createRng(42);
  let S = new Uint8Array(N_AGENTS);
  let ID50 = new Float64Array(N_AGENTS);
  let SCE2 = new Float64Array(N_AGENTS);
  let sirS = new Uint8Array(N_AGENTS); // 0=S, 1=I, 2=R

  let curWeek = 0;
  let curMult = 1.0;
  let grayPred = [];
  let sirPred = [];
  let meanIdHist = [];

  function randn(rFn) {
    const u = Math.max(1e-6, rFn());
    const v = rFn();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  function loadCountryConfig(countryName, modeName) {
    if (!dataset || !dataset.countries[countryName]) return;
    const c = dataset.countries[countryName];
    const cfg = modeName === "stationary" ? c.stationary : c.variant;
    paramR = cfg.r;
    paramId = cfg.I_d;
    paramE = cfg.E_val;
    paramInitId = cfg.init_id;
    paramEscStrength = modeName === "stationary" ? 0.0 : 1.0;
    activeShocks = modeName === "stationary" ? [] : (c.variant.shocks || []);
    activeScale = cfg.scale || 250;
    syncSliders();
    renderPeaksTable(c);
  }

  function syncSliders() {
    if (decaySlider) decaySlider.value = String(paramId);
    if (eSlider) eSlider.value = String(paramE);
    if (escSlider) escSlider.value = String(paramEscStrength);
    if (decayValEl) decayValEl.textContent = `${paramId.toFixed(1)} EU/wk`;
    if (eValEl) eValEl.textContent = `${paramE.toFixed(1)} EU`;
    if (escValEl) escValEl.textContent = `${Math.round(paramEscStrength * 100)}%`;
  }

  function renderPeaksTable(countryObj) {
    if (peaksTitle) {
      peaksTitle.textContent = `${countryObj.name}: Extracted Empirical Wave Peaks & Flank Symmetry (2020–2024)`;
    }
    if (!peaksBody) return;
    peaksBody.innerHTML = countryObj.peaks
      .map(
        (p, idx) => `
        <tr>
          <td>Wave ${idx + 1}</td>
          <td>${p.date} (wk ${p.week})</td>
          <td>${Math.round(p.cases).toLocaleString()} / day</td>
          <td>+${Math.round(p.up).toLocaleString()} / day</td>
          <td>${Math.round(p.down).toLocaleString()} / day</td>
          <td>${p.sym.toFixed(2)}</td>
        </tr>`
      )
      .join("");
  }

  function resetSimulation() {
    rng = createRng(42);
    S.fill(0);
    sirS.fill(0);
    const seeds = Math.max(6, Math.round(0.008 * N_AGENTS));
    for (let i = 0; i < N_AGENTS; i++) {
      if (i < seeds) {
        S[i] = 1;
        sirS[i] = 1;
      }
      ID50[i] = Math.max(1e-4, paramInitId + randn(rng) * 26.0);
      const sce = Math.max(1e-4, 20.0 + randn(rng) * 5.0);
      SCE2[i] = sce * sce;
    }
    curWeek = 0;
    curMult = 1.0;
    grayPred = [];
    sirPred = [];
    meanIdHist = [];
    stepOneWeek();
    drawAll();
    updateBanner();
  }

  function stepOneWeek() {
    if (!dataset || curWeek >= dataset.dates.length) return;
    const countryObj = dataset.countries[currentCountry];
    const shock = activeShocks.find((sh) => sh.wk === curWeek);
    if (shock && paramEscStrength > 0) {
      const effEsc = 1.0 - paramEscStrength * (1.0 - shock.esc);
      for (let i = 0; i < N_AGENTS; i++) {
        ID50[i] *= effEsc;
      }
      curMult = 1.0 + paramEscStrength * (shock.mult - 1.0);
    }

    const E_cur = paramE * curMult;
    let I_t = 0;
    let sumId = 0;
    let sirI = 0;
    for (let i = 0; i < N_AGENTS; i++) {
      if (S[i] === 1) I_t++;
      sumId += ID50[i];
      if (sirS[i] === 1) sirI++;
    }

    // Scale simulated counts into country daily cases
    const sirScale = countryObj.maxObs / Math.max(1, N_AGENTS * 0.25);
    grayPred.push(I_t * activeScale);
    sirPred.push(sirI * sirScale);
    meanIdHist.push(sumId / N_AGENTS);

    // Gray Immunity stochastic transition
    const I_cmax = 30.0 * paramR;
    const P_c = 0.1 * paramR;
    const I_trans = (I_cmax * Math.max(1, I_t)) / (K_HALF + I_t);
    const E2 = E_cur * E_cur;

    for (let i = 0; i < N_AGENTS; i++) {
      const id = ID50[i];
      const P_inf = E2 / (id * id + E2);
      const P1 = 1.0 - Math.pow(1.0 - P_inf, I_trans);
      const P_sce = E2 / (SCE2[i] + E2);
      const P2 = 1.0 - Math.pow(1.0 - P_sce, I_trans);

      const uRec = rng();
      const uInf = rng();
      const uSce = rng();
      const uCi = rng();

      if (S[i] === 1) {
        if (uRec < P_R) {
          S[i] = 0;
          ID50[i] = id + I_MF;
        } else if (uInf < P1) {
          S[i] = 1;
        } else if (uSce < P2) {
          S[i] = 0;
          ID50[i] = id + I_SCE;
        } else {
          S[i] = 0;
          ID50[i] = Math.max(0.0, id - paramId);
        }
      } else {
        if (uInf < P1) {
          S[i] = 1;
        } else if (uSce < P2) {
          ID50[i] = id + I_SCE + (uCi < P_c ? I_C : 0);
        } else {
          ID50[i] = Math.max(0.0, id - paramId + (uCi < P_c ? I_C : 0));
        }
      }
    }

    // Classic Binary SIR baseline transition
    const pSirInf = 1.0 - Math.pow(1.0 - 0.38 / N_AGENTS, sirI);
    for (let i = 0; i < N_AGENTS; i++) {
      if (sirS[i] === 0 && rng() < pSirInf) {
        sirS[i] = 1;
      } else if (sirS[i] === 1 && rng() < 0.22) {
        sirS[i] = 2;
      }
    }

    curWeek++;
  }

  function updateBanner() {
    if (!statusEl || !dataset) return;
    const c = dataset.countries[currentCountry];
    const len = grayPred.length;
    const rGray = pearsonCorr(c.obs, grayPred, len);
    const rSir = pearsonCorr(c.obs, sirPred, len);
    const curDate = dataset.dates[Math.max(0, len - 1)] || dataset.dates[0];
    const curObs = Math.round(c.obs[Math.max(0, len - 1)] || 0).toLocaleString();
    const curSim = Math.round(grayPred[Math.max(0, len - 1)] || 0).toLocaleString();
    const curSir = Math.round(sirPred[Math.max(0, len - 1)] || 0).toLocaleString();
    const curMeanId = (meanIdHist[Math.max(0, len - 1)] || paramInitId).toFixed(1);

    const modeTag =
      currentMode === "stationary"
        ? "Stationary"
        : currentMode === "custom"
          ? "Custom"
          : "Variant-Ext";

    const line1 = `<span class="gi-status-line"><strong>${c.name} (${modeTag} · ${curDate}, wk ${len}/240):</strong> Waning <strong>${paramId.toFixed(1)} EU/wk</strong> · pressure <strong>${paramE.toFixed(1)} EU</strong> · escape <strong>${Math.round(paramEscStrength * 100)}%</strong> (Obs: <strong>${curObs}/d</strong>).</span>`;
    const line2 = `<span class="gi-status-line"><strong>Binary SIR (Dashed Slate):</strong> <em>r</em> = <strong>${rSir.toFixed(3)}</strong> (<strong>${curSir}/d</strong>) — burns out after Wave 1 and misses later surges.</span>`;
    const line3 = `<span class="gi-status-line"><strong>Gray Immunity (Live Fit):</strong> <em>r</em> = <strong>${rGray.toFixed(3)}</strong> (<strong>${curSim}/d</strong>, Mean <code>ID50</code> <strong>${curMeanId} EU</strong>) — ${paramEscStrength === 0 ? "dwarf waves & endemic tail without variant shifts." : "waning + partial escape tracks multi-wave peaks."}</span>`;
    statusEl.innerHTML = `${line1}${line2}${line3}`;
  }

  function drawCurve() {
    if (!dataset) return;
    const c = dataset.countries[currentCountry];
    const obs = c.obs;
    const N_T = obs.length;
    cCtx.clearRect(0, 0, CW, CH);

    const padL = 56, padR = 46, padT = 24, padB = 34;
    const pw = CW - padL - padR;
    const ph = CH - padT - padB;
    const maxY = Math.max(c.maxObs * 1.12, ...grayPred, ...sirPred);

    cCtx.strokeStyle = "#202027";
    cCtx.lineWidth = 1;
    [0, 0.5, 1].forEach((f) => {
      const y = padT + ph * (1 - f);
      cCtx.beginPath();
      cCtx.moveTo(padL, y);
      cCtx.lineTo(padL + pw, y);
      cCtx.stroke();
      const val = Math.round(maxY * f);
      cCtx.fillStyle = "#9b9ba5";
      cCtx.font = "500 10px 'JetBrains Mono', monospace";
      cCtx.textAlign = "right";
      cCtx.fillText(val === 0 ? "0" : val >= 1000 ? `${Math.round(val / 1000)}k` : String(val), padL - 6, y + 3);

      cCtx.fillStyle = "#d08f39";
      cCtx.textAlign = "left";
      cCtx.fillText(String(Math.round(240 * f)), padL + pw + 6, y + 3);
    });

    cCtx.fillStyle = "#9b9ba5";
    cCtx.font = "600 9.5px 'JetBrains Mono', monospace";
    cCtx.textAlign = "left";
    cCtx.fillText("Cases / day", padL, 12);
    cCtx.fillStyle = "#d08f39";
    cCtx.textAlign = "right";
    cCtx.fillText("ID50 (EU)", CW - 6, 12);

    [
      { idx: 0, label: "2020" },
      { idx: 52, label: "2021" },
      { idx: 104, label: "2022" },
      { idx: 156, label: "2023" },
      { idx: 209, label: "2024" }
    ].forEach((yr) => {
      const x = padL + (yr.idx / (N_T - 1)) * pw;
      cCtx.strokeStyle = "rgba(255,255,255,0.05)";
      cCtx.beginPath();
      cCtx.moveTo(x, padT);
      cCtx.lineTo(x, padT + ph);
      cCtx.stroke();
      cCtx.fillStyle = "#9b9ba5";
      cCtx.font = "500 10px 'JetBrains Mono', monospace";
      cCtx.textAlign = "center";
      cCtx.fillText(yr.label, x, padT + ph + 16);
    });

    const plotArr = (arr, maxV, color, w, dash) => {
      if (arr.length < 2) return;
      cCtx.save();
      cCtx.strokeStyle = color;
      cCtx.lineWidth = w;
      if (dash) cCtx.setLineDash(dash);
      cCtx.beginPath();
      for (let i = 0; i < arr.length; i++) {
        const x = padL + (i / (N_T - 1)) * pw;
        const y = padT + ph - (Math.min(maxV, arr[i]) / maxV) * ph;
        if (i === 0) cCtx.moveTo(x, y);
        else cCtx.lineTo(x, y);
      }
      cCtx.stroke();
      cCtx.restore();
    };

    // Full observed OWID trajectory in muted white + active progress up to curWeek
    plotArr(obs, maxY, "rgba(244,244,245,0.28)", 1.6, null);
    plotArr(obs.slice(0, grayPred.length), maxY, "#f4f4f5", 2.2, null);
    plotArr(meanIdHist, 240, "rgba(208,143,57,0.65)", 1.6, [3, 3]);
    plotArr(sirPred, maxY, "#64748b", 1.8, [5, 4]);
    plotArr(grayPred, maxY, currentMode === "stationary" ? "#e5a855" : "#34d399", 2.5, null);

    // Current live cursor line
    if (grayPred.length > 0) {
      const cx = padL + ((grayPred.length - 1) / (N_T - 1)) * pw;
      cCtx.strokeStyle = "rgba(229,168,85,0.45)";
      cCtx.lineWidth = 1;
      cCtx.beginPath();
      cCtx.moveTo(cx, padT);
      cCtx.lineTo(cx, padT + ph);
      cCtx.stroke();
    }

    // Empirical peak dots
    c.peaks.forEach((pk, idx) => {
      const x = padL + (pk.week / (N_T - 1)) * pw;
      const y = padT + ph - (Math.min(maxY, pk.cases) / maxY) * ph;
      cCtx.fillStyle = "#f4f4f5";
      cCtx.beginPath();
      cCtx.arc(x, y, 3, 0, Math.PI * 2);
      cCtx.fill();
      cCtx.fillStyle = "#d4d4d8";
      cCtx.font = "600 9px 'JetBrains Mono', monospace";
      cCtx.textAlign = "center";
      cCtx.fillText(`W${idx + 1}`, x, Math.max(padT + 9, y - 7));
    });

    if (curveStatEl) {
      const rLive = pearsonCorr(obs, grayPred, grayPred.length);
      curveStatEl.textContent = `${c.name} · wk ${grayPred.length}/240 · r=${rLive.toFixed(2)}`;
    }
  }

  function drawHistogram() {
    hCtx.clearRect(0, 0, HW, HH);
    const padL = 34, padR = 14, padT = 22, padB = 34;
    const pw = HW - padL - padR;
    const ph = HH - padT - padB;

    const bins = 24;
    const counts = new Array(bins).fill(0);
    let lowTail = 0;
    for (let i = 0; i < N_AGENTS; i++) {
      if (ID50[i] < 20) lowTail++;
      const idx = Math.min(bins - 1, Math.floor((Math.min(239.9, ID50[i]) / 240) * bins));
      counts[idx]++;
    }
    const maxCount = Math.max(180, ...counts);

    hCtx.strokeStyle = "#26262c";
    hCtx.lineWidth = 1;
    [0, 0.5, 1].forEach((f) => {
      const y = padT + ph * (1 - f);
      hCtx.beginPath();
      hCtx.moveTo(padL, y);
      hCtx.lineTo(padL + pw, y);
      hCtx.stroke();
      hCtx.fillStyle = "#9b9ba5";
      hCtx.font = "500 9.5px 'JetBrains Mono', monospace";
      hCtx.textAlign = "right";
      hCtx.fillText(String(Math.round(maxCount * f)), padL - 6, y + 3);
    });

    const gap = 2;
    const bw = pw / bins - gap;
    for (let b = 0; b < bins; b++) {
      const bh = (counts[b] / maxCount) * ph;
      const x = padL + b * (bw + gap);
      const y = padT + ph - bh;
      const midId = ((b + 0.5) / bins) * 240;
      hCtx.fillStyle = id50ToColor(midId);
      hCtx.fillRect(x, y, Math.max(2, bw), bh);
    }

    hCtx.fillStyle = "#9b9ba5";
    hCtx.font = "500 9.5px 'JetBrains Mono', monospace";
    hCtx.textAlign = "center";
    [0, 60, 120, 180, 240].forEach((eu) => {
      const x = padL + (eu / 240) * pw;
      hCtx.fillText(String(eu), x, padT + ph + 14);
    });
    hCtx.fillText("Live Agent ID50 Spectrum (0 → 240 EU)", padL + pw / 2, HH - 5);

    if (histStatEl) {
      const meanId = meanIdHist.length ? meanIdHist[meanIdHist.length - 1] : paramInitId;
      histStatEl.textContent = `Mean ${meanId.toFixed(0)} EU · <20 EU: ${lowTail}`;
    }
  }

  function drawAll() {
    drawCurve();
    drawHistogram();
  }

  countryBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      currentCountry = btn.dataset.empCountry;
      countryBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      if (currentMode === "custom") currentMode = "variant";
      modeBtns.forEach((b) => {
        const active = b.dataset.empMode === currentMode;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      loadCountryConfig(currentCountry, currentMode);
      running = true;
      if (playBtn) playBtn.textContent = "Pause";
      resetSimulation();
    });
  });

  modeBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      currentMode = btn.dataset.empMode;
      modeBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle("is-active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      loadCountryConfig(currentCountry, currentMode);
      running = true;
      if (playBtn) playBtn.textContent = "Pause";
      resetSimulation();
    });
  });

  if (playBtn) {
    playBtn.addEventListener("click", () => {
      if (dataset && curWeek >= dataset.dates.length) {
        resetSimulation();
        running = true;
        playBtn.textContent = "Pause";
        return;
      }
      running = !running;
      playBtn.textContent = running ? "Pause" : "Resume";
      playBtn.classList.toggle("is-active", running);
    });
  }

  if (speedBtn) {
    speedBtn.addEventListener("click", () => {
      simSpeed = simSpeed === 1 ? 2 : 1;
      speedBtn.textContent = `Speed: ${simSpeed}×`;
      speedBtn.classList.toggle("is-active", simSpeed === 2);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      running = true;
      if (playBtn) playBtn.textContent = "Pause";
      resetSimulation();
    });
  }

  const onSliderChange = () => {
    currentMode = "custom";
    if (decaySlider) paramId = Number(decaySlider.value);
    if (eSlider) paramE = Number(eSlider.value);
    if (escSlider) paramEscStrength = Number(escSlider.value);
    if (dataset && dataset.countries[currentCountry]) {
      activeShocks = paramEscStrength > 0 ? (dataset.countries[currentCountry].variant.shocks || []) : [];
    }
    syncSliders();
    modeBtns.forEach((b) => {
      b.classList.remove("is-active");
      b.setAttribute("aria-pressed", "false");
    });
    running = true;
    if (playBtn) playBtn.textContent = "Pause";
    resetSimulation();
  };

  if (decaySlider) decaySlider.addEventListener("input", onSliderChange);
  if (eSlider) eSlider.addEventListener("input", onSliderChange);
  if (escSlider) escSlider.addEventListener("input", onSliderChange);

  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries.some((e) => e.isIntersecting);
      if (isVisible) lastTs = performance.now();
    },
    { threshold: 0.05 }
  );
  observer.observe(root);

  // Unified Simulation Lab Tabs (Theory vs. Actual Country Data)
  const labTabs = Array.from(document.querySelectorAll("[data-lab-tab]"));
  const labPanels = Array.from(document.querySelectorAll("[data-lab-panel]"));
  if (labTabs.length && labPanels.length) {
    labTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.labTab;
        labTabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        labPanels.forEach((panel) => {
          panel.hidden = panel.dataset.labPanel !== target;
        });
        if (target === "empirical") {
          lastTs = performance.now();
          if (dataset) drawAll();
        }
      });
    });
  }

  function loop(now) {
    const dt = Math.min(0.25, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    if (dataset && isVisible && running) {
      if (curWeek < dataset.dates.length) {
        // 240 weeks / 30 seconds = 8 weeks/sec at 1x speed (16 weeks/sec at 2x)
        frameAcc += dt * 8 * simSpeed;
        const steps = Math.min(4, Math.floor(frameAcc));
        if (steps > 0) {
          frameAcc -= steps;
          for (let k = 0; k < steps; k++) stepOneWeek();
          drawAll();
          if (curWeek % 8 === 0 || curWeek >= dataset.dates.length) {
            updateBanner();
          }
          if (curWeek >= dataset.dates.length && playBtn) {
            running = false;
            playBtn.textContent = "Replay";
            playBtn.classList.remove("is-active");
          }
        }
      }
    }
    requestAnimationFrame(loop);
  }

  fetch("./countries-data.json?v=20261216a")
    .then((r) => r.json())
    .then((data) => {
      dataset = data;
      loadCountryConfig(currentCountry, currentMode);
      resetSimulation();
      requestAnimationFrame(loop);
    })
    .catch(() => {
      if (curveStatEl) curveStatEl.textContent = "Failed to load countries-data.json";
    });
})();
