/* Single-screen HiDPI Canvas visualisations reflecting REAL methods & canonical
 * results for each of the 8 Civil & Defence projects. Nothing decorative/fake.
 * Auto-cycles every 5.0 s; hover/focus any project row to lock its visual.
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
    const g = ctx.createRadialGradient(w * 0.5, h * 0.45, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    g.addColorStop(0, tint);
    g.addColorStop(1, '#0e0e0d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }

  function header(ctx, w, text, sub, color) {
    ctx.fillStyle = 'rgba(16, 16, 15, 0.88)';
    ctx.fillRect(8, 8, w - 16, 20);
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.9;
    ctx.strokeRect(8, 8, w - 16, 20);
    ctx.fillStyle = color;
    ctx.font = '600 9.5px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(text, 15, 21.5);
    if (sub) {
      ctx.fillStyle = 'rgba(218, 218, 222, 0.72)';
      ctx.textAlign = 'right';
      ctx.fillText(sub, w - 15, 21.5);
      ctx.textAlign = 'left';
    }
  }

  function hbar(ctx, x, y, maxW, h, frac, color, label, valText) {
    ctx.fillStyle = 'rgba(218, 218, 222, 0.86)';
    ctx.font = '500 9.5px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(label, x, y + h - 2);
    const bx = x + 102;
    const bw = Math.max(30, maxW - 102 - 66);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(bx, y + 1, bw, h - 2);
    ctx.fillStyle = color;
    ctx.fillRect(bx, y + 1, Math.max(2, bw * Math.min(1, Math.max(0, frac))), h - 2);
    ctx.fillStyle = color;
    ctx.fillText(valText, bx + bw + 6, y + h - 2);
  }

  function drawCivil(ctx, w, h, stage, t) {
    bgBase(ctx, w, h, '#121820');
    const padX = 14;
    const innerW = w - padX * 2;

    if (stage === 0) {
      // VISTAR: Real 56 m RPC shift (+22 E, -53 N m) -> 2D FFT fix -> AP@50 jump
      header(ctx, w, 'VISTAR · 56 m RPC FIX', '37 TEST TILES · 44 PONDS', '#7dd3fc');
      const align = reduced ? 1 : (0.5 - 0.5 * Math.cos(Math.min(1, ((t % CYCLE_SEC) / 3.2)) * Math.PI));
      const sx = 22 * (1 - align) * 0.7;
      const sy = -53 * (1 - align) * 0.36;

      // Left schematic: true vs unaligned polygons
      const lx = w * 0.25, ly = h * 0.59;
      ctx.strokeStyle = 'rgba(125,211,252,0.14)';
      ctx.lineWidth = 0.8;
      for (let gx = -56; gx <= 56; gx += 28) {
        ctx.beginPath(); ctx.moveTo(lx + gx, ly - 44); ctx.lineTo(lx + gx, ly + 44); ctx.stroke();
      }
      const ponds = [[-22, -12, 22, 13], [16, 12, 20, 11], [-18, 22, 13, 8]];
      ponds.forEach(([ox, oy, rx, ry]) => {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.ellipse(lx + ox, ly + oy, rx, ry, 0.2, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
        ctx.setLineDash([3, 2]);
        ctx.strokeStyle = align > 0.9 ? 'rgba(74,222,128,0.85)' : 'rgba(248,113,113,0.85)';
        ctx.beginPath(); ctx.ellipse(lx + ox + sx, ly + oy + sy, rx, ry, 0.2, 0, Math.PI * 2);
        ctx.stroke(); ctx.setLineDash([]);
      });
      ctx.fillStyle = '#d8c28f';
      ctx.font = '600 9px ui-monospace, monospace';
      ctx.fillText(align > 0.9 ? 'FFT aligned (0 m)' : '+22 E, −53 N m offset', lx - 54, h - 12);

      // Right: real AP@50 progression
      const rx = w * 0.48, rw = w - rx - 14;
      ctx.fillStyle = 'rgba(218,218,222,0.68)';
      ctx.font = '600 9px ui-monospace, monospace';
      ctx.fillText('AP@50 PROGRESSION (REAL EO)', rx, 52);
      hbar(ctx, rx, 64, rw, 15, 0.1058 / 0.45, '#f87171', 'Unaligned YOLO', '0.1058');
      hbar(ctx, rx, 86, rw, 15, 0.2360 / 0.45, '#9ca3af', 'NDWI baseline', '0.2360');
      hbar(ctx, rx, 108, rw, 15, 0.2561 / 0.45, '#fbbf24', '+56 m RPC fix', '0.2561');
      hbar(ctx, rx, 130, rw, 15, 0.3834 / 0.45, '#4ade80', 'EO-safe 512 px', '0.3834');
    } else if (stage === 1) {
      // SHVAAS: Real 3-AOI NISAR vs MintPy 1.6.4 RMS comparison
      header(ctx, w, 'SHVAAS · NISAR vs MINTPY 1.6.4', 'REAL SAR · NO GNSS', '#7dd3fc');
      const by = 46;
      const maxMm = 34;
      const rows = [
        ['Langtang (steep)', 21.62, 13.13, '−39.3%', '#4ade80'],
        ['Joshimath (slope)', 14.53, 15.68, '+7.9%', '#f87171'],
        ['Delhi-NCR (flat)', 29.93, 31.99, '+6.9%', '#f87171']
      ];
      const barX = padX + 114;
      const barMax = w - barX - 66;
      rows.forEach(([name, mp, pinn, delta, dCol], idx) => {
        const y = by + idx * 38;
        ctx.fillStyle = 'rgba(228,228,231,0.9)';
        ctx.font = '600 9.5px ui-monospace, monospace';
        ctx.fillText(name, padX, y + 18);
        // MintPy bar
        ctx.fillStyle = 'rgba(156,163,175,0.65)';
        ctx.fillRect(barX, y + 4, barMax * (mp / maxMm), 9);
        // PINN bar
        ctx.fillStyle = dCol;
        ctx.fillRect(barX, y + 16, barMax * (pinn / maxMm), 9);
        ctx.font = '600 9.5px ui-monospace, monospace';
        ctx.fillText(delta, barX + barMax + 8, y + 20);
      });
      ctx.fillStyle = 'rgba(156,163,175,0.85)';
      ctx.font = '500 9px ui-monospace, monospace';
      ctx.fillText('■ MintPy RMS (mm)   ', padX, h - 13);
      ctx.fillStyle = '#4ade80';
      ctx.fillText('■ PINN wins steep   ', padX + 112, h - 13);
      ctx.fillStyle = '#f87171';
      ctx.fillText('■ MintPy wins (+7–8%)', padX + 228, h - 13);
    } else if (stage === 2) {
      // LUMEN: Radiance-conserving 460 m -> 24 m -> 4.8 m cascade
      header(ctx, w, 'LUMEN · FLUX-CONSERVING CASCADE', 'PROXY · NO 4.8 m GT', '#d8c28f');
      const boxes = [
        { x: w * 0.08, s: 76, res: 'VIIRS 460 m', sub: '1 px input', cells: 1 },
        { x: w * 0.40, s: 76, res: 'LISS-3 24 m', sub: '0.34% err', cells: 4 },
        { x: w * 0.72, s: 76, res: 'LISS-4 4.8 m', sub: '39.1× road', cells: 8 }
      ];
      const by = h * 0.34;
      boxes.forEach((b, bi) => {
        ctx.strokeStyle = bi === 2 ? '#d8c28f' : '#7dd3fc';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(b.x, by, b.s, b.s);
        const cs = b.s / b.cells;
        for (let r = 0; r < b.cells; r++) {
          for (let c = 0; c < b.cells; c++) {
            const road = bi === 2 ? ((r === 3 || r === 4 || c === 3) ? 0.85 : 0.1) : bi === 1 ? ((r + c === 3 || c === 1) ? 0.65 : 0.18) : 0.42;
            const pulse = bi === 2 ? 0.92 + 0.08 * Math.sin(t * 2 + r) : 1;
            ctx.fillStyle = `rgba(216,194,143,${(road * pulse).toFixed(2)})`;
            ctx.fillRect(b.x + c * cs + 0.6, by + r * cs + 0.6, cs - 1.2, cs - 1.2);
          }
        }
        ctx.fillStyle = '#f4f4f5';
        ctx.font = '600 9.5px ui-monospace, monospace';
        ctx.fillText(b.res, b.x, by + b.s + 14);
        ctx.fillStyle = 'rgba(216,194,143,0.82)';
        ctx.font = '500 8.5px ui-monospace, monospace';
        ctx.fillText(b.sub, b.x, by + b.s + 26);
        if (bi < 2) {
          ctx.fillStyle = '#d8c28f';
          ctx.font = '600 14px ui-monospace, monospace';
          ctx.fillText('→', b.x + b.s + 16, by + b.s / 2 + 5);
        }
      });
      ctx.fillStyle = 'rgba(218,218,222,0.75)';
      ctx.font = '500 8.8px ui-monospace, monospace';
      ctx.fillText('Block flux conserved: 0.000013% err · 6,755 QField road segments', padX, h - 10);
    } else {
      // TRINETRA: Matched 25-feature OOD 2025 (HistGBR wins MAE; Hard-Mono PINN 0% violations)
      header(ctx, w, 'TRINETRA · 4.68M CPCB RECORDS', 'OOD 2025 · REAL GT', '#7dd3fc');
      ctx.fillStyle = 'rgba(218,218,222,0.72)';
      ctx.font = '600 9px ui-monospace, monospace';
      ctx.fillText('MATCHED MAE (µg/m³, LOWER IS BETTER)', padX, 46);
      hbar(ctx, padX, 54, innerW, 13, 29.99 / 36, '#4ade80', 'HistGBR (best)', '29.99');
      hbar(ctx, padX, 71, innerW, 13, 31.37 / 36, '#7dd3fc', 'PINN (λ=5)', '31.37');
      hbar(ctx, padX, 88, innerW, 13, 31.83 / 36, '#fbbf24', 'Unconstr. MLP', '31.83');

      ctx.fillStyle = 'rgba(218,218,222,0.72)';
      ctx.font = '600 9px ui-monospace, monospace';
      ctx.fillText('WIND-DILUTION VIOLATIONS (LOWER IS BETTER)', padX, 118);
      hbar(ctx, padX, 124, innerW, 13, 9.03 / 20, '#fbbf24', 'HistGBR', '9.03%');
      hbar(ctx, padX, 141, innerW, 13, 0.02, '#4ade80', 'Hard-Mono PINN', '0.00%');
    }
  }

  function drawDefence(ctx, w, h, stage, t) {
    bgBase(ctx, w, h, '#17140f');
    const padX = 14;
    const innerW = w - padX * 2;

    if (stage === 0) {
      // RADAR-HSI: Local CA-CFAR cell/guard window on xView3 5-swath sea clutter + AIS triage
      header(ctx, w, 'RADAR-HSI · xVIEW3 CFAR + AIS', '5 SWATHS · F1 0.549', '#d8c28f');
      const cx = w * 0.28, cy = h * 0.57;
      // Outer reference ring, guard ring, bright CUT target
      ctx.strokeStyle = 'rgba(197,161,90,0.45)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx - 46, cy - 36, 92, 72);
      ctx.strokeStyle = 'rgba(248,113,113,0.7)';
      ctx.setLineDash([3, 2]);
      ctx.strokeRect(cx - 22, cy - 18, 44, 36);
      ctx.setLineDash([]);
      const pulse = 5 + Math.sin(t * 2.5) * 1.4;
      ctx.fillStyle = '#4ade80';
      ctx.beginPath(); ctx.arc(cx, cy, pulse, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(218,218,222,0.78)';
      ctx.font = '500 8.5px ui-monospace, monospace';
      ctx.fillText('CUT · Ref. clutter', cx - 44, h - 12);

      // Right: real benchmark numbers
      const rx = w * 0.50, rw = w - rx - 14;
      ctx.fillStyle = 'rgba(218,218,222,0.72)';
      ctx.font = '600 9px ui-monospace, monospace';
      ctx.fillText('EXTERNAL GT BENCHMARK (xVIEW3)', rx, 52);
      hbar(ctx, rx, 66, rw, 15, 0.549, '#4ade80', '5-swath F1', '0.549');
      hbar(ctx, rx, 89, rw, 15, 0.450, '#d8c28f', '1-swath F1', '0.450');
      ctx.fillStyle = 'rgba(218,218,222,0.75)';
      ctx.font = '500 9px ui-monospace, monospace';
      ctx.fillText('n = 293 vessels · 8,389 km²', rx, 126);
      ctx.fillText('0.92 FA/100 km² · AIS triage', rx, 142);
    } else if (stage === 1) {
      // VARNA: 14 US real scenes (AUC vs Pd@1%) + synthetic shadow drop
      header(ctx, w, 'VARNA · 14 REAL US SCENES', 'AUC vs Pd@1% FA', '#d8c28f');
      hbar(ctx, padX, 44, innerW, 13, 0.454, '#7dd3fc', 'Global RX Pd@1%', '0.454 (AUC .96)');
      hbar(ctx, padX, 63, innerW, 13, 0.6535, '#4ade80', 'CEM Pd@1% (full)', '0.654 (AUC .88)');
      hbar(ctx, padX, 82, innerW, 13, 0.9117, '#d8c28f', 'CEM 8× band cut', '0.912 AUC');

      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.beginPath(); ctx.moveTo(padX, 108); ctx.lineTo(w - padX, 108); ctx.stroke();
      ctx.fillStyle = 'rgba(216,194,143,0.85)';
      ctx.font = '600 9px ui-monospace, monospace';
      ctx.fillText('SYNTHETIC INDIAN SHADOW DROP (1.0× → 0.25×)', padX, 124);
      hbar(ctx, padX, 131, innerW, 12, 0.238 / 0.28, '#f87171', 'CEM drop', '−0.238 AUC');
      hbar(ctx, padX, 147, innerW, 12, 0.008, '#4ade80', 'DualHead drop', '−0.003 AUC');
    } else if (stage === 2) {
      // NETRA: CartoDEM 30 m crest shadow vs shoulder siting + 4-regime coverage
      header(ctx, w, 'NETRA · CartoDEM 30 m SITING', 'SIM. COVERAGE · 4 REGIMES', '#d8c28f');
      // Ridge cross-section
      const gx = padX, gw = w * 0.46, gy = h - 22;
      ctx.fillStyle = 'rgba(197,161,90,0.15)';
      ctx.strokeStyle = '#c5a15a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + gw * 0.22, gy - 68);
      ctx.lineTo(gx + gw * 0.36, gy - 48);
      ctx.lineTo(gx + gw * 0.56, gy - 84);
      ctx.lineTo(gx + gw * 0.78, gy - 36);
      ctx.lineTo(gx + gw, gy - 54);
      ctx.lineTo(gx + gw, gy);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Peak dead zone vs shoulder LOS ray
      const sx = gx + gw * 0.56, sy = gy - 86;
      ctx.strokeStyle = 'rgba(74,222,128,0.65)';
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(gx + gw * 0.96, gy - 58); ctx.stroke();
      ctx.strokeStyle = 'rgba(248,113,113,0.65)';
      ctx.setLineDash([3, 2]);
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(gx + gw * 0.78, gy - 12); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#4ade80'; ctx.beginPath(); ctx.arc(sx, sy, 3.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(248,113,113,0.85)';
      ctx.font = '500 8.5px ui-monospace, monospace';
      ctx.fillText('Dead-zone trap', gx + 4, h - 8);

      const rx = w * 0.52, rw = w - rx - 14;
      hbar(ctx, rx, 50, rw, 14, 0.979, '#4ade80', 'Jaisalmer', '97.9%');
      hbar(ctx, rx, 72, rw, 14, 0.597, '#7dd3fc', 'Vizag coast', '59.7%');
      hbar(ctx, rx, 94, rw, 14, 0.475, '#d8c28f', 'Ladakh', '47.5%');
      hbar(ctx, rx, 116, rw, 14, 0.238, '#fbbf24', 'Arunachal', '23.8%');
      ctx.fillStyle = 'rgba(218,218,222,0.72)';
      ctx.font = '500 8.5px ui-monospace, monospace';
      ctx.fillText('Alpine greedy tie: +0.00 pp', rx, h - 10);
    } else {
      // DISHA: Real comma2k19 replay -> Clean vs Step spoof vs Slow ramp blind spot
      header(ctx, w, 'DISHA · comma2k19 REPLAY', '10-Hz GNSS + 104-Hz IMU', '#d8c28f');
      const gx = padX, gw = innerW, gy = h - 38, gh = h - 82;
      // Axis baseline
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + gw, gy); ctx.stroke();
      // CUSUM threshold dashed line
      const thY = gy - gh * 0.46;
      ctx.strokeStyle = 'rgba(216,194,143,0.55)';
      ctx.setLineDash([4, 3]);
      ctx.beginPath(); ctx.moveTo(gx, thY); ctx.lineTo(gx + gw, thY); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#d8c28f';
      ctx.font = '500 8.5px ui-monospace, monospace';
      ctx.fillText('4-axis CUSUM gate', gx + gw - 98, thY - 4);

      // Clean (green flat)
      ctx.strokeStyle = '#4ade80'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(gx, gy - 8); ctx.lineTo(gx + gw * 0.34, gy - 9); ctx.stroke();
      // Step spoof (red jump -> 100% TPR, 0.0 s TTA)
      ctx.strokeStyle = '#f87171'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx + gw * 0.34, gy - 9);
      ctx.lineTo(gx + gw * 0.42, gy - 9);
      ctx.lineTo(gx + gw * 0.42, gy - gh * 0.86);
      ctx.lineTo(gx + gw * 0.68, gy - gh * 0.86);
      ctx.stroke();
      // Slow ramp (amber creep below gate)
      ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2; ctx.setLineDash([4, 2]);
      ctx.beginPath();
      ctx.moveTo(gx + gw * 0.68, gy - 10);
      ctx.lineTo(gx + gw, gy - gh * 0.41);
      ctx.stroke(); ctx.setLineDash([]);

      ctx.font = '600 8.8px ui-monospace, monospace';
      ctx.fillStyle = '#4ade80'; ctx.fillText('Clean: 1.71 m', gx, h - 18);
      ctx.fillStyle = '#f87171'; ctx.fillText('Step: 100% TPR', gx + gw * 0.36, h - 18);
      ctx.fillStyle = '#fbbf24'; ctx.fillText('Ramp: blind spot', gx + gw * 0.70, h - 18);
    }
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
      sec.querySelectorAll('.mw-step').forEach((el, i) => {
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
