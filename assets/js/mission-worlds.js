/* Single-screen HiDPI Canvas animations for Civil & Defence mission worlds.
 * Pure representative visual situations (NO figures, NO charts, NO metric dumps).
 * Auto-cycles every 5.0 s; hover/focus any project row to lock its animation.
 */
(function () {
  'use strict';

  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CYCLE_SEC = 5.0;

  function setupCanvas(canvas) {
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(260, Math.round(rect.width));
      const h = Math.max(150, Math.round(rect.height));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { w, h };
    }
    return { ctx, resize };
  }

  function bgBase(ctx, w, h, tint) {
    ctx.clearRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w * 0.5, h * 0.48, 12, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    g.addColorStop(0, tint);
    g.addColorStop(1, '#0e0e0d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function pill(ctx, text, color) {
    ctx.font = '600 9.5px ui-monospace, SFMono-Regular, monospace';
    const tw = ctx.measureText(text).width;
    ctx.fillStyle = 'rgba(16, 16, 15, 0.84)';
    ctx.fillRect(10, 10, tw + 16, 20);
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.8;
    ctx.strokeRect(10, 10, tw + 16, 20);
    ctx.fillStyle = color;
    ctx.fillText(text, 18, 23.5);
  }

  function drawCivil(ctx, w, h, stage, t) {
    bgBase(ctx, w, h, '#111820');

    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.06)';
    ctx.lineWidth = 1;
    const step = Math.max(28, w / 14);
    for (let x = 0; x < w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    if (stage === 0) {
      // VISTAR: Pond auditing — drifted map outlines snapping onto true water bodies
      const phase = reduced ? 1 : (0.5 - 0.5 * Math.cos(Math.min(1, ((t % CYCLE_SEC) / 3.2)) * Math.PI));
      const dx = 22 * (1 - phase);
      const dy = -14 * (1 - phase);
      const ponds = [
        [0.24, 0.50, 0.095, 0.14, 0.25],
        [0.50, 0.42, 0.125, 0.17, -0.18],
        [0.74, 0.60, 0.105, 0.14, 0.35],
        [0.39, 0.74, 0.075, 0.10, -0.3]
      ];
      ponds.forEach(([px, py, rx, ry, rot]) => {
        const cx = w * px, cy = h * py;
        // True water body
        ctx.fillStyle = 'rgba(56, 189, 248, 0.24)';
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.9)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(cx, cy, w * rx, h * ry, rot, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        // Audit outline snapping into registration
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = phase > 0.92 ? 'rgba(74, 222, 128, 0.9)' : 'rgba(248, 113, 113, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(cx + dx, cy + dy, w * rx, h * ry, rot, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      });
      // Soft satellite scan sweep
      const scanY = ((t * 38) % (h + 30)) - 15;
      const sg = ctx.createLinearGradient(0, scanY - 12, 0, scanY + 12);
      sg.addColorStop(0, 'rgba(125,211,252,0)');
      sg.addColorStop(0.5, 'rgba(125,211,252,0.2)');
      sg.addColorStop(1, 'rgba(125,211,252,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, scanY - 12, w, 24);
      pill(ctx, 'VISTAR · Pond auditing', '#7dd3fc');
    } else if (stage === 1) {
      // SHVAAS: InSAR interferometric phase fringes over deforming slope
      const cx = w * 0.52, cy = h * 0.54;
      for (let r = 1; r <= 8; r++) {
        const rad = r * Math.min(w, h) * 0.068 + Math.sin(t * 1.3 + r * 0.7) * 3;
        const hue = 188 + (r % 4) * 26;
        ctx.strokeStyle = `hsla(${hue}, 80%, 64%, ${0.86 - r * 0.07})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rad * 1.45, rad * 0.9, -0.22, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Subtle atmospheric drift veil
      const vx = ((t * 28) % (w + 180)) - 90;
      const vg = ctx.createRadialGradient(vx, h * 0.45, 8, vx, h * 0.45, 110);
      vg.addColorStop(0, 'rgba(216, 194, 143, 0.14)');
      vg.addColorStop(1, 'rgba(216, 194, 143, 0)');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, w, h);
      pill(ctx, 'SHVAAS · Ground deformation fringes', '#7dd3fc');
    } else if (stage === 2) {
      // LUMEN: Coarse glow resolving into urban night-time streetlamp network
      const cx = w * 0.5, cy = h * 0.54;
      const glow = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.min(w, h) * 0.48);
      glow.addColorStop(0, 'rgba(216, 194, 143, 0.18)');
      glow.addColorStop(1, 'rgba(216, 194, 143, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Street arteries
      ctx.strokeStyle = 'rgba(197, 161, 90, 0.45)';
      ctx.lineWidth = 1.4;
      const roads = [
        [0.08, 0.34, 0.92, 0.38],
        [0.06, 0.56, 0.94, 0.52],
        [0.10, 0.76, 0.90, 0.70],
        [0.26, 0.18, 0.32, 0.88],
        [0.54, 0.16, 0.50, 0.90],
        [0.78, 0.22, 0.74, 0.86]
      ];
      roads.forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath(); ctx.moveTo(w * x1, h * y1); ctx.lineTo(w * x2, h * y2); ctx.stroke();
      });
      // Pulsing streetlight nodes along corridors
      for (let i = 0; i < 18; i++) {
        const [x1, y1, x2, y2] = roads[i % roads.length];
        const u = 0.16 + ((i * 0.29) % 0.68);
        const px = w * (x1 + (x2 - x1) * u);
        const py = h * (y1 + (y2 - y1) * u);
        const r = 7 + 4 * (0.5 + 0.5 * Math.sin(t * 2.1 + i));
        const lg = ctx.createRadialGradient(px, py, 0, px, py, r * 2.2);
        lg.addColorStop(0, 'rgba(247, 216, 156, 0.95)');
        lg.addColorStop(1, 'rgba(197, 161, 90, 0)');
        ctx.fillStyle = lg;
        ctx.beginPath(); ctx.arc(px, py, r * 2.2, 0, Math.PI * 2); ctx.fill();
      }
      pill(ctx, 'LUMEN · Urban night-lighting', '#d8c28f');
    } else {
      // TRINETRA: Drifting air-quality plume across ground monitoring stations
      for (let i = 0; i < 9; i++) {
        const drift = ((t * 16 + i * 52) % (w + 140)) - 70;
        const py = h * (0.50 + Math.sin(i * 0.9 + t * 0.7) * 0.13);
        const rad = 28 + (i % 4) * 16;
        const g = ctx.createRadialGradient(drift, py, 0, drift, py, rad);
        g.addColorStop(0, 'rgba(216, 194, 143, 0.26)');
        g.addColorStop(1, 'rgba(216, 194, 143, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(drift, py, rad, 0, Math.PI * 2); ctx.fill();
      }
      // Ground stations
      [[0.22, 0.62], [0.42, 0.44], [0.60, 0.58], [0.78, 0.40], [0.52, 0.74]].forEach(([sx, sy], i) => {
        const px = w * sx, py = h * sy;
        ctx.fillStyle = '#4ade80';
        ctx.beginPath(); ctx.arc(px, py, 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.5)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(px, py, 9 + Math.sin(t * 2.4 + i) * 3.5, 0, Math.PI * 2); ctx.stroke();
      });
      pill(ctx, 'TRINETRA · Smoke plume & stations', '#7dd3fc');
    }
  }

  function drawDefence(ctx, w, h, stage, t) {
    bgBase(ctx, w, h, '#17140f');
    const cx = w * 0.5, cy = h * 0.54;
    const maxR = Math.min(w, h) * 0.42;

    if (stage === 0) {
      // RADAR-HSI: Classic rotating maritime radar sweep & vessel blips
      ctx.strokeStyle = 'rgba(197, 161, 90, 0.24)';
      ctx.lineWidth = 1;
      [0.32, 0.64, 1.0].forEach(f => {
        ctx.beginPath(); ctx.arc(cx, cy, maxR * f, 0, Math.PI * 2); ctx.stroke();
      });
      ctx.beginPath(); ctx.moveTo(cx - maxR, cy); ctx.lineTo(cx + maxR, cy); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx, cy - maxR); ctx.lineTo(cx, cy + maxR); ctx.stroke();

      const angle = (t * 1.05) % (Math.PI * 2);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, maxR, -0.5, 0); ctx.closePath();
      ctx.fillStyle = 'rgba(197, 161, 90, 0.24)'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(maxR, 0);
      ctx.strokeStyle = '#d8c28f'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.restore();

      // Vessel blips inside subtle CFAR guard rings (green = AIS match, red = dark vessel)
      [[0.34, 0.38, true], [0.64, 0.42, true], [0.58, 0.72, false], [0.39, 0.67, true], [0.70, 0.64, false]].forEach(([bx, by, matched], i) => {
        const px = w * bx, py = h * by;
        const pulse = 0.55 + 0.45 * Math.sin(t * 3 + i * 1.4);
        ctx.strokeStyle = matched ? `rgba(74, 222, 128, ${0.42 * pulse})` : `rgba(248, 113, 113, ${0.55 * pulse})`;
        ctx.setLineDash([3, 2]);
        ctx.beginPath(); ctx.arc(px, py, 12 + pulse * 3, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = matched ? '#4ade80' : '#f87171';
        ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
      });
      pill(ctx, 'RADAR-HSI · Maritime radar sweep', '#d8c28f');
    } else if (stage === 1) {
      // VARNA: Spectral reflectance curves with sweeping wavelength probe & shadow veil
      const gx = w * 0.10, gw = w * 0.80, gy = h * 0.82, gh = h * 0.48;
      // Moving shadow band
      const sx = gx + ((t * 42) % (gw * 0.85));
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.fillRect(sx, gy - gh - 12, gw * 0.18, gh + 18);

      // Background clutter spectrum
      ctx.strokeStyle = 'rgba(216, 194, 143, 0.78)';
      ctx.setLineDash([5, 3]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const x = gx + u * gw;
        const y = gy - (0.28 + 0.08 * Math.sin(u * 9 + t * 0.6)) * gh;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.setLineDash([]);

      // Target spectral signature
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const step = u < 0.42 ? 0.18 : 0.18 + 0.70 / (1 + Math.exp(-(u - 0.50) * 18));
        const x = gx + u * gw;
        const y = gy - (step + 0.03 * Math.sin(u * 14)) * gh;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Scanning wavelength probe line
      const px = gx + ((t * 58) % gw);
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(px, gy - gh - 10); ctx.lineTo(px, gy + 4); ctx.stroke();
      pill(ctx, 'VARNA · Spectral signature under shadow', '#d8c28f');
    } else if (stage === 2) {
      // NETRA: Mountain ridge line-of-sight rays vs occluded shadow zones
      const gy = h - 10;
      // Terrain silhouette
      ctx.fillStyle = 'rgba(197, 161, 90, 0.16)';
      ctx.strokeStyle = '#c5a15a';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w * 0.18, h * 0.54);
      ctx.lineTo(w * 0.34, h * 0.72);
      ctx.lineTo(w * 0.50, h * 0.42);
      ctx.lineTo(w * 0.68, h * 0.70);
      ctx.lineTo(w * 0.84, h * 0.50);
      ctx.lineTo(w, h * 0.64);
      ctx.lineTo(w, gy);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      // Sensor on ridge shoulder
      const sx = w * 0.50, sy = h * 0.40;
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.8);
      // Visible sightlines
      ctx.strokeStyle = `rgba(74, 222, 128, ${0.42 + 0.25 * pulse})`;
      ctx.lineWidth = 1.4;
      [[0.08, 0.50], [0.24, 0.46], [0.76, 0.44], [0.92, 0.52]].forEach(([rx, ry]) => {
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(w * rx, h * ry); ctx.stroke();
      });
      // Blocked valley dead-zones
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.55)';
      ctx.setLineDash([4, 3]);
      [[0.34, 0.80], [0.68, 0.80]].forEach(([rx, ry]) => {
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(w * rx, h * ry); ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.fillStyle = '#4ade80';
      ctx.beginPath(); ctx.arc(sx, sy, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.45)';
      ctx.beginPath(); ctx.arc(sx, sy, 11 + pulse * 5, 0, Math.PI * 2); ctx.stroke();
      pill(ctx, 'NETRA · Ridge line-of-sight & blind zones', '#d8c28f');
    } else {
      // DISHA: True trajectory vs diverging spoofed GNSS track
      const u = (t % CYCLE_SEC) / CYCLE_SEC;
      // True track (green solid)
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(w * 0.08, h * 0.66);
      ctx.bezierCurveTo(w * 0.34, h * 0.62, w * 0.62, h * 0.60, w * 0.92, h * 0.56);
      ctx.stroke();

      // Diverging spoofed track (amber/red dashed)
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.88)';
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(w * 0.34, h * 0.63);
      ctx.bezierCurveTo(w * 0.54, h * 0.56, w * 0.72, h * 0.42, w * 0.90, h * 0.30);
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving vehicle marker on true track & phantom spoofed marker
      const tx = w * (0.08 + u * 0.84);
      const ty = h * (0.66 - u * 0.10);
      ctx.fillStyle = '#4ade80';
      ctx.beginPath(); ctx.arc(tx, ty, 4.5, 0, Math.PI * 2); ctx.fill();
      if (u > 0.31) {
        const s = (u - 0.31) / 0.69;
        const fx = w * (0.34 + s * 0.56);
        const fy = h * (0.63 - s * 0.33);
        ctx.fillStyle = '#f87171';
        ctx.beginPath(); ctx.arc(fx, fy, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(248, 113, 113, 0.45)';
        ctx.beginPath(); ctx.arc(fx, fy, 10 + Math.sin(t * 4) * 3, 0, Math.PI * 2); ctx.stroke();
      }
      pill(ctx, 'DISHA · GNSS spoofing drift', '#d8c28f');
    }
  }

  function init() {
    const trioDefs = [
      {
        sec: document.getElementById('civil-eo-chapter'),
        canvas: setupCanvas(document.getElementById('civil-eo-canvas')),
        draws: [
          (ctx, w, h, t) => drawCivil(ctx, w, h, 0, t),    // VISTAR ★
          (ctx, w, h, t) => drawCivil(ctx, w, h, 1, t),    // SHVAAS
        ],
        lock: null,
      },
      {
        sec: document.getElementById('defence-isr-chapter'),
        canvas: setupCanvas(document.getElementById('defence-isr-canvas')),
        draws: [
          (ctx, w, h, t) => drawDefence(ctx, w, h, 0, t),  // RADAR-HSI ★
          (ctx, w, h, t) => drawDefence(ctx, w, h, 1, t),  // VARNA
        ],
        lock: null,
      },
      {
        sec: document.getElementById('climate-qa-chapter'),
        canvas: setupCanvas(document.getElementById('climate-qa-canvas')),
        draws: [
          (ctx, w, h, t) => drawCivil(ctx, w, h, 3, t),    // TRINETRA ★
          (ctx, w, h, t) => drawDefence(ctx, w, h, 3, t),  // DISHA
        ],
        lock: null,
      },
    ].filter(d => d.sec && d.canvas);

    function bindSteps(sec, setLock) {
      if (!sec) return;
      sec.querySelectorAll('.mw-step').forEach((el, i) => {
        el.addEventListener('mouseenter', () => setLock(i));
        el.addEventListener('focusin', () => setLock(i));
        el.addEventListener('mouseleave', () => setLock(null));
        el.addEventListener('focusout', () => setLock(null));
      });
    }

    function highlightList(sec, stage) {
      if (!sec) return;
      sec.querySelectorAll('.mw-step').forEach((el, i) => el.classList.toggle('is-active', i === stage));
    }

    if (trioDefs.length > 0) {
      trioDefs.forEach(d => bindSteps(d.sec, v => { d.lock = v; }));
      const start = performance.now();
      function drawOnce(now) {
        const t = reduced ? 1.2 : (now - start) / 1000;
        const autoStage = reduced ? 0 : Math.floor(t / CYCLE_SEC) % 2;
        trioDefs.forEach(d => {
          const st = d.lock !== null ? d.lock : autoStage;
          try {
            const { w, h } = d.canvas.resize();
            d.draws[st](d.canvas.ctx, w, h, t);
          } catch (err) {
            if (window.console) console.error('mission-worlds draw error:', err);
          }
          highlightList(d.sec, st);
        });
      }
      function frameTrio(now) {
        drawOnce(now);
        if (!reduced) requestAnimationFrame(frameTrio);
      }
      drawOnce(start);
      if (!reduced) {
        requestAnimationFrame(frameTrio);
      }
      window.addEventListener('resize', () => drawOnce(performance.now()), { passive: true });
      return;
    }

    // Legacy 2x4 fallback
    const civilSec = document.getElementById('civil-chapter');
    const defSec = document.getElementById('defence-chapter');
    const civilC = setupCanvas(document.getElementById('civil-canvas'));
    const defC = setupCanvas(document.getElementById('defence-canvas'));
    if (!civilC && !defC) return;

    let civilLock = null;
    let defLock = null;
    bindSteps(civilSec, v => { civilLock = v; });
    bindSteps(defSec, v => { defLock = v; });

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
