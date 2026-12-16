(() => {
  const root = document.querySelector("[data-india-explorer]");
  if (!root) return;

  const canvas = root.querySelector("[data-india-canvas]");
  const hoverEl = root.querySelector("[data-india-hover]");
  const statusEl = root.querySelector("[data-india-status]");
  const toggleBtns = Array.from(root.querySelectorAll("[data-series-toggle]"));
  if (!canvas) return;

  const CW = 960;
  const CH = 360;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(CW * dpr);
  canvas.height = Math.round(CH * dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const state = {
    data: null,
    showObserved: true,
    showSir: true,
    showStationary: true,
    showVariant: true,
    showId50: true,
    hoverIdx: null
  };

  function updateBanner() {
    if (!statusEl || !state.data) return;
    const m = state.data.metrics;
    const active = [];
    if (state.showSir) active.push(`Binary SIR (r = ${m.sir.r.toFixed(3)})`);
    if (state.showStationary) active.push(`Stationary Gray (r = ${m.stationary.r.toFixed(3)})`);
    if (state.showVariant) active.push(`Variant-Extended Gray (r = ${m.variant.r.toFixed(3)})`);

    const line1 = `<span class="gi-status-line"><strong>India Empirical Series (2020-01-05 → 2024-08-04):</strong> 240 weekly samples from Our World in Data showing 5 waves peaking at 92.3k, 391.3k, 302.2k, 19.7k, and 10.6k cases/day (active overlays: ${active.join(" · ") || "Observed only"}).</span>`;
    const line2 = `<span class="gi-status-line"><strong>Binary SIR vs. Stationary Gray:</strong> Classic Binary SIR (<em>r</em> = ${m.sir.r.toFixed(3)}) burns out after Wave 1, whereas Stationary Gray Immunity (<em>r</em> = ${m.stationary.r.toFixed(3)}) reproduces dwarf peaks, symmetric flanks, and endemic persistence without external lockdowns.</span>`;
    const line3 = `<span class="gi-status-line"><strong>Variant-Extended Gray Immunity (<em>r</em> = ${m.variant.r.toFixed(3)}):</strong> Coupling continuous <code>ID50</code> waning with partial immune escape at Delta (wk 64) and Omicron (wk 102) captures both India’s 4.24× Wave 2 surge and post-2022 endemic decline.</span>`;
    statusEl.innerHTML = `${line1}${line2}${line3}`;
  }

  function draw() {
    if (!state.data) return;
    const d = state.data;
    const N = d.dates.length;
    ctx.clearRect(0, 0, CW, CH);

    const padL = 64, padR = 54, padT = 24, padB = 42;
    const pw = CW - padL - padR;
    const ph = CH - padT - padB;
    const maxY = 420000;

    // Horizontal gridlines
    ctx.strokeStyle = "#202027";
    ctx.lineWidth = 1;
    [0, 100000, 200000, 300000, 400000].forEach((val) => {
      const y = padT + ph - (val / maxY) * ph;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(padL + pw, y);
      ctx.stroke();

      ctx.fillStyle = "#9b9ba5";
      ctx.font = "500 10.5px 'JetBrains Mono', monospace";
      ctx.textAlign = "right";
      ctx.fillText(val === 0 ? "0" : `${Math.round(val / 1000)}k`, padL - 8, y + 3.5);
    });

    // Right axis ticks for Mean ID50 (0..220 EU)
    if (state.showId50) {
      [0, 110, 220].forEach((eu) => {
        const y = padT + ph - (eu / 220) * ph;
        ctx.fillStyle = "#d08f39";
        ctx.font = "500 10px 'JetBrains Mono', monospace";
        ctx.textAlign = "left";
        ctx.fillText(`${eu}`, padL + pw + 8, y + 3.5);
      });
      ctx.fillStyle = "#d08f39";
      ctx.font = "600 10px 'JetBrains Mono', monospace";
      ctx.textAlign = "right";
      ctx.fillText("ID50 (EU)", CW - 8, padT - 8);
    }

    ctx.fillStyle = "#9b9ba5";
    ctx.font = "600 10px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.fillText("Daily Cases (7-day avg)", padL, padT - 8);

    // Year markers
    const yearStarts = [
      { idx: 0, label: "2020" },
      { idx: 52, label: "2021" },
      { idx: 104, label: "2022" },
      { idx: 156, label: "2023" },
      { idx: 209, label: "2024" }
    ];
    yearStarts.forEach((ys) => {
      const x = padL + (ys.idx / (N - 1)) * pw;
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + ph);
      ctx.stroke();

      ctx.fillStyle = "#9b9ba5";
      ctx.font = "500 10.5px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(ys.label, x, padT + ph + 18);
    });

    const plotSeries = (arr, maxVal, color, width, dash) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath();
      arr.forEach((v, i) => {
        const x = padL + (i / (N - 1)) * pw;
        const y = padT + ph - (Math.min(maxVal, v) / maxVal) * ph;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    };

    if (state.showId50) {
      const idArr = state.showVariant ? d.variant_id50 : d.stationary_id50;
      plotSeries(idArr, 220, "rgba(208, 143, 57, 0.6)", 1.6, [3, 3]);
    }
    if (state.showSir) plotSeries(d.sir, maxY, "#64748b", 1.9, [5, 4]);
    if (state.showStationary) plotSeries(d.stationary, maxY, "#e5a855", 2.2, null);
    if (state.showVariant) plotSeries(d.variant, maxY, "#34d399", 2.6, null);
    if (state.showObserved) plotSeries(d.observed, maxY, "#f4f4f5", 2.4, null);

    // Empirical peak dots
    if (state.showObserved && d.peaks) {
      d.peaks.forEach((pk, idx) => {
        const x = padL + (pk.week / (N - 1)) * pw;
        const y = padT + ph - (Math.min(maxY, pk.cases) / maxY) * ph;
        ctx.fillStyle = "#f4f4f5";
        ctx.strokeStyle = "#09090b";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ededef";
        ctx.font = "600 9.5px 'JetBrains Mono', monospace";
        ctx.textAlign = "center";
        ctx.fillText(`W${idx + 1}`, x, Math.max(padT + 10, y - 9));
      });
    }

    // Hover crosshair
    if (state.hoverIdx !== null) {
      const i = state.hoverIdx;
      const x = padL + (i / (N - 1)) * pw;
      ctx.strokeStyle = "rgba(229, 168, 85, 0.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, padT);
      ctx.lineTo(x, padT + ph);
      ctx.stroke();

      if (hoverEl) {
        hoverEl.textContent =
          `${d.dates[i]} · Obs: ${Math.round(d.observed[i]).toLocaleString()}/d · ` +
          `Var-Gray: ${Math.round(d.variant[i]).toLocaleString()}/d · ` +
          `Stat-Gray: ${Math.round(d.stationary[i]).toLocaleString()}/d`;
      }
    } else if (hoverEl) {
      hoverEl.textContent = "Hover chart to inspect weekly values (2020–2024)";
    }
  }

  toggleBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.seriesToggle;
      const map = {
        observed: "showObserved",
        sir: "showSir",
        stationary: "showStationary",
        variant: "showVariant",
        id50: "showId50"
      };
      const prop = map[key];
      if (!prop) return;
      state[prop] = !state[prop];
      btn.classList.toggle("is-active", state[prop]);
      btn.setAttribute("aria-pressed", String(state[prop]));
      draw();
      updateBanner();
    });
  });

  canvas.addEventListener("mousemove", (e) => {
    if (!state.data) return;
    const rect = canvas.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * CW;
    const padL = 64, padR = 54;
    const pw = CW - padL - padR;
    const norm = Math.max(0, Math.min(1, (relX - padL) / pw));
    state.hoverIdx = Math.round(norm * (state.data.dates.length - 1));
    draw();
  });

  canvas.addEventListener("mouseleave", () => {
    state.hoverIdx = null;
    draw();
  });

  fetch("./india-data.json?v=20261216a")
    .then((r) => r.json())
    .then((data) => {
      state.data = data;
      draw();
      updateBanner();
    })
    .catch(() => {
      if (hoverEl) hoverEl.textContent = "Failed to load India OWID JSON.";
    });
})();
