/* Scroll-driven HiDPI Canvas animations for Civil & Defence mission chapters.
 * Zero external deps, respects prefers-reduced-motion, clean static fallback.
 */
(function () {
  'use strict';

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function clamp01(v) { return Math.max(0, Math.min(1, v)); }

  function setupCanvas(canvas) {
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(300, Math.round(rect.width));
      const h = Math.max(220, Math.round(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    }
    return { ctx, resize };
  }

  function sectionProgress(el) {
    const r = el.getBoundingClientRect();
    const vh = window.innerHeight || 800;
    const total = Math.max(1, r.height - vh * 0.45);
    return clamp01((vh * 0.55 - r.top) / total);
  }

  function drawCivil(ctx, w, h, p, t) {
    ctx.clearRect(0, 0, w, h);
    // Subtle dark gradient backdrop
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bg.addColorStop(0, '#101822');
    bg.addColorStop(1, '#09090b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle lat/lon grid
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.08)';
    ctx.lineWidth = 1;
    const step = Math.max(28, w / 16);
    for (let x = (t * 4) % step; x < w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // 4 smooth chapter weights: 0=Water/VISTAR, 1=Deformation/SHVAAS, 2=City Light/LUMEN, 3=Plume/TRINETRA
    const stage = Math.min(3, Math.floor(p * 4));
    const local = p * 4 - stage;

    // Layer 1: Water polygons & RPC alignment shift (VISTAR)
    const wA = stage === 0 ? 1 : (stage === 1 ? Math.max(0.15, 1 - local * 1.4) : 0.12);
    ctx.save();
    ctx.globalAlpha = wA;
    const shift = stage === 0 ? (1 - clamp01(local * 1.4)) * 28 : 0;
    const basins = [
      { x: w * 0.28, y: h * 0.44, rx: w * 0.09, ry: h * 0.11 },
      { x: w * 0.54, y: h * 0.36, rx: w * 0.12, ry: h * 0.14 },
      { x: w * 0.72, y: h * 0.60, rx: w * 0.08, ry: h * 0.09 },
      { x: w * 0.38, y: h * 0.68, rx: w * 0.07, ry: h * 0.08 }
    ];
    basins.forEach((b, i) => {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.rx, b.ry, 0.2 * i, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      // Misregistered ghost polygon snapping into place
      if (shift > 0.5) {
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.75)';
        ctx.beginPath();
        ctx.ellipse(b.x - shift, b.y + shift * 0.7, b.rx, b.ry, 0.2 * i, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    });
    ctx.restore();

    // Layer 2: InSAR concentric deformation fringes (SHVAAS)
    const dA = stage === 1 ? 1 : (stage === 0 ? Math.max(0.08, local * 0.4) : 0.14);
    ctx.save();
    ctx.globalAlpha = dA;
    const cx = w * 0.52, cy = h * 0.5;
    for (let r = 1; r <= 8; r++) {
      const rad = r * Math.min(w, h) * 0.056 + Math.sin(t * 1.4 + r) * 3;
      const hue = 190 + r * 20;
      ctx.strokeStyle = `hsla(${hue}, 82%, 66%, ${0.82 - r * 0.07})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rad * 1.35, rad * 0.9, -0.25, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Layer 3: Urban night-time light grid & roads (LUMEN)
    const lA = stage === 2 ? 1 : 0.08;
    ctx.save();
    ctx.globalAlpha = lA;
    ctx.strokeStyle = 'rgba(229, 168, 85, 0.45)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      const y = h * (0.22 + i * 0.12);
      ctx.beginPath(); ctx.moveTo(w * 0.12, y); ctx.lineTo(w * 0.88, y + (i % 2 ? -10 : 12)); ctx.stroke();
    }
    for (let i = 0; i < 24; i++) {
      const px = w * (0.16 + ((i * 37) % 68) / 100);
      const py = h * (0.22 + ((i * 53) % 58) / 100);
      const glow = 2.5 + 3.5 * (0.5 + 0.5 * Math.sin(t * 2 + i));
      const g = ctx.createRadialGradient(px, py, 0, px, py, glow * 4);
      g.addColorStop(0, 'rgba(247, 216, 156, 0.95)');
      g.addColorStop(1, 'rgba(208, 143, 57, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, glow * 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Layer 4: Atmospheric plume & ground monitoring stations (TRINETRA)
    const tA = stage === 3 ? 1 : 0.06;
    ctx.save();
    ctx.globalAlpha = tA;
    for (let i = 0; i < 7; i++) {
      const px = w * (0.18 + i * 0.11);
      const py = h * (0.54 - Math.sin(i * 0.7 + t * 0.8) * 0.12);
      const rad = 28 + i * 16;
      const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
      g.addColorStop(0, 'rgba(229, 168, 85, 0.36)');
      g.addColorStop(1, 'rgba(229, 168, 85, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
    }
    [[0.26, 0.58], [0.44, 0.44], [0.60, 0.52], [0.76, 0.38]].forEach(([sx, sy]) => {
      ctx.fillStyle = '#4ade80';
      ctx.beginPath(); ctx.arc(w * sx, h * sy, 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(w * sx, h * sy, 10 + (Math.sin(t * 2.5) * 3), 0, Math.PI * 2); ctx.stroke();
    });
    ctx.restore();

    // Sweeping horizontal satellite scanline
    const scanY = ((t * 48) % (h + 40)) - 20;
    const sg = ctx.createLinearGradient(0, scanY - 14, 0, scanY + 14);
    sg.addColorStop(0, 'rgba(125,211,252,0)');
    sg.addColorStop(0.5, 'rgba(125,211,252,0.22)');
    sg.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, scanY - 14, w, 28);

    // Stage badge HUD
    const labels = [
      '01 · WATER & GEOMETRY (VISTAR)',
      '02 · DEFORMATION & PHASE (SHVAAS)',
      '03 · NIGHT-TIME RADIANCE (LUMEN)',
      '04 · DISPERSION & STATIONS (TRINETRA)'
    ];
    ctx.fillStyle = 'rgba(9, 9, 11, 0.72)';
    ctx.fillRect(14, 14, Math.min(w - 28, 300), 26);
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.strokeRect(14, 14, Math.min(w - 28, 300), 26);
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 10.5px ui-monospace, monospace';
    ctx.fillText(labels[stage], 24, 31);
  }

  function drawDefence(ctx, w, h, p, t) {
    ctx.clearRect(0, 0, w, h);
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.5, 16, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    bg.addColorStop(0, '#18140d');
    bg.addColorStop(1, '#09090b');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5, cy = h * 0.5;
    const maxR = Math.min(w, h) * 0.42;
    const stage = Math.min(3, Math.floor(p * 4));

    // Radar rings (always visible as Defence motif)
    ctx.strokeStyle = 'rgba(229, 168, 85, 0.22)';
    ctx.lineWidth = 1;
    [0.25, 0.5, 0.75, 1.0].forEach(f => {
      ctx.beginPath(); ctx.arc(cx, cy, maxR * f, 0, Math.PI * 2); ctx.stroke();
    });
    ctx.beginPath(); ctx.moveTo(cx - maxR, cy); ctx.lineTo(cx + maxR, cy); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, cy - maxR); ctx.lineTo(cx, cy + maxR); ctx.stroke();

    // Rotating radar sweep
    const ang = t * 0.95;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, maxR, -0.45, 0);
    ctx.closePath();
    ctx.fillStyle = 'rgba(229, 168, 85, 0.22)';
    ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(maxR, 0);
    ctx.strokeStyle = '#f7d89c'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();

    // Stage 0: Maritime targets + drift ellipses (RADAR-HSI)
    const rA = stage === 0 ? 1 : 0.2;
    ctx.save();
    ctx.globalAlpha = rA;
    [[0.34, 0.36, 1], [0.64, 0.42, 1], [0.58, 0.68, 0], [0.40, 0.62, 1]].forEach(([bx, by, ok], i) => {
      const px = w * bx, py = h * by;
      ctx.strokeStyle = ok ? 'rgba(74, 222, 128, 0.55)' : 'rgba(248, 113, 113, 0.6)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.ellipse(px, py, 20 + i * 2, 11, 0.4 * i, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = ok ? '#4ade80' : '#f87171';
      ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
    });
    ctx.restore();

    // Stage 1: Hyperspectral signature curves (VARNA)
    if (stage === 1 || stage === 0) {
      ctx.save();
      ctx.globalAlpha = stage === 1 ? 1 : 0.14;
      const gx = w * 0.14, gw = w * 0.72, gy = h * 0.74, gh = h * 0.42;
      // Vegetation curve with red-edge jump
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        const val = u < 0.45 ? 0.18 + Math.sin(u * 10) * 0.04 : 0.18 + 0.68 * clamp01((u - 0.45) * 4.5);
        const x = gx + u * gw, y = gy - val * gh;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // Synthetic matte proxy (flat red-edge)
      ctx.strokeStyle = '#f7d89c'; ctx.setLineDash([5, 3]); ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        const val = 0.25 + 0.06 * Math.sin(u * 8);
        const x = gx + u * gw, y = gy - val * gh;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }

    // Stage 2: Ridge line-of-sight rays & shadow cone (NETRA)
    if (stage === 2) {
      ctx.save();
      ctx.fillStyle = 'rgba(229, 168, 85, 0.14)';
      ctx.strokeStyle = '#e5a855'; ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.lineTo(w * 0.22, h * 0.56);
      ctx.lineTo(w * 0.40, h * 0.72);
      ctx.lineTo(w * 0.56, h * 0.44);
      ctx.lineTo(w * 0.76, h * 0.66);
      ctx.lineTo(w, h * 0.52);
      ctx.lineTo(w, h); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // Sensor rays from ridge peak
      const sx = w * 0.22, sy = h * 0.54;
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.55)'; ctx.lineWidth = 1.2;
      [0.36, 0.56, 0.72, 0.88].forEach(rx => {
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(w * rx, h * (rx > 0.6 ? 0.42 : 0.68)); ctx.stroke();
      });
      ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Stage 3: Clean vs spoofed navigation trajectories (DISHA)
    if (stage === 3) {
      ctx.save();
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(w * 0.12, h * 0.60);
      ctx.lineTo(w * 0.88, h * 0.60);
      ctx.stroke();
      // Abrupt step anomaly
      ctx.strokeStyle = '#f87171'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(w * 0.12, h * 0.60);
      ctx.lineTo(w * 0.48, h * 0.60);
      ctx.lineTo(w * 0.48, h * 0.34);
      ctx.lineTo(w * 0.88, h * 0.34);
      ctx.stroke();
      // Slow ramp blind spot
      ctx.strokeStyle = '#fbbf24'; ctx.setLineDash([4, 3]); ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w * 0.12, h * 0.60);
      ctx.lineTo(w * 0.88, h * 0.44);
      ctx.stroke(); ctx.setLineDash([]);
      ctx.restore();
    }

    const labels = [
      '01 · MARITIME SAR & AIS (RADAR-HSI)',
      '02 · SPECTRAL SIGNATURES (VARNA)',
      '03 · TERRAIN LINE-OF-SIGHT (NETRA)',
      '04 · SPOOFING & PNT (DISHA)'
    ];
    ctx.fillStyle = 'rgba(9, 9, 11, 0.72)';
    ctx.fillRect(14, 14, Math.min(w - 28, 300), 26);
    ctx.strokeStyle = 'rgba(229, 168, 85, 0.52)';
    ctx.strokeRect(14, 14, Math.min(w - 28, 300), 26);
    ctx.fillStyle = '#f7d89c';
    ctx.font = '600 10.5px ui-monospace, monospace';
    ctx.fillText(labels[stage], 24, 31);
  }

  function init() {
    const civilSec = document.getElementById('civil-chapter');
    const defSec = document.getElementById('defence-chapter');
    const civilC = setupCanvas(document.getElementById('civil-canvas'));
    const defC = setupCanvas(document.getElementById('defence-canvas'));
    if (!civilC && !defC) return;

    function highlightList(sec, stage) {
      if (!sec) return;
      const items = sec.querySelectorAll('.mw-step');
      items.forEach((el, i) => el.classList.toggle('is-active', i === stage));
    }

    const start = performance.now();
    function frame(now) {
      const t = reduced ? 1.2 : (now - start) / 1000;
      if (civilSec && civilC) {
        const { w, h } = civilC.resize();
        const p = reduced ? 0.12 : sectionProgress(civilSec);
        drawCivil(civilC.ctx, w, h, p, t);
        highlightList(civilSec, Math.min(3, Math.floor(p * 4)));
      }
      if (defSec && defC) {
        const { w, h } = defC.resize();
        const p = reduced ? 0.12 : sectionProgress(defSec);
        drawDefence(defC.ctx, w, h, p, t);
        highlightList(defSec, Math.min(3, Math.floor(p * 4)));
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
