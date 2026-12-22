/* Single-screen 3-state cinematic backdrop for #splash (Home).
 * States: 0 = Opening (Earth + satellite), 1 = Civilian (EO/InSAR/water/lights),
 * 2 = Defence (SAR radar/spectral/targets). Auto-cycles every 6 s; Pause or pick state.
 * Respects prefers-reduced-motion. Zero external deps.
 */
(function () {
  'use strict';

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const STATE_MS = 6000;
  const FADE_MS = 900;

  function clamp01(v) { return Math.max(0, Math.min(1, v)); }
  function smooth(t) { t = clamp01(t); return t * t * (3 - 2 * t); }

  function init() {
    const canvas = document.getElementById('home-cinematic-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const btns = Array.from(document.querySelectorAll('[data-home-state]'));
    const pauseBtn = document.getElementById('home-state-pause');
    const chipRow = document.getElementById('home-state-projects');

    const PROJECT_SETS = [
      [],
      [
        ['VISTAR ★', 'projects/vistar/'],
        ['SHVAAS ★', 'projects/shvaas/'],
        ['LUMEN', 'projects/lumen/'],
        ['TRINETRA', 'projects/trinetra/']
      ],
      [
        ['RADAR-HSI ★', 'projects/radar-hsi/'],
        ['VARNA ★', 'projects/varna/'],
        ['NETRA', 'projects/netra/'],
        ['DISHA', 'projects/disha/']
      ]
    ];

    const SUB_LABELS = [
      'Physics · Signal processing · Inverse problems · ML',
      'Understanding our changing world · Measure, monitor, manage',
      'Seeing what matters in complex environments · Detect, interpret, protect'
    ];
    const subEl = document.getElementById('home-state-sub');

    let activeState = 0;
    let prevState = 0;
    let stateStart = performance.now();
    let paused = reduced;

    function renderUI(idx) {
      btns.forEach(b => {
        const on = Number(b.dataset.homeState) === idx;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
      });
      if (subEl) subEl.textContent = SUB_LABELS[idx];
      if (chipRow) {
        const items = PROJECT_SETS[idx];
        chipRow.innerHTML = items.map(([label, href]) =>
          `<a class="eo-state-chip eo-state-chip--${idx === 1 ? 'civil' : 'def'}" href="${href}">${label}</a>`
        ).join('');
      }
      if (pauseBtn) {
        pauseBtn.textContent = paused ? 'Resume' : 'Pause';
        pauseBtn.setAttribute('aria-pressed', String(paused));
      }
    }

    function setState(idx) {
      if (idx === activeState) return;
      prevState = activeState;
      activeState = idx;
      stateStart = performance.now();
      renderUI(activeState);
    }

    btns.forEach(b => b.addEventListener('click', () => {
      setState(Number(b.dataset.homeState));
      paused = true;
      renderUI(activeState);
    }));

    if (pauseBtn) {
      pauseBtn.addEventListener('click', () => {
        paused = !paused;
        stateStart = performance.now();
        renderUI(activeState);
      });
    }

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(320, Math.round(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    }

    function drawOpening(w, h, t, a) {
      if (a <= 0.01) return;
      ctx.save(); ctx.globalAlpha = a * 0.72;
      const cx = w * 0.72, cy = h * 0.50;
      const r = Math.min(w, h) * 0.30;
      const g = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, r * 0.1, cx, cy, r * 1.45);
      g.addColorStop(0, 'rgba(229,168,85,0.20)');
      g.addColorStop(0.6, 'rgba(208,143,57,0.06)');
      g.addColorStop(1, 'rgba(9,9,11,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r * 1.45, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(229,168,85,0.28)'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
      [-0.58, -0.28, 0, 0.28, 0.58].forEach(lat => {
        const ry = r * Math.sqrt(1 - lat * lat);
        ctx.beginPath(); ctx.ellipse(cx, cy + lat * r * 0.92, ry, ry * 0.2, 0, 0, Math.PI * 2); ctx.stroke();
      });
      const ang = t * 0.42 - 0.8;
      const ox = cx + Math.cos(ang) * r * 1.34;
      const oy = cy + Math.sin(ang) * r * 0.68;
      ctx.strokeStyle = 'rgba(247,216,156,0.22)'; ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.ellipse(cx, cy, r * 1.34, r * 0.68, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(247,216,156,0.12)';
      ctx.beginPath(); ctx.moveTo(ox, oy);
      ctx.lineTo(cx + Math.cos(ang) * r * 0.65 - 24, cy + Math.sin(ang) * r * 0.4 + 12);
      ctx.lineTo(cx + Math.cos(ang) * r * 0.65 + 24, cy + Math.sin(ang) * r * 0.4 - 12);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f7d89c'; ctx.beginPath(); ctx.arc(ox, oy, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    function drawCivil(w, h, t, a) {
      if (a <= 0.01) return;
      ctx.save(); ctx.globalAlpha = a * 0.72;
      const cx = w * 0.70, cy = h * 0.52;
      ctx.strokeStyle = 'rgba(125,211,252,0.08)'; ctx.lineWidth = 1;
      for (let x = (t * 8) % 48; x < w; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let i = 1; i <= 7; i++) {
        const rad = i * Math.min(w, h) * 0.056 + Math.sin(t * 1.2 + i) * 3;
        ctx.strokeStyle = `hsla(${190 + i * 18}, 80%, 66%, ${0.58 - i * 0.06})`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(cx, cy, rad * 1.32, rad * 0.84, -0.22, 0, Math.PI * 2); ctx.stroke();
      }
      const shift = Math.abs(Math.sin(t * 0.7)) * 18;
      [[0.58, 0.34, 40, 22], [0.80, 0.64, 46, 26]].forEach(([bx, by, rx, ry]) => {
        ctx.fillStyle = 'rgba(56,189,248,0.18)'; ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(w * bx, h * by, rx, ry, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.setLineDash([4, 3]); ctx.strokeStyle = 'rgba(248,113,113,0.62)';
        ctx.beginPath(); ctx.ellipse(w * bx - shift, h * by + shift * 0.55, rx, ry, 0.2, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      });
      const sy = ((t * 58) % (h + 40)) - 20;
      const sg = ctx.createLinearGradient(0, sy - 16, 0, sy + 16);
      sg.addColorStop(0, 'rgba(125,211,252,0)'); sg.addColorStop(0.5, 'rgba(125,211,252,0.18)'); sg.addColorStop(1, 'rgba(125,211,252,0)');
      ctx.fillStyle = sg; ctx.fillRect(0, sy - 16, w, 32);
      ctx.restore();
    }

    function drawDefence(w, h, t, a) {
      if (a <= 0.01) return;
      ctx.save(); ctx.globalAlpha = a * 0.72;
      const cx = w * 0.71, cy = h * 0.50;
      const maxR = Math.min(w, h) * 0.35;
      ctx.strokeStyle = 'rgba(229,168,85,0.22)'; ctx.lineWidth = 1.1;
      [0.33, 0.66, 1].forEach(f => { ctx.beginPath(); ctx.arc(cx, cy, maxR * f, 0, Math.PI * 2); ctx.stroke(); });
      ctx.beginPath(); ctx.moveTo(cx - maxR, cy); ctx.lineTo(cx + maxR, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy - maxR); ctx.lineTo(cx, cy + maxR); ctx.stroke();
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * 0.85);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, maxR, -0.46, 0); ctx.closePath();
      ctx.fillStyle = 'rgba(229,168,85,0.20)'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(maxR, 0);
      ctx.strokeStyle = '#f7d89c'; ctx.lineWidth = 1.8; ctx.stroke();
      ctx.restore();
      [[-0.36, -0.28, 1], [0.36, -0.18, 1], [0.18, 0.44, 0], [-0.26, 0.36, 1]].forEach(([dx, dy, ok], i) => {
        const px = cx + dx * maxR, py = cy + dy * maxR;
        ctx.strokeStyle = ok ? 'rgba(74,222,128,0.52)' : 'rgba(248,113,113,0.62)';
        ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.ellipse(px, py, 20, 11, 0.4 * i, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = ok ? '#4ade80' : '#f87171';
        ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }

    const drawers = [drawOpening, drawCivil, drawDefence];
    renderUI(activeState);

    function frame(now) {
      if (!paused && now - stateStart >= STATE_MS) {
        setState((activeState + 1) % 3);
      }
      const { w, h } = resize();
      ctx.clearRect(0, 0, w, h);
      const t = reduced ? 1.0 : now / 1000;
      const blend = smooth((now - stateStart) / FADE_MS);
      if (prevState !== activeState && blend < 1) {
        drawers[prevState](w, h, t, 1 - blend);
        drawers[activeState](w, h, t, blend);
      } else {
        drawers[activeState](w, h, t, 1);
      }
      if (!reduced) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    if (reduced) window.addEventListener('resize', () => frame(performance.now()), { passive: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
