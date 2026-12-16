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
     ANIMATION 1: Side-by-Side Single-Person Binary vs. Gray Shield (#context)
     ========================================================================== */
  const shieldRoot = document.querySelector("[data-shield-sim]");
  if (shieldRoot) {
    const binStageCanvas = shieldRoot.querySelector("[data-shield-stage-binary]");
    const binSparkCanvas = shieldRoot.querySelector("[data-shield-spark-binary]");
    const grayStageCanvas = shieldRoot.querySelector("[data-shield-stage-gray]");
    const graySparkCanvas = shieldRoot.querySelector("[data-shield-spark-gray]");

    const binReadout = shieldRoot.querySelector("[data-shield-readout-binary]");
    const grayReadout = shieldRoot.querySelector("[data-shield-readout-gray]");
    const mildBtn = shieldRoot.querySelector("[data-send-dose='mild']");
    const highBtn = shieldRoot.querySelector("[data-send-dose='high']");
    const autoBtn = shieldRoot.querySelector("[data-shield-auto]");
    const resetBtn = shieldRoot.querySelector("[data-shield-reset]");
    const decaySlider = shieldRoot.querySelector("[data-shield-decay]");
    const decayValEl = shieldRoot.querySelector("[data-shield-decay-val]");
    const boostSlider = shieldRoot.querySelector("[data-shield-boost]");
    const boostValEl = shieldRoot.querySelector("[data-shield-boost-val]");
    const statusBanner = shieldRoot.querySelector("[data-shield-status]");

    if (binStageCanvas && binSparkCanvas && grayStageCanvas && graySparkCanvas) {
      const SW = 480, SH = 210;
      const GW = 480, GH = 145;
      const binSCtx = setupHiDPICanvas(binStageCanvas, SW, SH);
      const binGCtx = setupHiDPICanvas(binSparkCanvas, GW, GH);
      const graySCtx = setupHiDPICanvas(grayStageCanvas, SW, SH);
      const grayGCtx = setupHiDPICanvas(graySparkCanvas, GW, GH);

      let autoStream = true;
      let decayPerSec = Number(decaySlider ? decaySlider.value : 5);
      let mildBoost = Number(boostSlider ? boostSlider.value : 18);
      let autoTimer = 0.7;
      let lastTs = performance.now();
      let isVisible = true;
      let tickCounter = 0;

      const hostX = 334;
      const hostY = 105;

      const makeHost = (initId, isBinary) => ({
        isBinary,
        id50: initId,
        binaryImmune: false,
        infectedFlash: 0,
        shieldFlash: 0,
        packets: [],
        floaters: [],
        history: []
      });

      let binHost = makeHost(0, true);
      let grayHost = makeHost(72, false);
      let lastEncounter = null;

      const setBanner = (html) => {
        if (statusBanner) statusBanner.innerHTML = html;
      };

      const buildShieldNarrative = (enc) => {
        if (!enc) {
          return [
            `<span class="gi-status-line"><strong>Model Choices:</strong> Waning set to <strong>${decayPerSec} EU/s</strong> and sub-clinical boost at <strong>+${mildBoost} EU</strong>; both hosts receive identical viral packets.</span>`,
            `<span class="gi-status-line"><strong>Binary SIR (Left):</strong> First infection locks immunity permanently at <code>100%</code>, flatlining the trajectory forever.</span>`,
            `<span class="gi-status-line"><strong>Gray Immunity (Right):</strong> Mild hits reinforce protection while quiet intervals slowly erode <code>ID50</code>, producing the sawtooth curve above.</span>`
          ].join("");
        }
        const doseLabel = enc.dose >= 100 ? `high <strong>${enc.dose} EU</strong>` : `mild <strong>${enc.dose} EU</strong>`;
        const choiceLine = `<span class="gi-status-line"><strong>Encounter Analysis:</strong> Incoming ${doseLabel} encounter under <strong>${decayPerSec} EU/s</strong> waning and <strong>+${mildBoost} EU</strong> sub-clinical boost.</span>`;
        const binLine = enc.binInfected
          ? `<span class="gi-status-line"><strong>Binary SIR (Left):</strong> Contracted its sole allowed infection and snapped permanently to a flat <code>100%</code> ceiling.</span>`
          : `<span class="gi-status-line"><strong>Binary SIR (Left):</strong> Stayed locked at its permanent <code>100%</code> wall, ignoring dose size and elapsed time.</span>`;
        const grayLine = enc.grayBreakthrough
          ? `<span class="gi-status-line"><strong>Gray Immunity (Right):</strong> <code>ID50</code> (<strong>${enc.grayPrev} EU</strong>) fell below the dose, triggering a breakthrough infection that resets protection to <strong>${enc.grayNext} EU</strong> before waning resumes.</span>`
          : `<span class="gi-status-line"><strong>Gray Immunity (Right):</strong> <code>ID50</code> (<strong>${enc.grayPrev} EU</strong>) neutralized the dose with a sub-clinical boost to <strong>${enc.grayNext} EU</strong>, sustaining protection until quiet intervals erode it.</span>`;
        return `${choiceLine}${binLine}${grayLine}`;
      };

      const spawnPacket = (dose, label) => {
        const yOffset = (Math.random() - 0.5) * 20;
        const pkt = {
          x: 32,
          y: hostY + yOffset,
          vx: 108,
          dose,
          label,
          high: dose >= 100
        };
        binHost.packets.push({ ...pkt });
        grayHost.packets.push({ ...pkt });
      };

      const addFloater = (host, text, color) => {
        host.floaters.push({ x: hostX, y: hostY - 42, text, color, life: 1.5 });
      };

      const resetBoth = () => {
        binHost = makeHost(0, true);
        grayHost = makeHost(72, false);
        lastEncounter = null;
        autoTimer = 0.5;
        setBanner(buildShieldNarrative(null));
      };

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
          resetBoth();
          emit("gi-shield-reset");
        });
      }
      if (decaySlider) {
        decaySlider.addEventListener("input", () => {
          decayPerSec = Number(decaySlider.value);
          if (decayValEl) decayValEl.textContent = `${decayPerSec} EU/s`;
          setBanner(buildShieldNarrative(lastEncounter));
        });
      }
      if (boostSlider) {
        boostSlider.addEventListener("input", () => {
          mildBoost = Number(boostSlider.value);
          if (boostValEl) boostValEl.textContent = `+${mildBoost} EU`;
          setBanner(buildShieldNarrative(lastEncounter));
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

      function stepHost(host, dt, onHit) {
        if (host.infectedFlash > 0) host.infectedFlash = Math.max(0, host.infectedFlash - dt * 1.25);
        if (host.shieldFlash > 0) host.shieldFlash = Math.max(0, host.shieldFlash - dt * 1.6);

        if (host.isBinary) {
          host.id50 = host.binaryImmune ? 200 : 0;
        } else {
          host.id50 = Math.max(0, host.id50 - decayPerSec * dt);
        }

        const remaining = [];
        for (const p of host.packets) {
          p.x += p.vx * dt;
          if (p.x >= hostX - 30) {
            onHit(host, p);
          } else {
            remaining.push(p);
          }
        }
        host.packets = remaining;
        host.floaters = host.floaters
          .map((f) => ({ ...f, y: f.y - 20 * dt, life: f.life - dt }))
          .filter((f) => f.life > 0);
      }

      function stepAllHosts(dt) {
        if (autoStream) {
          autoTimer -= dt;
          if (autoTimer <= 0) {
            const isHigh = Math.random() < 0.35;
            const dose = isHigh ? 120 + Math.round(Math.random() * 20) : 42 + Math.round(Math.random() * 18);
            spawnPacket(dose, `${dose} EU`);
            autoTimer = 2.3 + Math.random() * 1.0;
          }
        }

        let encDose = null;
        let binInfected = null;
        let grayOutcome = null;

        stepHost(binHost, dt, (h, p) => {
          encDose = p.dose;
          if (!h.binaryImmune) {
            h.binaryImmune = true;
            h.id50 = 200;
            h.infectedFlash = 1.0;
            addFloater(h, "Infected → Locked 100%", "#f87171");
            binInfected = true;
          } else {
            h.shieldFlash = 1.0;
            addFloater(h, "Blocked (Locked 100%)", "#34d399");
            binInfected = false;
          }
        });

        stepHost(grayHost, dt, (h, p) => {
          encDose = p.dose;
          if (p.dose > h.id50) {
            const prev = Math.round(h.id50);
            const next = Math.min(200, h.id50 + 82);
            h.infectedFlash = 1.0;
            addFloater(h, `Breakthrough (${prev}→${Math.round(next)})`, "#f87171");
            h.id50 = next;
            grayOutcome = { breakthrough: true, prev, next: Math.round(next) };
          } else {
            const prev = Math.round(h.id50);
            const next = Math.min(200, h.id50 + mildBoost);
            h.shieldFlash = 1.0;
            addFloater(h, `Blocked (+${Math.round(next - prev)} EU)`, "#e5a855");
            h.id50 = next;
            grayOutcome = { breakthrough: false, prev, next: Math.round(next) };
          }
        });

        if (encDose !== null && binInfected !== null && grayOutcome !== null) {
          lastEncounter = {
            dose: encDose,
            binInfected,
            grayBreakthrough: grayOutcome.breakthrough,
            grayPrev: grayOutcome.prev,
            grayNext: grayOutcome.next
          };
          setBanner(buildShieldNarrative(lastEncounter));
        }

        tickCounter += dt;
        if (tickCounter >= 0.1) {
          tickCounter = 0;
          binHost.history.push(binHost.id50);
          grayHost.history.push(grayHost.id50);
          if (binHost.history.length > 140) binHost.history.shift();
          if (grayHost.history.length > 140) grayHost.history.shift();
        }
      }

      function drawHostStage(ctx, host) {
        ctx.clearRect(0, 0, SW, SH);

        ctx.strokeStyle = "rgba(255,255,255,0.06)";
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(20, hostY);
        ctx.lineTo(hostX - 40, hostY);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = "#9b9ba5";
        ctx.font = "600 10.5px 'JetBrains Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillText("VIRAL DOSE", 20, 22);
        ctx.fillText("HOST SHIELD", hostX - 34, 22);
        ctx.fillText("ID50", 428, 22);

        for (const p of host.packets) {
          ctx.save();
          ctx.fillStyle = p.high ? "rgba(248,113,113,0.22)" : "rgba(208,143,57,0.22)";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.high ? 13 : 10, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = p.high ? "#f87171" : "#e5a855";
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.high ? 6.5 : 5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = "#ededef";
          ctx.font = "600 10px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(p.label, p.x, p.y - 15);
          ctx.restore();
        }

        const ratio = host.id50 / 200;
        const ringColor = host.infectedFlash > 0.15
          ? "#f87171"
          : host.isBinary
            ? (host.binaryImmune ? "#34d399" : "#60a5fa")
            : id50ToColor(host.id50);

        const auraRadius = 36 + ratio * 15 + host.shieldFlash * 7;
        const grad = ctx.createRadialGradient(hostX, hostY, 10, hostX, hostY, auraRadius);
        grad.addColorStop(0, host.infectedFlash > 0.15 ? "rgba(248,113,113,0.38)" : "rgba(208,143,57,0.22)");
        grad.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(hostX, hostY, auraRadius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#26262c";
        ctx.lineWidth = 5.5;
        ctx.beginPath();
        ctx.arc(hostX, hostY, 31, 0, Math.PI * 2);
        ctx.stroke();

        if (ratio > 0.01) {
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = 5.5 + host.shieldFlash * 2;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.arc(hostX, hostY, 31, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
          ctx.stroke();
        }

        ctx.fillStyle = host.infectedFlash > 0.15 ? "#ef4444" : "#18181f";
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hostX, hostY, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ededef";
        ctx.font = "700 12px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        if (host.isBinary) {
          ctx.fillText(host.binaryImmune ? "100%" : "0%", hostX, hostY);
        } else {
          ctx.fillText(`${Math.round(host.id50)}`, hostX, hostY - 4);
          ctx.fillStyle = "#9b9ba5";
          ctx.font = "600 9px 'JetBrains Mono', monospace";
          ctx.fillText("EU", hostX, hostY + 10);
        }
        ctx.textBaseline = "alphabetic";

        // Vertical ID50 Meter
        const mx = 432, my = 34, mw = 18, mh = 144;
        ctx.fillStyle = "#141418";
        ctx.strokeStyle = "#26262c";
        ctx.lineWidth = 1;
        ctx.fillRect(mx, my, mw, mh);
        ctx.strokeRect(mx, my, mw, mh);

        const fillH = ratio * mh;
        ctx.fillStyle = ringColor;
        ctx.fillRect(mx + 2, my + mh - fillH, mw - 4, fillH);

        const drawTick = (val, text, col) => {
          const ty = my + mh - (val / 200) * mh;
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(mx - 5, ty);
          ctx.lineTo(mx + mw + 4, ty);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.font = "600 9px 'JetBrains Mono', monospace";
          ctx.textAlign = "right";
          ctx.fillText(text, mx - 8, ty + 3);
        };
        drawTick(128, "High", "#f87171");
        drawTick(48, "Mild", "#e5a855");

        for (const f of host.floaters) {
          ctx.save();
          ctx.globalAlpha = Math.min(1, f.life);
          ctx.fillStyle = f.color;
          ctx.font = "700 10.5px 'JetBrains Mono', monospace";
          ctx.textAlign = "center";
          ctx.fillText(f.text, f.x, f.y);
          ctx.restore();
        }
      }

      function drawHostSpark(ctx, host) {
        ctx.clearRect(0, 0, GW, GH);
        const padL = 34, padR = 12, padT = 16, padB = 22;
        const pw = GW - padL - padR;
        const ph = GH - padT - padB;

        ctx.strokeStyle = "#202027";
        ctx.lineWidth = 1;
        [0, 100, 200].forEach((val) => {
          const y = padT + ph - (val / 200) * ph;
          ctx.beginPath();
          ctx.moveTo(padL, y);
          ctx.lineTo(padL + pw, y);
          ctx.stroke();
          ctx.fillStyle = "#9b9ba5";
          ctx.font = "500 9.5px 'JetBrains Mono', monospace";
          ctx.textAlign = "right";
          ctx.fillText(host.isBinary ? (val === 200 ? "100%" : val === 0 ? "0%" : "") : String(val), padL - 6, y + 3);
        });

        if (!host.isBinary) {
          const yHigh = padT + ph - (128 / 200) * ph;
          ctx.strokeStyle = "rgba(248,113,113,0.45)";
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(padL, yHigh);
          ctx.lineTo(padL + pw, yHigh);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#f87171";
          ctx.font = "600 9px 'JetBrains Mono', monospace";
          ctx.textAlign = "left";
          ctx.fillText("High dose threshold (128 EU)", padL + 6, yHigh - 4);
        }

        if (host.history.length > 1) {
          ctx.strokeStyle = host.isBinary ? "#64748b" : "#d08f39";
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          host.history.forEach((v, idx) => {
            const x = padL + (idx / 139) * pw;
            const y = padT + ph - (v / 200) * ph;
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();
        }

        ctx.fillStyle = "#9b9ba5";
        ctx.font = "500 9.5px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText(host.isBinary ? "Binary Immunity Trajectory →" : "Continuous ID50 Trajectory →", padL + pw / 2, GH - 5);
      }

      function loopShield(now) {
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
        lastTs = now;
        if (isVisible) {
          stepAllHosts(dt);
          drawHostStage(binSCtx, binHost);
          drawHostSpark(binGCtx, binHost);
          drawHostStage(graySCtx, grayHost);
          drawHostSpark(grayGCtx, grayHost);

          if (binReadout) {
            binReadout.textContent = binHost.binaryImmune ? "100% Locked" : "0% Susceptible";
          }
          if (grayReadout) {
            grayReadout.textContent = `${Math.round(grayHost.id50)} / 200 EU`;
          }
        }
        requestAnimationFrame(loopShield);
      }

      resetBoth();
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
          label: "Recurring Waves",
          tx: 0.64,
          decay: 0.72,
          boost: 2.0,
          initMean: 88
        },
        endemic: {
          label: "Endemic Persistence",
          tx: 0.72,
          decay: 1.55,
          boost: 3.5,
          initMean: 88
        },
        single: {
          label: "Single Peak → Extinction",
          tx: 0.62,
          decay: 0.08,
          boost: 4.0,
          initMean: 75
        },
        rapid: {
          label: "Rapid Extinction",
          tx: 0.22,
          decay: 0.20,
          boost: 6.0,
          initMean: 105
        }
      };

      const N = 300;
      const R = 18;
      const D = 20;
      const REC_BOOST = 95;

      let currentPreset = "waves"; // string | "custom"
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

      function buildPopNarrative() {
        const curGrayI = grayHist.length ? grayHist[grayHist.length - 1] : 8;
        const curSirI = sirHist.length ? sirHist[sirHist.length - 1] : 8;
        const curMeanId = meanIdHist.length ? meanIdHist[meanIdHist.length - 1] : initMean;
        const dose50 = Math.round(35 + txRate * 95);
        const lowTailCount = grayAgents.filter((a) => a.id50 < 10).length;

        let choiceRationale = "";
        if (txRate <= 0.30) {
          choiceRationale = `With transmission pressure kept low at <strong>${Math.round(txRate * 100)}%</strong> (effective breakthrough threshold <code>ID50 ≈ ${dose50} EU</code>), incoming exposures rarely overwhelm existing protection`;
        } else if (decay <= 0.20) {
          choiceRationale = `Pairing <strong>${Math.round(txRate * 100)}%</strong> transmission with minimal waning decay (<strong>${decay.toFixed(2)} EU/step</strong>) lets recovered agents retain protection far longer than the outbreak takes to sweep the pool`;
        } else if (decay >= 1.25) {
          choiceRationale = `Combining <strong>${Math.round(txRate * 100)}%</strong> transmission with rapid waning decay (<strong>${decay.toFixed(2)} EU/step</strong>) and <strong>+${crossBoost.toFixed(1)} EU</strong> sub-clinical boosts replenishes susceptible hosts continuously rather than in synchronized bursts`;
        } else {
          choiceRationale = `Balancing <strong>${Math.round(txRate * 100)}%</strong> transmission (<code>ID50 ≈ ${dose50} EU</code>) against moderate waning (<strong>${decay.toFixed(2)} EU/step</strong>) and <strong>+${crossBoost.toFixed(1)} EU</strong> cross-immunity nudges synchronizes population immunity into alternating surges and lulls`;
        }

        const heading =
          currentPreset === "custom"
            ? "Custom Regime Analysis:"
            : `${PRESETS[currentPreset].label} Regime:`;

        const choiceLine = `<span class="gi-status-line"><strong>${heading}</strong> ${choiceRationale}.</span>`;

        let sirLine = "";
        let grayLine = "";
        if (stepCount < 12) {
          sirLine = `<span class="gi-status-line"><strong>Binary SIR (<em>t</em> = ${stepCount}):</strong> Starts with <strong>I = ${curSirI}</strong> infectious seeds—watch the dashed slate line spike once and burn out permanently behind recovered hosts.</span>`;
          grayLine = `<span class="gi-status-line"><strong>Gray Immunity (<em>t</em> = ${stepCount}):</strong> Starts at <strong>I = ${curGrayI}</strong> and Mean <code>ID50</code> = <strong>${curMeanId.toFixed(1)} EU</strong>, responding smoothly as immunity shifts.</span>`;
        } else if (curSirI === 0 && curGrayI > 0) {
          sirLine = `<span class="gi-status-line"><strong>Binary SIR (<em>t</em> = ${stepCount}):</strong> Already extinguished (<strong>I = 0</strong>) behind a permanent recovered wall.</span>`;
          grayLine = `<span class="gi-status-line"><strong>Gray Immunity (<em>t</em> = ${stepCount}):</strong> Sustains <strong>I = ${curGrayI}</strong> active cases at Mean <code>ID50</code> = <strong>${curMeanId.toFixed(1)} EU</strong> with <strong>${lowTailCount}</strong> agents pooled in the vulnerable <code>0–10 EU</code> tail.</span>`;
        } else if (curGrayI === 0 && curSirI === 0) {
          sirLine = `<span class="gi-status-line"><strong>Binary SIR (<em>t</em> = ${stepCount}):</strong> Reached permanent extinction (<strong>I = 0</strong>) once recovered hosts blocked transmission chains.</span>`;
          grayLine = `<span class="gi-status-line"><strong>Gray Immunity (<em>t</em> = ${stepCount}):</strong> Also extinguished (<strong>I = 0</strong>) at Mean <code>ID50</code> = <strong>${curMeanId.toFixed(1)} EU</strong> (<strong>${lowTailCount}</strong> agents in <code>0–10 EU</code>) because transmission could not outpace existing protection.</span>`;
        } else {
          sirLine = `<span class="gi-status-line"><strong>Binary SIR (<em>t</em> = ${stepCount}):</strong> Holds <strong>I = ${curSirI}</strong> active cases as remaining susceptibles steadily lock into permanent recovery.</span>`;
          grayLine = `<span class="gi-status-line"><strong>Gray Immunity (<em>t</em> = ${stepCount}):</strong> Holds <strong>I = ${curGrayI}</strong> active cases while Mean <code>ID50</code> (<strong>${curMeanId.toFixed(1)} EU</strong>) lags behind the wave peak with <strong>${lowTailCount}</strong> agents in the <code>0–10 EU</code> bin.</span>`;
        }

        return `${choiceLine}${sirLine}${grayLine}`;
      }

      function updateNarrative() {
        if (statusBanner) {
          statusBanner.innerHTML = buildPopNarrative();
        }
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
            state: isSeed ? 1 : 0,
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
        updateNarrative();
      }

      function recordSnapshot() {
        const sirI = sirAgents.filter((a) => a.state === 1).length;
        const grayI = grayAgents.filter((a) => a.inf > 0).length;
        const meanId = grayAgents.reduce((s, a) => s + a.id50, 0) / N;

        sirHist.push(sirI);
        grayHist.push(grayI);
        meanIdHist.push(meanId);
        if (sirHist.length > 420) {
          sirHist.shift();
          grayHist.shift();
          meanIdHist.shift();
        }
      }

      function stepMotion(dtScale) {
        for (const a of sirAgents) {
          a.x += a.vx * dtScale;
          a.y += a.vy * dtScale;
          if (a.x < 4 || a.x > AW - 4) { a.vx *= -1; a.x = Math.max(4, Math.min(AW - 4, a.x)); }
          if (a.y < 4 || a.y > AH - 4) { a.vy *= -1; a.y = Math.max(4, Math.min(AH - 4, a.y)); }
        }
        for (const a of grayAgents) {
          a.x += a.vx * dtScale;
          a.y += a.vy * dtScale;
          if (a.x < 4 || a.x > AW - 4) { a.vx *= -1; a.x = Math.max(4, Math.min(AW - 4, a.x)); }
          if (a.y < 4 || a.y > AH - 4) { a.vy *= -1; a.y = Math.max(4, Math.min(AH - 4, a.y)); }
        }
      }

      function stepEpidemiology() {
        stepCount++;

        for (const a of sirAgents) {
          if (a.state === 1) {
            a.inf--;
            if (a.inf <= 0) a.state = 2;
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

        for (const a of grayAgents) {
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

        recordSnapshot();
        if (stepCount % 24 === 0) {
          updateNarrative();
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
        currentPreset = "custom";
        if (txSlider) txRate = Number(txSlider.value);
        if (decaySlider) decay = Number(decaySlider.value);
        if (boostSlider) crossBoost = Number(boostSlider.value);
        syncSlidersFromState();
        presetBtns.forEach((b) => {
          b.classList.remove("is-active");
          b.setAttribute("aria-pressed", "false");
        });
        updateNarrative();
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
          // Render particle movement smoothly on every rAF tick (60/120fps)
          const stepRate = 15 * simSpeed;
          stepMotion(dt * stepRate);
          drawArenaSIR();
          drawArenaGray();

          // Advance epidemiological state at 15 steps/sec (1x) or 30 steps/sec (2x)
          frameAcc += dt * stepRate;
          const steps = Math.min(4, Math.floor(frameAcc));
          if (steps > 0) {
            frameAcc -= steps;
            for (let k = 0; k < steps; k++) stepEpidemiology();
            drawWavesChart();
            drawHistogram();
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
