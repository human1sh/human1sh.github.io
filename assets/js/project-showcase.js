(() => {
  const reducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.__hbReducedMotion = reducedMotion;

  const pageSlug =
    window.location.pathname
      .replace(/\/index\.html$/, "/")
      .replace(/^\/|\/$/g, "")
      .replace(/[^a-z0-9-]+/gi, "-") || "project";

  const emit = (name) => {
    if (window.goatcounter && typeof window.goatcounter.count === "function") {
      window.goatcounter.count({ path: `evt/${name}`, title: name, event: true });
    }
  };

  // 0. Floating Quick Scroll-to-Top Pill on Showcase Pages
  if (document.body.classList.contains("project-showcase")) {
    const topBtn = document.createElement("button");
    topBtn.type = "button";
    topBtn.className = "showcase-top-btn";
    topBtn.setAttribute("aria-label", "Scroll back to top");
    topBtn.setAttribute("aria-hidden", "true");
    topBtn.textContent = "↑ Top";
    document.body.appendChild(topBtn);

    const syncTopBtn = () => {
      const show = window.scrollY > 520;
      topBtn.classList.toggle("is-visible", show);
      topBtn.setAttribute("aria-hidden", String(!show));
      topBtn.tabIndex = show ? 0 : -1;
    };

    window.addEventListener("scroll", syncTopBtn, { passive: true });
    topBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: reducedMotion ? "auto" : "smooth" });
      emit(`top-${pageSlug}`);
    });
    syncTopBtn();
  }

  // 1. Interactive Architecture Node Explorer (supports clicks and arrow keys)
  document.querySelectorAll("[data-arch-flow]").forEach((container) => {
    const nodes = Array.from(container.querySelectorAll(".arch-node[data-stage]"));
    const panels = Array.from(container.querySelectorAll(".arch-stage-panel[data-stage]"));
    const titleEl = container.querySelector(".arch-detail-title");
    const badgeEl = container.querySelector(".arch-detail-badge");
    if (!nodes.length || !panels.length) return;

    const initialIdx = Math.max(0, nodes.findIndex((n) => n.classList.contains("is-active")));

    const selectStage = (idx, shouldTrack = false) => {
      const clamped = Math.max(0, Math.min(nodes.length - 1, idx));
      const activeNode = nodes[clamped];
      const stageId = activeNode.dataset.stage;

      nodes.forEach((n, i) => {
        const current = i === clamped;
        n.classList.toggle("is-active", current);
        n.setAttribute("aria-selected", String(current));
      });

      panels.forEach((p) => {
        p.hidden = p.dataset.stage !== stageId;
      });

      if (titleEl) {
        titleEl.textContent = activeNode.dataset.detailTitle || "";
      }
      if (badgeEl) {
        badgeEl.textContent = activeNode.dataset.detailBadge || `Stage ${clamped + 1} of ${nodes.length}`;
      }

      if (shouldTrack) {
        emit(`arch-${pageSlug}-stage-${clamped + 1}`);
      }
    };

    nodes.forEach((node, idx) => {
      node.addEventListener("click", () => selectStage(idx, true));
      node.addEventListener("keydown", (e) => {
        if (e.key === "ArrowRight" || e.key === "ArrowDown") {
          e.preventDefault();
          const next = (idx + 1) % nodes.length;
          selectStage(next, true);
          nodes[next].focus();
        } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
          e.preventDefault();
          const prev = (idx - 1 + nodes.length) % nodes.length;
          selectStage(prev, true);
          nodes[prev].focus();
        }
      });
    });

    selectStage(initialIdx, false);
  });

  // 2. Interactive Model Evolution Stepper (Initial -> Physics Hybrid)
  document.querySelectorAll("[data-evolution-widget]").forEach((widget) => {
    const btns = Array.from(widget.querySelectorAll(".evolution-step-btn[data-evo]"));
    const panels = Array.from(widget.querySelectorAll(".evolution-panel[data-evo]"));
    if (!btns.length || !panels.length) return;

    const selectStep = (stepId, shouldTrack = false) => {
      btns.forEach((btn) => {
        const current = btn.dataset.evo === stepId;
        btn.classList.toggle("is-active", current);
        btn.setAttribute("aria-selected", String(current));
      });
      panels.forEach((panel) => {
        panel.hidden = panel.dataset.evo !== stepId;
      });
      if (shouldTrack) {
        emit(`evo-${pageSlug}-step-${stepId}`);
      }
    };

    btns.forEach((btn) => {
      btn.addEventListener("click", () => selectStep(btn.dataset.evo, true));
    });
  });

  // 3. Interactive Tabbed Visual / Counterfactual Explorer (Region + Step 1..3)
  document.querySelectorAll("[data-audit-explorer]").forEach((explorer) => {
    const tabs = Array.from(explorer.querySelectorAll(".audit-tab[data-region]"));
    const panels = Array.from(explorer.querySelectorAll(".audit-panel[data-region]"));
    const stepBtns = Array.from(explorer.querySelectorAll(".audit-step-pill[data-audit-step]"));
    if (!tabs.length || !panels.length) return;

    let currentStep = Number(
      (stepBtns.find((b) => b.classList.contains("is-active")) || {}).dataset?.auditStep || 1
    );

    const syncSteps = () => {
      stepBtns.forEach((btn) => {
        const s = Number(btn.dataset.auditStep);
        const active = s === currentStep;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-selected", String(active));
      });
      panels.forEach((panel) => {
        panel.querySelectorAll("[data-min-step]").forEach((el) => {
          const minStep = Number(el.dataset.minStep);
          el.hidden = currentStep < minStep;
        });
        panel.querySelectorAll("[data-only-step]").forEach((el) => {
          const onlyStep = Number(el.dataset.onlyStep);
          el.hidden = currentStep !== onlyStep;
        });
      });
    };

    const selectRegion = (region, shouldTrack = false) => {
      tabs.forEach((tab) => {
        const current = tab.dataset.region === region;
        tab.classList.toggle("is-active", current);
        tab.setAttribute("aria-selected", String(current));
      });
      panels.forEach((panel) => {
        panel.hidden = panel.dataset.region !== region;
      });
      if (shouldTrack) {
        emit(`audit-${pageSlug}-${region}`);
      }
    };

    tabs.forEach((tab) => {
      tab.addEventListener("click", () => selectRegion(tab.dataset.region, true));
    });

    stepBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        currentStep = Number(btn.dataset.auditStep);
        syncSteps();
        emit(`audit-${pageSlug}-step-${currentStep}`);
      });
    });

    syncSteps();
  });

  // 4. Radar Chart Vertex Hover / Click Readout
  document.querySelectorAll("[data-radar-chart]").forEach((wrap) => {
    const readout = wrap.querySelector(".radar-readout");
    const vertices = Array.from(wrap.querySelectorAll(".radar-vertex[data-metric]"));
    if (!readout || !vertices.length) return;

    const oursLabel = wrap.dataset.oursLabel || "PRAVAAH";
    const baseLabel = wrap.dataset.baseLabel || "Baseline";

    const showMetric = (el) => {
      const label = el.dataset.metric || "";
      const ours = el.dataset.ours || "";
      const base = el.dataset.base || "";
      readout.innerHTML = `<strong>${label}:</strong> ${oursLabel}: ${ours} vs. ${baseLabel}: ${base}`;
    };

    vertices.forEach((v) => {
      v.addEventListener("mouseenter", () => showMetric(v));
      v.addEventListener("focus", () => showMetric(v));
      v.addEventListener("click", () => showMetric(v));
    });
  });

  // 5. Interactive Weather-Normalization Dial (0% Raw -> 100% PRAVAAH Normalized)
  document.querySelectorAll("[data-cf-dial]").forEach((dial) => {
    const slider = dial.querySelector(".cf-dial-range");
    const presetBtns = Array.from(dial.querySelectorAll(".cf-preset-btn[data-dial-pct]"));
    const summaryEl = dial.querySelector(".cf-dial-summary");

    // Exact 2025 Observed vs. PRAVAAH Meteo-Normalized (µg/m³)
    const CITIES = [
      { id: "delhi", name: "Delhi-NCR", raw: 96.47, norm: 100.62, weatherLabel: "wind luck removed" },
      { id: "nagpur", name: "Nagpur", raw: 45.38, norm: 46.83, weatherLabel: "weather assist removed" },
      { id: "chennai", name: "Chennai", raw: 30.88, norm: 28.45, weatherLabel: "stagnation penalty removed" },
    ];

    // SVG plot geometry: x = 110..390 (280px width = 0..110 µg/m³)
    const MAX_VAL = 110;
    const X0 = 110;
    const SPAN = 280;

    const applyPct = (pctRaw, shouldTrack = false) => {
      const pct = Math.max(0, Math.min(100, Math.round(Number(pctRaw))));
      const alpha = pct / 100;
      if (slider && Number(slider.value) !== pct) slider.value = String(pct);

      presetBtns.forEach((btn) => {
        btn.classList.toggle("is-active", Number(btn.dataset.dialPct) === pct);
      });

      CITIES.forEach((c) => {
        const cur = c.raw + alpha * (c.norm - c.raw);
        const delta = cur - c.raw;
        const barEl = dial.querySelector(`[data-cf-bar="${c.id}"]`);
        const valSvgEl = dial.querySelector(`[data-cf-svg-val="${c.id}"]`);
        const valCardEl = dial.querySelector(`[data-cf-val="${c.id}"]`);
        const deltaEl = dial.querySelector(`[data-cf-delta="${c.id}"]`);

        if (barEl) {
          const w = (cur / MAX_VAL) * SPAN;
          barEl.setAttribute("width", w.toFixed(1));
          barEl.setAttribute("fill", alpha >= 0.5 ? "#d08f39" : "#64748b");
        }
        if (valSvgEl) {
          // Keep value label clear of both live bar and 0% raw ghost outline
          const maxRef = Math.max(cur, c.raw);
          const x = X0 + (maxRef / MAX_VAL) * SPAN + 8;
          valSvgEl.setAttribute("x", x.toFixed(1));
          valSvgEl.textContent = `${cur.toFixed(2)}`;
        }
        if (valCardEl) {
          valCardEl.textContent = `${cur.toFixed(2)} µg/m³`;
        }
        if (deltaEl) {
          if (pct === 0) {
            deltaEl.textContent = "Raw 2025 observed";
          } else {
            const sign = delta >= 0 ? "+" : "−";
            deltaEl.textContent = `${sign}${Math.abs(delta).toFixed(2)} µg/m³ (${c.weatherLabel})`;
          }
        }
      });

      if (summaryEl) {
        if (pct === 0) {
          summaryEl.innerHTML =
            "<strong>0% Weather Correction (Raw Scorecard):</strong> Delhi-NCR appears to dip below 100 (96.47 µg/m³) while Chennai sits at 30.88 µg/m³. Slide right to strip out 2025 meteorology.";
        } else if (pct < 100) {
          summaryEl.innerHTML = `<strong>${pct}% Weather Correction:</strong> Watch Delhi-NCR climb past its 96.47 dashed raw frame toward 100.62 µg/m³ while Chennai drops inside its raw frame toward 28.45 µg/m³.`;
        } else {
          summaryEl.innerHTML =
            "<strong>100% Meteo-Normalized (PRAVAAH Truth):</strong> Removing wind luck pushes Delhi-NCR past 100 (<strong>100.62 µg/m³</strong>) and reveals Chennai’s genuine emission cut (<strong>28.45 µg/m³</strong>).";
        }
      }

      if (shouldTrack) {
        emit(`cf-dial-${pageSlug}-${pct}`);
      }
    };

    if (slider) {
      slider.addEventListener("input", () => applyPct(slider.value, false));
      slider.addEventListener("change", () => applyPct(slider.value, true));
    }

    presetBtns.forEach((btn) => {
      btn.addEventListener("click", () => applyPct(btn.dataset.dialPct, true));
    });

    applyPct(slider ? slider.value : 0, false);
  });
})();
