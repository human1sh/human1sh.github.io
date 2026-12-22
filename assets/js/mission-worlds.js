/* Single-screen HiDPI Canvas animations for Civil & Defence mission worlds.
 * Auto-cycles gently every 4.5 s; hover/focus/click any step to lock that scene.
 * Zero external deps, respects prefers-reduced-motion.
 */
(function () {
  'use strict';

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CYCLE_SEC = 4.5;

  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  function setupCanvas(canvas) {
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(260, Math.round(rect.width));
      const h = Math.max(180, Math.round(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    }
    return { ctx, resize };
  }

  function drawCivil(ctx, w, h, stage, t) {
    ctx.clearRect(0, 0, w, h);
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 16, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
    bg.addColorStop(0, '#101822');
    bg.addColorStop(1, '#09090b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(125, 211, 252, 0.08)';
    ctx.lineWidth = 1;
    const step = Math.max(26, w / 14);
    for (let x = (t * 4) % step; x < w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    if (stage === 0) {
      const shift = Math.abs(Math.sin(t * 0.9)) * 24;
      [
        { x: w * 0.28, y: h * 0.46, rx: w * 0.09, ry: h * 0.13 },
        { x: w * 0.55, y: h * 0.38, rx: w * 0.12, ry: h * 0.15 },
        { x: w * 0.72, y: h * 0.64, rx: w * 0.09, ry: h * 0.11 },
        { x: w * 0.38, y: h * 0.72, rx: w * 0.07, ry: h * 0.10 }
      ].forEach((b, i) => {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.88)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.ellipse(b.x, b.y, b.rx, b.ry, 0.2 * i, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.72)';
        ctx.beginPath(); ctx.ellipse(b.x - shift, b.y + shift * 0.55, b.rx, b.ry, 0.2 * i, 0, Math.PI * 2);
        ctx.stroke(); ctx.setLineDash([]);
      });
    } else if (stage === 1) {
      const cx = w * 0.52, cy = h * 0.53;
      for (let r = 1; r <= 7; r++) {
        const rad = r * Math.min(w, h) * 0.062 + Math.sin(t * 1.4 + r) * 2.5;
        ctx.strokeStyle = `hsla(${190 + r * 20}, 82%, 66%, ${0.84 - r * 0.07})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(cx, cy, rad * 1.35, rad * 0.88, -0.22, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (stage === 2) {
      ctx.strokeStyle = 'rgba(229, 168, 85, 0.45)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 6; i++) {
        const y = h * (0.24 + i * 0.12);
        ctx.beginPath(); ctx.moveTo(w * 0.1, y); ctx.lineTo(w * 0.9, y + (i % 2 ? -9 : 11)); ctx.stroke();
      }
      for (let i = 0; i < 20; i++) {
        const px = w * (0.15 + ((i * 37) % 70) / 100);
        const py = h * (0.24 + ((i * 53) % 56) / 100);
        const glow = 2.5 + 3.2 * (0.5 + 0.5 * Math.sin(t * 2 + i));
        const g = ctx.createRadialGradient(px, py, 0, px, py, glow * 4);
        g.addColorStop(0, 'rgba(247, 216, 156, 0.95)');
        g.addColorStop(1, 'rgba(208, 143, 57, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(px, py, glow * 4, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      for (let i = 0; i < 7; i++) {
        const px = w * (0.16 + i * 0.115);
        const py = h * (0.56 - Math.sin(i * 0.7 + t * 0.8) * 0.12);
        const rad = 24 + i * 14;
        const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
        g.addColorStop(0, 'rgba(229, 168, 85, 0.36)');
        g.addColorStop(1, 'rgba(229, 168, 85, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
      }
      [[0.24, 0.62], [0.44, 0.48], [0.62, 0.56], [0.78, 0.42]].forEach(([sx, sy]) => {
        ctx.fillStyle = '#4ade80';
        ctx.beginPath(); ctx.arc(w * sx, h * sy, 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.48)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(w * sx, h * sy, 9 + Math.sin(t * 2.5) * 2.8, 0, Math.PI * 2); ctx.stroke();
      });
    }

    const scanY = ((t * 42) % (h + 36)) - 18;
    const sg = ctx.createLinearGradient(0, scanY - 12, 0, scanY + 12);
    sg.addColorStop(0, 'rgba(125,211,252,0)');
    sg.addColorStop(0.5, 'rgba(125,211,252,0.22)');
    sg.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, scanY - 12, w, 24);

    const labels = [
      '01 · WATER & GEOMETRY (VISTAR)',
      '02 · DEFORMATION & PHASE (SHVAAS)',
      '03 · NIGHT-TIME RADIANCE (LUMEN)',
      '04 · DISPERSION & STATIONS (TRINETRA)'
    ];
    ctx.fillStyle = 'rgba(9, 9, 11, 0.78)';
    ctx.fillRect(10, 10, Math.min(w - 20, 270), 22);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.strokeRect(10, 10, Math.min(w - 20, 270), 22);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 9.5px ui-monospace, monospace';
    ctx.fillText(labels[stage], 18, 25);
  }

  function drawDefence(ctx, w, h, stage, t) {
    ctx.clearRect(0, 0, w, h);
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
    bg.addColorStop(0, '#18140d');
    bg.addColorStop(1, '#09090b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5, cy = h * 0.53;
    const maxR = Math.min(w, h) * 0.40;
    ctx.strokeStyle = 'rgba(229, 168, 85, 0.22)';
    ctx.lineWidth = 1;
    [0.3, 0.6, 1.0].forEach(f => {
      ctx.beginPath(); ctx.arc(cx, cy, maxR * f, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.beginPath(); ctx.moveTo(cx - maxR, cy); ctx.lineTo(cx + maxR, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - maxR); ctx.lineTo(cx, cy + maxR); ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.95);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, maxR, -0.45, 0); ctx.closePath();
    ctx.fillStyle = 'rgba(229, 168, 85, 0.22)'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(maxR, 0);
    ctx.strokeStyle = '#f7d89c'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();

    if (stage === 0) {
      [[0.34, 0.40, 1], [0.64, 0.44, 1], [0.58, 0.72, 0], [0.40, 0.66, 1]].forEach(([bx, by, ok], i) => {
        const px = w * bx, py = h * by;
        ctx.strokeStyle = ok ? 'rgba(74, 222, 128, 0.55)' : 'rgba(248, 113, 113, 0.65)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath(); ctx.ellipse(px, py, 18 + i * 2, 10, 0.4 * i, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = ok ? '#4ade80' : '#f87171';
        ctx.beginPath(); ctx.arc(px, py, 3.8, 0, Math.PI * 2); ctx.fill();
      });
    } else if (stage === 1) {
      const gx = w * 0.12, gw = w * 0.76, gy = h * 0.78, gh = h * 0.44;
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2.1; ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        const val = u < 0.45 ? 0.18 + Math.sin(u * 10) * 0.04 : 0.18 + 0.68 * clamp01((u - 0.45) * 4.5);
        const x = gx + u * gw, y = gy - val * gh;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = '#f7d89c'; ctx.setLineDash([5, 3]); ctx.lineWidth = 2.1; ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        const x = gx + u * gw, y = gy - (0.25 + 0.06 * Math.sin(u * 8)) * gh;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.setLineDash([]);
    } else if (stage === 2) {
      ctx.fillStyle = 'rgba(229, 168, 85, 0.14)';
      ctx.strokeStyle = '#e5a855'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, h); ctx.lineTo(w * 0.22, h * 0.58); ctx.lineTo(w * 0.40, h * 0.74);
      ctx.lineTo(w * 0.56, h * 0.46); ctx.lineTo(w * 0.76, h * 0.68); ctx.lineTo(w, h * 0.54);
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill(); ctx.stroke();
      const sx = w * 0.22, sy = h * 0.56;
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)'; ctx.lineWidth = 1.2;
      [0.36, 0.56, 0.72, 0.88].forEach(rx => {
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(w * rx, h * (rx > 0.6 ? 0.44 : 0.70)); ctx.stroke();
      });
      ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(w * 0.12, h * 0.62); ctx.lineTo(w * 0.88, h * 0.62); ctx.stroke();
      ctx.strokeStyle = '#f87171'; ctx.lineWidth = 2.1;
      ctx.beginPath(); ctx.moveTo(w * 0.12, h * 0.62); ctx.lineTo(w * 0.48, h * 0.62);
      ctx.lineTo(w * 0.48, h * 0.36); ctx.lineTo(w * 0.88, h * 0.36); ctx.stroke();
      ctx.strokeStyle = '#fbbf24'; ctx.setLineDash([4, 3]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(w * 0.12, h * 0.62); ctx.lineTo(w * 0.88, h * 0.46); ctx.stroke();
      ctx.setLineDash([]);
    }

    const labels = [
      '01 · MARITIME SAR & AIS (RADAR-HSI)',
      '02 · SPECTRAL SIGNATURES (VARNA)',
      '03 · TERRAIN LINE-OF-SIGHT (NETRA)',
      '04 · SPOOFING & PNT (DISHA)'
    ];
    ctx.fillStyle = 'rgba(9, 9, 11, 0.78)';
    ctx.fillRect(10, 10, Math.min(w - 20, 270), 22);
    ctx.strokeStyle = 'rgba(229, 168, 85, 0.52)';
    ctx.strokeRect(10, 10, Math.min(w - 20, 270), 22);
    ctx.fillStyle = '#f7d89c';
    ctx.font = '600 9.5px ui-monospace, monospace';
    ctx.fillText(labels[stage], 18, 25);
  }

  function init() {
    const civilSec = document.getElementById('civil-chapter');
    const defSec = document.getElementById('defence-chapter');
    const civilC = setupCanvas(document.getElementById('civil-canvas'));
    const defC = setupCanvas(document.getElementById('defence-canvas'));
    if (!civilC && !defC) return;

    let civilLock = null;
    let defLock = null;

    function bindSteps(sec, setLock) {
      if (!sec) return;
      const items = sec.querySelectorAll('.mw-step');
      items.forEach((el, i) => {
        el.addEventListener('mouseenter', () => setLock(i));
        el.addEventListener('focusin', () => setLock(i));
        el.addEventListener('mouseleave', () => setLock(null));
        el.addEventListener('focusout', () => setLock(null));
      });
    }
    bindSteps(civilSec, v => { civilLock = v; });
    bindSteps(defSec, v => { defLock = v; });

    function highlightList(sec, stage) {
      if (!sec) return;
      sec.querySelectorAll('.mw-step').forEach((el, i) => el.classList.toggle('is-active', i === stage));
    }

    const start = performance.now();
    function frame(now) {
      const t = reduced ? 1.2 : (now - start) / 1000;
      const autoStage = reduced ? 0 : Math.floor(t / CYCLE_SEC) % 4;
      const cStage = civilLock !== null ? civilLock : autoStage;
      const dStage = defLock !== null ? defLock : autoStage;
      if (civilSec && civilC) {
        const { w, h } = civilC.resize();
        drawCivil(civilC.ctx, w, h, cStage, t);
        highlightList(civilSec, cStage);
      }
      if (defSec && defC) {
        const { w, h } = defC.resize();
        drawDefence(defC.ctx, w, h, dStage, t);
        highlightList(defSec, dStage);
      }
      if (!reduced) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    if (reduced) {
      window.addEventListener('resize', () => frame(performance.now()), { passive: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
