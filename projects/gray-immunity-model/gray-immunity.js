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

  function id50ToColor(id50) {
    // 0 EU (vulnerable sky/crimson-slate) -> 100 EU (copper-gold) -> 200 EU (emerald shield)
    const t = Math.max(0, Math.min(1, id50 / 200));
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

  /* ==========================================================================
     ANIMATION 1: Single-Person ID50 Shield & Viral Dose Explorer (#context)
     ========================================================================== */
  const shieldRoot = document.querySelector("[data-shield-sim]");
  if (shieldRoot) {
    const stageCanvas = shieldRoot.querySelector("[data-shield-stage]");
    const sparkCanvas = shieldRoot.querySelector("[data-shield-spark]");
    const modeBtns = Array.from(shieldRoot.querySelectorAll("[data-shield-mode]"));
    const mildBtn = shieldRoot.querySelector("[data-send-dose='mild']");
    const highBtn = shieldRoot.querySelector("[data-send-dose='high']");
    const autoBtn = shieldRoot.querySelector("[data-shield-auto]");
    const resetBtn = shieldRoot.querySelector("[data-shield-reset]");
    const decaySlider = shieldRoot.querySelector("[data-shield-decay]");
    const decayValEl = shieldRoot.querySelector("[data-shield-decay-val]");
    const boostSlider = shieldRoot.querySelector("[data-shield-boost]");
    const boostValEl = shieldRoot.querySelector("[data-shield-boost-val]");
    const id50Readout = shieldRoot.querySelector("[data-shield-id50]");
    const statusBanner = shieldRoot.querySelector("[data-shield-status]");

    if (stageCanvas && sparkCanvas) {
      const SW = 520, SH = 236;
      const GW = 460, GH = 156;
      const sCtx = setupHiDPICanvas(stageCanvas, SW, SH);
      const gCtx = setupHiDPICanvas(sparkCanvas, GW, GH);

      let mode = "gray"; // "gray" | "binary"
      let autoStream = true;
      let id50 = 72; // EU (0..200)
      let binaryImmune = false;
      let infectedFlash = 0;
      let shieldFlash = 0;
      let decayPerSec = Number(decaySlider ? decaySlider.value : 7);
      let mildBoost = Number(boostSlider ? boostSlider.value : 18);
      let packets = [];
      let floaters = [];
      let history = [];
      let autoTimer = 0.6;
      let lastTs = performance.now();
      let isVisible = true;
      let tickCounter = 0;

      const hostX = 368;
      const hostY = 118;

      const setBanner = (html) => {
        if (statusBanner) statusBanner.innerHTML = html;
      };

      const spawnPacket = (dose, label) => {
        packets.push({
          x: 34,
          y: hostY + (Math.random() - 0.5) * 26,
          vx: 155,
          dose,
          label,
          high: dose >= 100
        });
      };

      const addFloater = (text, color) => {
        floaters.push({ x: hostX, y: hostY - 46, text, color, life: 1.35 });
      };

      const resetShield = () => {
        id50 = mode === "binary" ? 0 : 72;
        binaryImmune = false;
        infectedFlash = 0;
        shieldFlash = 0;
        packets = [];
        floaters = [];
        history = [];
        autoTimer = 0.4;
        setBanner(
          mode === "gray"
            ? "<strong>Gray Spectrum Mode:</strong> Send mild or high viral doses (or leave Auto Stream on) to watch immunity boost on sub-clinical hits and slowly fade between encounters."
            : "<strong>Binary SIR Mode:</strong> Immunity starts at 0%. One infection flips the switch permanently to 100% locked—with zero decay and zero sub-clinical boosting."
        );
      };

      modeBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          mode = btn.dataset.shieldMode;
          modeBtns.forEach((b) => {
            const active = b === btn;
            b.classList.toggle("is-active", active);
            b.setAttribute("aria-pressed", String(active));
          });
          resetShield();
          emit(`gi-shield-mode-${mode}`);
        });
      });

      if (mildBtn) {
        mildBtn.addEventListener("click", () => {
          spawnPacket(48, "48 EU");
          emit("gi-shield-mild");
        });
      }
      if (highBtn) {
        highBtn.addEventListener("click", () => {
          spawnPacket(128, "128 EU");
          emit("gi-shield-high");
        });
      }
      if (autoBtn) {
        autoBtn.addEventListener("click", () => {
          autoStream = !autoStream;
          autoBtn.classList.toggle("is-active", autoStream);
          autoBtn.setAttribute("aria-pressed", String(autoStream));
          autoBtn.textContent = autoStream ? "Auto Encounters: ON" : "Auto Encounters: OFF";
        });
      }
      if (resetBtn) {
        resetBtn.addEventListener("click", () => {
          resetShield();
          emit("gi-shield-reset");
        });
      }
      if (decaySlider) {
        decaySlider.addEventListener("input", () => {
          decayPerSec = Number(decaySlider.value);
          if (decayValEl) decayValEl.textContent = `${decayPerSec} EU/s`;
        });
      }
      if (boostSlider) {
        boostSlider.addEventListener("input", () => {
          mildBoost = Number(boostSlider.value);
          if (boostValEl) boostValEl.textContent = `+${mildBoost} EU`;
        });
      }

      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((e) => e.isIntersecting);
          if (isVisible) lastTs = performance.now();
        },
        { threshold: 0.05 }
      );
      observer.observe(shieldRoot);

      function stepShield(dt) {
        if (infectedFlash > 0) infectedFlash = Math.max(0, infectedFlash - dt * 1.4);
        if (shieldFlash > 0) shieldFlash = Math.max(0, shieldFlash - dt * 1.8);

        if (mode === "gray") {
          id50 = Math.max(0, id50 - decayPerSec * dt);
        } else {
          id50 = binaryImmune ? 200 : 0;
        }

        if (autoStream) {
          autoTimer -= dt;
          if (autoTimer <= 0) {
            const isHigh = Math.random() < 0.36;
            const dose = isHigh ? 120 + Math.round(Math.random() * 20) : 42 + Math.round(Math.random() * 18);
            spawnPacket(dose, `${dose} EU`);
            autoTimer = 1.65 + Math.random() * 0.9;
          }
        }

        const remaining = [];
        for (const p of packets) {
          p.x += p.vx * dt;
          if (p.x >= hostX - 30) {
            if (mode === "binary") {
              if (!binaryImmune) {
                binaryImmune = true;
                id50 = 200;
                infectedFlash = 1.0;
                addFloater("Infected → Locked 100%", "#f87171");
                setBanner(
                  `<strong>Binary Switch Flipped:</strong> Incoming ${p.dose} EU infected the host once, snapping immunity permanently to <strong>100% (200 EU)</strong>.`
                );
              } else {
                shieldFlash = 1.0;
                addFloater("Blocked (Locked 100%)", "#34d399");
                setBanner(
                  `<strong>Permanent Binary Wall:</strong> Incoming ${p.dose} EU bounced off—under SIR equations, recovered individuals never lose immunity.`
                );
              }
            } else {
              if (p.dose > id50) {
                infectedFlash = 1.0;
                const nextId = Math.min(200, id50 + 82);
                addFloater(`Breakthrough! (${Math.round(id50)} → ${Math.round(nextId)} EU)`, "#f87171");
                setBanner(
                  `<strong>Breakthrough Infection:</strong> Viral dose (<strong>${p.dose} EU</strong>) exceeded current immunity (<strong>${Math.round(id50)} EU</strong>), boosting recovery protection to <strong>${Math.round(nextId)} EU</strong> before waning resumes.`
                );
                id50 = nextId;
              } else {
                shieldFlash = 1.0;
                const nextId = Math.min(200, id50 + mildBoost);
                addFloater(`Blocked +${Math.round(nextId - id50)} EU Boost`, "#e5a855");
                setBanner(
                  `<strong>Sub-Clinical Boost:</strong> Immunity (<strong>${Math.round(id50)} EU</strong>) blocked the ${p.dose} EU dose and nudged protection upward to <strong>${Math.round(nextId)} EU</strong>.`
                );
                id50 = nextId;
              }
            }
          } else {
            remaining.push(p);
          }
        }
        packets = remaining;

        floaters = floaters
          .map((f) => ({ ...f, y: f.y - 24 * dt, life: f.life - dt }))
          .filter((f) => f.life > 0);

        tickCounter += dt;
        if (tickCounter >= 0.08) {
          tickCounter = 0;
          history.push(id50);
          if (history.length > 140) history.shift();
        }
      }

      function drawShieldStage() {
        sCtx.clearRect(0, 0, SW, SH);

        // Subtle lane guide
        sCtx.strokeStyle = "rgba(255,255,255,0.06)";
        sCtx.lineWidth = 1;
        sCtx.setLineDash([4, 5]);
        sCtx.beginPath();
        sCtx.moveTo(22, hostY);
        sCtx.lineTo(hostX - 42, hostY);
        sCtx.stroke();
        sCtx.setLineDash([]);

        // Labels on lane
        sCtx.fillStyle = "#9b9ba5";
        sCtx.font = "600 11px 'JetBrains Mono', monospace";
        sCtx.fillText("INCOMING VIRAL DOSE", 22, 26);
        sCtx.fillText("HOST SHIELD", hostX - 36, 26);
        sCtx.fillText("ID50", 464, 26);

        // Incoming packets
        for (const p of packets) {
          sCtx.save();
          sCtx.fillStyle = p.high ? "rgba(248,113,113,0.22)" : "rgba(208,143,57,0.22)";
          sCtx.beginPath();
          sCtx.arc(p.x, p.y, p.high ? 14 : 11, 0, Math.PI * 2);
          sCtx.fill();

          sCtx.fillStyle = p.high ? "#f87171" : "#e5a855";
          sCtx.beginPath();
          sCtx.arc(p.x, p.y, p.high ? 7 : 5.5, 0, Math.PI * 2);
          sCtx.fill();

          sCtx.fillStyle = "#ededef";
          sCtx.font = "600 10.5px 'JetBrains Mono', monospace";
          sCtx.textAlign = "center";
          sCtx.fillText(p.label, p.x, p.y - 16);
          sCtx.restore();
        }

        // Host immunity aura & ring
        const ratio = id50 / 200;
        const ringColor = infectedFlash > 0.15 ? "#f87171" : id50ToColor(id50);
        const auraRadius = 40 + ratio * 16 + shieldFlash * 8;

        const grad = sCtx.createRadialGradient(hostX, hostY, 12, hostX, hostY, auraRadius);
        grad.addColorStop(0, infectedFlash > 0.15 ? "rgba(248,113,113,0.38)" : "rgba(208,143,57,0.22)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        sCtx.fillStyle = grad;
        sCtx.beginPath();
        sCtx.arc(hostX, hostY, auraRadius, 0, Math.PI * 2);
        sCtx.fill();

        // Outer shield arc proportional to ID50
        sCtx.strokeStyle = "#26262c";
        sCtx.lineWidth = 6;
        sCtx.beginPath();
        sCtx.arc(hostX, hostY, 34, 0, Math.PI * 2);
        sCtx.stroke();

        if (ratio > 0.01) {
          sCtx.strokeStyle = ringColor;
          sCtx.lineWidth = 6 + shieldFlash * 2.5;
          sCtx.lineCap = "round";
          sCtx.beginPath();
          sCtx.arc(hostX, hostY, 34, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
          sCtx.stroke();
        }

        // Host core
        sCtx.fillStyle = infectedFlash > 0.15 ? "#ef4444" : "#18181f";
        sCtx.strokeStyle = ringColor;
        sCtx.lineWidth = 2;
        sCtx.beginPath();
        sCtx.arc(hostX, hostY, 22, 0, Math.PI * 2);
        sCtx.fill();
        sCtx.stroke();

        sCtx.fillStyle = "#ededef";
        sCtx.font = "700 13px 'JetBrains Mono', monospace";
        sCtx.textAlign = "center";
        sCtx.textBaseline = "middle";
        sCtx.fillText(`${Math.round(id50)}`, hostX, hostY - 3);
        sCtx.fillStyle = "#9b9ba5";
        sCtx.font = "600 9.5px 'JetBrains Mono', monospace";
        sCtx.fillText("EU", hostX, hostY + 11);
        sCtx.textBaseline = "alphabetic";

        // Vertical ID50 Meter on far right
        const mx = 468, my = 40, mw = 20, mh = 156;
        sCtx.fillStyle = "#141418";
        sCtx.strokeStyle = "#26262c";
        sCtx.lineWidth = 1;
        sCtx.fillRect(mx, my, mw, mh);
        sCtx.strokeRect(mx, my, mw, mh);

        const fillH = ratio * mh;
        sCtx.fillStyle = ringColor;
        sCtx.fillRect(mx + 2, my + mh - fillH, mw - 4, fillH);

        // Threshold tick markers at 48 EU (Mild) and 128 EU (High)
        const drawTick = (val, text, col) => {
          const ty = my + mh - (val / 200) * mh;
          sCtx.strokeStyle = col;
          sCtx.lineWidth = 1.5;
          sCtx.beginPath();
          sCtx.moveTo(mx - 6, ty);
          sCtx.lineTo(mx + mw + 4, ty);
          sCtx.stroke();
          sCtx.fillStyle = col;
          sCtx.font = "600 9.5px 'JetBrains Mono', monospace";
          sCtx.textAlign = "right";
          sCtx.fillText(text, mx - 9, ty + 3);
        };
        drawTick(128, "High", "#f87171");
        drawTick(48, "Mild", "#e5a855");

        // Floating event badges
        for (const f of floaters) {
          sCtx.save();
          sCtx.globalAlpha = Math.min(1, f.life);
          sCtx.fillStyle = f.color;
          sCtx.font = "700 11px 'JetBrains Mono', monospace";
          sCtx.textAlign = "center";
          sCtx.fillText(f.text, f.x, f.y);
          sCtx.restore();
        }

        if (id50Readout) {
          id50Readout.textContent =
            mode === "binary"
              ? binaryImmune
                ? "100% Locked (200 EU)"
                : "0% Susceptible (0 EU)"
              : `${Math.round(id50)} / 200 EU`;
        }
      }

      function drawSparkline() {
        gCtx.clearRect(0, 0, GW, GH);
        const padL = 36, padR = 12, padT = 16, padB = 24;
        const pw = GW - padL - padR;
        const ph = GH - padT - padB;

        // Horizontal guides
        gCtx.strokeStyle = "#202027";
        gCtx.lineWidth = 1;
        [0, 100, 200].forEach((val) => {
          const y = padT + ph - (val / 200) * ph;
          gCtx.beginPath();
          gCtx.moveTo(padL, y);
          gCtx.lineTo(padL + pw, y);
          gCtx.stroke();
          gCtx.fillStyle = "#9b9ba5";
          gCtx.font = "500 10px 'JetBrains Mono', monospace";
          gCtx.textAlign = "right";
          gCtx.fillText(String(val), padL - 6, y + 3);
        });

        // High-dose dashed reference at 128 EU
        const yHigh = padT + ph - (128 / 200) * ph;
        gCtx.strokeStyle = "rgba(248,113,113,0.45)";
        gCtx.setLineDash([4, 4]);
        gCtx.beginPath();
        gCtx.moveTo(padL, yHigh);
        gCtx.lineTo(padL + pw, yHigh);
        gCtx.stroke();
        gCtx.setLineDash([]);
        gCtx.fillStyle = "#f87171";
        gCtx.font = "600 9.5px 'JetBrains Mono', monospace";
        gCtx.textAlign = "left";
        gCtx.fillText("High dose threshold (128 EU)", padL + 6, yHigh - 5);

        if (history.length > 1) {
          gCtx.strokeStyle = mode === "binary" ? "#64748b" : "#d08f39";
          gCtx.lineWidth = 2.5;
          gCtx.beginPath();
          history.forEach((v, idx) => {
            const x = padL + (idx / 139) * pw;
            const y = padT + ph - (v / 200) * ph;
            if (idx === 0) gCtx.moveTo(x, y);
            else gCtx.lineTo(x, y);
          });
          gCtx.stroke();
        }

        gCtx.fillStyle = "#9b9ba5";
        gCtx.font = "500 10px 'JetBrains Mono', monospace";
        gCtx.textAlign = "center";
        gCtx.fillText("Time → (live trajectory)", padL + pw / 2, GH - 6);
      }

      function loopShield(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        if (isVisible) {
          stepShield(dt);
          drawShieldStage();
          drawSparkline();
        }
        requestAnimationFrame(loopShield);
      }

      resetShield();
      requestAnimationFrame(loopShield);
    }
  }

  /* ==========================================================================
     ANIMATION 2: Binary SIR vs. Gray Immunity Population Arena (#counterfactuals)
     ========================================================================== */
  const popRoot = document.querySelector("[data-pop-sim]");
  if (popRoot) {
    const sirCanvas = popRoot.querySelector("[data-pop-sir]");
    const grayCanvas = popRoot.querySelector("[data-pop-gray]");
    const waveCanvas = popRoot.querySelector("[data-pop-waves]");
    const histCanvas = popRoot.querySelector("[data-pop-hist]");

    const presetBtns = Array.from(popRoot.querySelectorAll("[data-pop-preset]"));
    const playBtn = popRoot.querySelector("[data-pop-play]");
    const resetBtn = popRoot.querySelector("[data-pop-reset]");
    const speedBtn = popRoot.querySelector("[data-pop-speed]");

    const txSlider = popRoot.querySelector("[data-pop-tx]");
    const decaySlider = popRoot.querySelector("[data-pop-decay]");
    const boostSlider = popRoot.querySelector("[data-pop-boost]");
    const txValEl = popRoot.querySelector("[data-pop-tx-val]");
    const decayValEl = popRoot.querySelector("[data-pop-decay-val]");
    const boostValEl = popRoot.querySelector("[data-pop-boost-val]");

    const sirStatEl = popRoot.querySelector("[data-sir-stat]");
    const grayStatEl = popRoot.querySelector("[data-gray-stat]");
    const waveStatEl = popRoot.querySelector("[data-wave-stat]");
    const histStatEl = popRoot.querySelector("[data-hist-stat]");
    const statusBanner = popRoot.querySelector("[data-pop-status]");

    if (sirCanvas && grayCanvas && waveCanvas && histCanvas) {
      const AW = 420, AH = 250;
      const WW = 560, WH = 210;
      const HW = 400, HH = 210;

      const sirCtx = setupHiDPICanvas(sirCanvas, AW, AH);
      const grayCtx = setupHiDPICanvas(grayCanvas, AW, AH);
      const waveCtx = setupHiDPICanvas(waveCanvas, WW, WH);
      const histCtx = setupHiDPICanvas(histCanvas, HW, HH);

      const PRESETS = {
        waves: {
          label: "Recurring Self-Sustained Waves",
          tx: 0.64,
          decay: 0.72,
          boost: 2.0,
          initMean: 88,
          note: "<strong>Recurring Waves Regime:</strong> Exposure boosts push Mean ID50 upward right after each surge, then gradual decay pulls agents back below threshold—reigniting Wave 2, Wave 3, and beyond without lockdowns."
        },
        endemic: {
          label: "Endemic Persistence",
          tx: 0.72,
          decay: 1.55,
          boost: 3.5,
          initMean: 88,
          note: "<strong>Endemic Persistence Regime:</strong> Faster immunity waning balances transmission into a continuous endemic plateau—while Binary SIR still hits a dead-end wall after one wave."
        },
        single: {
          label: "Single Peak → Extinction",
          tx: 0.62,
          decay: 0.08,
          boost: 4.0,
          initMean: 75,
          note: "<strong>Single-Peak Extinction Regime:</strong> Very slow immunity decay lets one major wave sweep the population and burn out before enough hosts become vulnerable again."
        },
        rapid: {
          label: "Rapid Extinction",
          tx: 0.22,
          decay: 0.20,
          boost: 6.0,
          initMean: 105,
          note: "<strong>Rapid Extinction Regime:</strong> High baseline cross-immunity paired with modest transmission chokes off chains of infection immediately."
        }
      };

      const N = 300;
      const R = 18;
      const D = 20;
      const REC_BOOST = 95;

      let currentPreset = "waves";
      let txRate = PRESETS.waves.tx;
      let decay = PRESETS.waves.decay;
      let crossBoost = PRESETS.waves.boost;
      let initMean = PRESETS.waves.initMean;

      let running = true;
      let simSpeed = 1;
      let stepCount = 0;
      let isVisible = true;
      let frameAcc = 0;
      let lastTs = performance.now();

      let sirAgents = [];
      let grayAgents = [];
      let sirHist = [];
      let grayHist = [];
      let meanIdHist = [];

      function randn() {
        const u = Math.max(1e-6, Math.random());
        const v = Math.random();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
      }

      function syncSlidersFromState() {
        if (txSlider) txSlider.value = String(txRate);
        if (decaySlider) decaySlider.value = String(decay);
        if (boostSlider) boostSlider.value = String(crossBoost);
        if (txValEl) txValEl.textContent = `${Math.round(txRate * 100)}%`;
        if (decayValEl) decayValEl.textContent = `${decay.toFixed(2)} EU/step`;
        if (boostValEl) boostValEl.textContent = `+${crossBoost.toFixed(1)} EU`;
      }

      function resetSim() {
        sirAgents = [];
        grayAgents = [];
        sirHist = [];
        grayHist = [];
        meanIdHist = [];
        stepCount = 0;

        for (let i = 0; i < N; i++) {
          const x = Math.random() * AW;
          const y = Math.random() * AH;
          const ang = Math.random() * Math.PI * 2;
          const spd = 1.6 + Math.random() * 1.4;
          const vx = Math.cos(ang) * spd;
          const vy = Math.sin(ang) * spd;
          const isSeed = i < 8;
          const id50 = isSeed ? 15 : Math.max(0, Math.min(200, initMean + randn() * 24));

          sirAgents.push({
            x, y, vx, vy,
            state: isSeed ? 1 : 0, // 0=S, 1=I, 2=R
            inf: isSeed ? D : 0
          });
          grayAgents.push({
            x, y, vx, vy,
            id50,
            inf: isSeed ? D : 0,
            cool: 0
          });
        }
        recordSnapshot();
        drawAll();
      }

      function recordSnapshot() {
        const sirI = sirAgents.filter((a) => a.state === 1).length;
        const grayI = grayAgents.filter((a) => a.inf > 0).length;
        const meanId = grayAgents.reduce((s, a) => s + a.id50, 0) / N;

        sirHist.push(sirI);
        grayHist.push(grayI);
        meanIdHist.push(meanId);
        if (sirHist.length > 260) {
          sirHist.shift();
          grayHist.shift();
          meanIdHist.shift();
        }
      }

      function stepPopulation() {
        stepCount++;

        // Move & update SIR
        for (const a of sirAgents) {
          a.x += a.vx;
          a.y += a.vy;
          if (a.x < 4 || a.x > AW - 4) { a.vx *= -1; a.x = Math.max(4, Math.min(AW - 4, a.x)); }
          if (a.y < 4 || a.y > AH - 4) { a.vy *= -1; a.y = Math.max(4, Math.min(AH - 4, a.y)); }
          if (a.state === 1) {
            a.inf--;
            if (a.inf <= 0) a.state = 2; // Permanent R
          }
        }
        const sirInfected = sirAgents.filter((a) => a.state === 1);
        for (const inf of sirInfected) {
          for (const target of sirAgents) {
            if (target.state !== 0) continue;
            const dx = inf.x - target.x;
            const dy = inf.y - target.y;
            if (dx * dx + dy * dy <= R * R && Math.random() < txRate * 0.85) {
              target.state = 1;
              target.inf = D;
            }
          }
        }

        // Move & update Gray Immunity
        for (const a of grayAgents) {
          a.x += a.vx;
          a.y += a.vy;
          if (a.x < 4 || a.x > AW - 4) { a.vx *= -1; a.x = Math.max(4, Math.min(AW - 4, a.x)); }
          if (a.y < 4 || a.y > AH - 4) { a.vy *= -1; a.y = Math.max(4, Math.min(AH - 4, a.y)); }
          if (a.inf > 0) {
            a.inf--;
            if (a.inf === 0) {
              a.id50 = Math.min(200, a.id50 + REC_BOOST);
              a.cool = 5;
            }
          } else {
            if (a.cool > 0) a.cool--;
            a.id50 = Math.max(0, a.id50 - decay);
          }
        }

        const dose50 = 35 + txRate * 95;
        const grayInfected = grayAgents.filter((a) => a.inf > 0);
        for (const inf of grayInfected) {
          for (const target of grayAgents) {
            if (target.inf > 0 || target.cool > 0) continue;
            const dx = inf.x - target.x;
            const dy = inf.y - target.y;
            if (dx * dx + dy * dy <= R * R && Math.random() < txRate) {
              const pInf = 1 / (1 + Math.exp((target.id50 - dose50) / 14));
              if (Math.random() < pInf) {
                target.inf = D;
              } else {
                target.id50 = Math.min(200, target.id50 + crossBoost);
              }
            }
          }
        }

        if (stepCount % 2 === 0) {
          recordSnapshot();
        }
      }

      function drawArenaSIR() {
        sirCtx.clearRect(0, 0, AW, AH);
        let sCnt = 0, iCnt = 0, rCnt = 0;
        for (const a of sirAgents) {
          if (a.state === 0) { sCnt++; sirCtx.fillStyle = "#60a5fa"; }
          else if (a.state === 1) { iCnt++; sirCtx.fillStyle = "#f87171"; }
          else { rCnt++; sirCtx.fillStyle = "#34d399"; }

          sirCtx.beginPath();
          sirCtx.arc(a.x, a.y, a.state === 1 ? 4.3 : 3.2, 0, Math.PI * 2);
          sirCtx.fill();

          if (a.state === 1) {
            sirCtx.strokeStyle = "rgba(248,113,113,0.28)";
            sirCtx.lineWidth = 1;
            sirCtx.beginPath();
            sirCtx.arc(a.x, a.y, 11, 0, Math.PI * 2);
            sirCtx.stroke();
          }
        }
        if (sirStatEl) {
          sirStatEl.textContent = `S:${sCnt} · I:${iCnt} · R:${rCnt}`;
        }
      }

      function drawArenaGray() {
        grayCtx.clearRect(0, 0, AW, AH);
        let iCnt = 0;
        let sumId = 0;
        for (const a of grayAgents) {
          sumId += a.id50;
          if (a.inf > 0) {
            iCnt++;
            grayCtx.fillStyle = "#f87171";
            grayCtx.beginPath();
            grayCtx.arc(a.x, a.y, 4.3, 0, Math.PI * 2);
            grayCtx.fill();

            grayCtx.strokeStyle = "rgba(248,113,113,0.3)";
            grayCtx.lineWidth = 1;
            grayCtx.beginPath();
            grayCtx.arc(a.x, a.y, 11, 0, Math.PI * 2);
            grayCtx.stroke();
          } else {
            grayCtx.fillStyle = id50ToColor(a.id50);
            grayCtx.beginPath();
            grayCtx.arc(a.x, a.y, 3.3, 0, Math.PI * 2);
            grayCtx.fill();
          }
        }
        const meanId = sumId / N;
        if (grayStatEl) {
          grayStatEl.textContent = `I:${iCnt} · Mean ID50: ${meanId.toFixed(1)} EU`;
        }
      }

      function drawWavesChart() {
        waveCtx.clearRect(0, 0, WW, WH);
        const padL = 40, padR = 42, padT = 18, padB = 26;
        const pw = WW - padL - padR;
        const ph = WH - padT - padB;

        const maxI = Math.max(120, ...sirHist, ...grayHist);

        // Gridlines
        waveCtx.strokeStyle = "#202027";
        waveCtx.lineWidth = 1;
        [0, 0.5, 1].forEach((f) => {
          const y = padT + ph * (1 - f);
          waveCtx.beginPath();
          waveCtx.moveTo(padL, y);
          waveCtx.lineTo(padL + pw, y);
          waveCtx.stroke();

          waveCtx.fillStyle = "#9b9ba5";
          waveCtx.font = "500 10px 'JetBrains Mono', monospace";
          waveCtx.textAlign = "right";
          waveCtx.fillText(String(Math.round(maxI * f)), padL - 6, y + 3);

          waveCtx.fillStyle = "#e5a855";
          waveCtx.textAlign = "left";
          waveCtx.fillText(`${Math.round(200 * f)}`, padL + pw + 6, y + 3);
        });

        // Axis labels
        waveCtx.fillStyle = "#9b9ba5";
        waveCtx.font = "600 9.5px 'JetBrains Mono', monospace";
        waveCtx.textAlign = "left";
        waveCtx.fillText("Infected I(t)", padL, 11);
        waveCtx.fillStyle = "#e5a855";
        waveCtx.textAlign = "right";
        waveCtx.fillText("Mean ID50 (EU)", padL + pw, 11);

        const len = Math.max(2, sirHist.length);
        const plotLine = (arr, maxVal, color, width, dash) => {
          if (arr.length < 2) return;
          waveCtx.save();
          waveCtx.strokeStyle = color;
          waveCtx.lineWidth = width;
          if (dash) waveCtx.setLineDash(dash);
          waveCtx.beginPath();
          arr.forEach((v, i) => {
            const x = padL + (i / (len - 1)) * pw;
            const y = padT + ph - (Math.min(maxVal, v) / maxVal) * ph;
            if (i === 0) waveCtx.moveTo(x, y);
            else waveCtx.lineTo(x, y);
          });
          waveCtx.stroke();
          waveCtx.restore();
        };

        plotLine(sirHist, maxI, "#64748b", 1.8, [5, 4]);
        plotLine(meanIdHist, 200, "#d08f39", 2.0, [4, 3]);
        plotLine(grayHist, maxI, "#34d399", 2.5, null);

        waveCtx.fillStyle = "#9b9ba5";
        waveCtx.font = "500 10px 'JetBrains Mono', monospace";
        waveCtx.textAlign = "center";
        waveCtx.fillText(`Step t = ${stepCount} · Solid Green: Gray I(t) · Dashed Slate: Binary SIR · Amber: Mean ID50`, WW / 2, WH - 6);

        if (waveStatEl) {
          const curGray = grayHist[grayHist.length - 1] || 0;
          const curSir = sirHist[sirHist.length - 1] || 0;
          waveStatEl.textContent = `Gray I=${curGray} vs SIR I=${curSir}`;
        }
      }

      function drawHistogram() {
        histCtx.clearRect(0, 0, HW, HH);
        const padL = 34, padR = 14, padT = 18, padB = 28;
        const pw = HW - padL - padR;
        const ph = HH - padT - padB;

        const bins = 20;
        const counts = new Array(bins).fill(0);
        for (const a of grayAgents) {
          const idx = Math.min(bins - 1, Math.floor((a.id50 / 200) * bins));
          counts[idx]++;
        }
        const maxCount = Math.max(60, ...counts);

        // Baseline & horizontal grid
        histCtx.strokeStyle = "#26262c";
        histCtx.lineWidth = 1;
        [0, 0.5, 1].forEach((f) => {
          const y = padT + ph * (1 - f);
          histCtx.beginPath();
          histCtx.moveTo(padL, y);
          histCtx.lineTo(padL + pw, y);
          histCtx.stroke();
          histCtx.fillStyle = "#9b9ba5";
          histCtx.font = "500 10px 'JetBrains Mono', monospace";
          histCtx.textAlign = "right";
          histCtx.fillText(String(Math.round(maxCount * f)), padL - 6, y + 3);
        });

        const barGap = 2;
        const barW = pw / bins - barGap;
        for (let b = 0; b < bins; b++) {
          const val = counts[b];
          const bh = (val / maxCount) * ph;
          const x = padL + b * (barW + barGap);
          const y = padT + ph - bh;
          const midId50 = ((b + 0.5) / bins) * 200;
          histCtx.fillStyle = id50ToColor(midId50);
          histCtx.fillRect(x, y, Math.max(2, barW), bh);
        }

        // X-axis ticks
        histCtx.fillStyle = "#9b9ba5";
        histCtx.font = "500 10px 'JetBrains Mono', monospace";
        histCtx.textAlign = "center";
        [0, 50, 100, 150, 200].forEach((eu) => {
          const x = padL + (eu / 200) * pw;
          histCtx.fillText(String(eu), x, padT + ph + 13);
        });
        histCtx.fillText("ID50 Spectrum (0 → 200 EU)", padL + pw / 2, HH - 4);

        if (histStatEl) {
          const zeroBin = counts[0];
          histStatEl.textContent = `0–10 EU pool: ${zeroBin} agents`;
        }
      }

      function drawAll() {
        drawArenaSIR();
        drawArenaGray();
        drawWavesChart();
        drawHistogram();
      }

      presetBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          currentPreset = btn.dataset.popPreset;
          const cfg = PRESETS[currentPreset];
          if (!cfg) return;
          txRate = cfg.tx;
          decay = cfg.decay;
          crossBoost = cfg.boost;
          initMean = cfg.initMean;
          syncSlidersFromState();

          presetBtns.forEach((b) => {
            const active = b === btn;
            b.classList.toggle("is-active", active);
            b.setAttribute("aria-pressed", String(active));
          });
          if (statusBanner) statusBanner.innerHTML = cfg.note;
          running = true;
          if (playBtn) playBtn.textContent = "Pause";
          resetSim();
          emit(`gi-pop-preset-${currentPreset}`);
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
          resetSim();
          emit("gi-pop-reset");
        });
      }
      if (speedBtn) {
        speedBtn.addEventListener("click", () => {
          simSpeed = simSpeed === 1 ? 2 : 1;
          speedBtn.textContent = `Speed: ${simSpeed}×`;
          speedBtn.classList.toggle("is-active", simSpeed === 2);
        });
      }

      const onCustomSlider = () => {
        if (txSlider) txRate = Number(txSlider.value);
        if (decaySlider) decay = Number(decaySlider.value);
        if (boostSlider) crossBoost = Number(boostSlider.value);
        syncSlidersFromState();
        presetBtns.forEach((b) => {
          b.classList.remove("is-active");
          b.setAttribute("aria-pressed", "false");
        });
        if (statusBanner) {
          statusBanner.innerHTML =
            `<strong>Custom Regime Parameters:</strong> Transmission <strong>${Math.round(txRate * 100)}%</strong>, Waning Decay <strong>${decay.toFixed(2)} EU/step</strong>, Cross-Immunity Boost <strong>+${crossBoost.toFixed(1)} EU</strong>. Watch how the balance shifts waves vs. extinction.`;
        }
      };
      if (txSlider) txSlider.addEventListener("input", onCustomSlider);
      if (decaySlider) decaySlider.addEventListener("input", onCustomSlider);
      if (boostSlider) boostSlider.addEventListener("input", onCustomSlider);

      const observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries.some((e) => e.isIntersecting);
          if (isVisible) lastTs = performance.now();
        },
        { threshold: 0.05 }
      );
      observer.observe(popRoot);

      function loopPop(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        if (isVisible && running) {
          frameAcc += dt * 30 * simSpeed;
          const steps = Math.min(4, Math.floor(frameAcc));
          if (steps > 0) {
            frameAcc -= steps;
            for (let k = 0; k < steps; k++) stepPopulation();
            drawAll();
          }
        }
        requestAnimationFrame(loopPop);
      }

      syncSlidersFromState();
      resetSim();
      requestAnimationFrame(loopPop);
    }
  }
})();
