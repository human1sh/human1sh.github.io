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
      // VISTAR v3.0: TDI destriping + non-integer PAN↔MX snap + razor-sharp Kurnool PV rows
      const sweep = reduced ? 0.88 : (0.14 + 0.72 * (0.5 - 0.5 * Math.cos(((t % CYCLE_SEC) / CYCLE_SEC) * Math.PI * 2)));
      const divX = w * sweep;
      const snapP = reduced ? 1 : Math.min(1, sweep / 0.78);
      const driftX = 11 * (1 - snapP);
      const driftY = -7 * (1 - snapP);

      // Left (Raw striped & slightly blurred LR PV rows)
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, divX, h);
      ctx.clip();
      const rowStep = Math.max(10, h * 0.085);
      for (let y = h * 0.16; y < h * 0.9; y += rowStep) {
        ctx.fillStyle = 'rgba(74, 222, 128, 0.10)';
        ctx.fillRect(w * 0.08, y, w * 0.84, rowStep * 0.55);
      }
      // Vertical TDI detector-column stripes (C2E 1.53x signature)
      for (let x = 0; x < w; x += 6) {
        const s = 0.05 + 0.09 * Math.abs(Math.sin(x * 0.43 + 1.1));
        ctx.fillStyle = (Math.floor(x / 6) % 2 === 0) ? `rgba(248, 113, 113, ${s})` : `rgba(255, 255, 255, ${s * 0.55})`;
        ctx.fillRect(x, 0, 2.5, h);
      }
      // Drifted red/cyan PAN↔MX registration corner boxes
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(w * 0.16 + driftX, h * 0.25 + driftY, w * 0.24, h * 0.26);
      ctx.setLineDash([]);
      ctx.restore();

      // Right (Destriped, aligned, fused 0.60 m PV solar-panel rows + crisp shadows)
      ctx.save();
      ctx.beginPath();
      ctx.rect(divX, 0, w - divX, h);
      ctx.clip();
      for (let y = h * 0.16; y < h * 0.9; y += rowStep) {
        // Cast shadow strip
        ctx.fillStyle = 'rgba(5, 8, 14, 0.58)';
        ctx.fillRect(w * 0.08, y + rowStep * 0.50, w * 0.84, rowStep * 0.26);
        // Crisp fused PV table row
        ctx.fillStyle = 'rgba(74, 222, 128, 0.42)';
        ctx.fillRect(w * 0.08, y, w * 0.84, rowStep * 0.44);
        ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
        ctx.fillRect(w * 0.08, y, w * 0.84, 1.4);
      }
      // Central access road break
      ctx.fillStyle = 'rgba(212, 149, 58, 0.24)';
      ctx.fillRect(w * 0.49, h * 0.14, w * 0.032, h * 0.78);
      // Locked green alignment frame
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(w * 0.16, h * 0.25, w * 0.24, h * 0.26);
      // Corner MTF(f) roll-off mini sparkline
      const mx0 = w * 0.69, my0 = h * 0.72, mw0 = w * 0.25, mh0 = h * 0.19;
      ctx.fillStyle = 'rgba(11, 11, 14, 0.82)';
      ctx.strokeStyle = 'rgba(212, 149, 58, 0.45)';
      ctx.lineWidth = 1;
      ctx.fillRect(mx0, my0, mw0, mh0);
      ctx.strokeRect(mx0, my0, mw0, mh0);
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const f = i / 16;
        const mtf = Math.exp(-3.2 * f * f);
        const px = mx0 + 6 + f * (mw0 - 12);
        const py = my0 + mh0 - 5 - mtf * (mh0 - 10);
        i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();

      // Glowing Wiener/fusion divider beam
      const bg = ctx.createLinearGradient(divX - 18, 0, divX + 18, 0);
      bg.addColorStop(0, 'rgba(212, 149, 58, 0)');
      bg.addColorStop(0.5, 'rgba(212, 149, 58, 0.38)');
      bg.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx.fillStyle = bg;
      ctx.fillRect(divX - 18, 0, 36, h);
      ctx.strokeStyle = '#f5c36a';
      ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(divX, 0); ctx.lineTo(divX, h); ctx.stroke();

      pill(ctx, 'VISTAR v3.0 · MTF & Fusion', '#f5c36a');
    } else if (stage === 1) {
      // SHVAAS: Wrapped-phase InSAR interferogram, topographic contours & persistent scatterers
      const cx = w * 0.50, cy = h * 0.56;
      const baseUnit = Math.min(w, h) * 0.056;
      // Subtle terrain elevation contours
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.09)';
      ctx.lineWidth = 1;
      for (let c = 1; c <= 5; c++) {
        ctx.beginPath();
        ctx.ellipse(w * 0.46, h * 0.52, w * (0.14 + c * 0.085), h * (0.10 + c * 0.072), 0.16, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Smooth breathing wrapped-phase interferometric fringes (filled bands + crisp phase edges)
      const phaseDrift = (t * 0.55) % 1;
      const fringeCols = ['#0ea5e9', '#22d3ee', '#34d399', '#fbbf24', '#f97316', '#38bdf8'];
      for (let r = 8; r >= 1; r--) {
        const rad = (r + phaseDrift * 0.85) * baseUnit;
        const rx = rad * 1.62;
        const ry = rad * 0.96;
        const col = fringeCols[r % fringeCols.length];
        ctx.fillStyle = `${col}1c`;
        ctx.strokeStyle = col;
        ctx.globalAlpha = Math.max(0.24, 0.88 - r * 0.075);
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, -0.22, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Sweeping orbital L-band LOS beam
      const bx = w * (0.12 + 0.76 * (0.5 + 0.5 * Math.sin(t * 0.52)));
      const bgBeam = ctx.createLinearGradient(bx, 0, cx, cy);
      bgBeam.addColorStop(0, 'rgba(125, 211, 252, 0.30)');
      bgBeam.addColorStop(1, 'rgba(125, 211, 252, 0.02)');
      ctx.fillStyle = bgBeam;
      ctx.beginPath();
      ctx.moveTo(bx - 12, 0); ctx.lineTo(bx + 12, 0);
      ctx.lineTo(cx + 36, cy + 12); ctx.lineTo(cx - 36, cy - 12);
      ctx.closePath();
      ctx.fill();
      // Persistent Scatterer (PS) monitoring points
      [[0.36, 0.50, true], [0.50, 0.56, false], [0.60, 0.52, true], [0.46, 0.65, false], [0.67, 0.61, true]].forEach(([sx, sy, stable], i) => {
        const px = w * sx, py = h * sy;
        const pulse = 0.5 + 0.5 * Math.sin(t * 2.8 + i * 1.1);
        ctx.strokeStyle = stable ? `rgba(74, 222, 128, ${0.35 + 0.35 * pulse})` : `rgba(248, 113, 113, ${0.42 + 0.38 * pulse})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(px, py, 8 + pulse * 5, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = stable ? '#4ade80' : '#f87171';
        ctx.beginPath(); ctx.arc(px, py, 3.2, 0, Math.PI * 2); ctx.fill();
      });
      pill(ctx, 'SHVAAS · NISAR InSAR fringes & PS nodes', '#7dd3fc');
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
      // VARNA: Hyperspectral datacube prism & glowing VNIR+SWIR ELMM unmixing curves
      const gx = w * 0.08, gw = w * 0.84, gy = h * 0.84, gh = h * 0.40;
      // Stacked spectral band slices (datacube hint across upper region)
      const bandCols = ['#38bdf8', '#22d3ee', '#34d399', '#a3e635', '#facc15', '#fb923c', '#f87171'];
      const scanU = (t * 0.24) % 1;
      const activeBand = Math.floor(scanU * bandCols.length);
      bandCols.forEach((col, i) => {
        const bx = gx + i * (gw / (bandCols.length + 0.4)) + 6;
        const by = h * 0.20 + (i % 2) * 3;
        const isAct = i === activeBand;
        ctx.fillStyle = isAct ? `${col}3d` : `${col}18`;
        ctx.strokeStyle = isAct ? col : `${col}66`;
        ctx.lineWidth = isAct ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(bx, by + 18);
        ctx.lineTo(bx + 18, by);
        ctx.lineTo(bx + gw * 0.105, by);
        ctx.lineTo(bx + gw * 0.105 - 18, by + 18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      // Soft-edged moving shadow veil
      const sx = gx + scanU * (gw * 0.82);
      const sg = ctx.createLinearGradient(sx - 20, 0, sx + gw * 0.24 + 20, 0);
      sg.addColorStop(0, 'rgba(0,0,0,0)');
      sg.addColorStop(0.28, 'rgba(0,0,0,0.44)');
      sg.addColorStop(0.72, 'rgba(0,0,0,0.44)');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(gx, gy - gh - 14, gw, gh + 20);
      // Baseline axis ticks
      ctx.strokeStyle = 'rgba(216, 194, 143, 0.20)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + gw, gy); ctx.stroke();
      // Background clutter spectrum
      ctx.strokeStyle = 'rgba(216, 194, 143, 0.65)';
      ctx.setLineDash([5, 3]);
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      for (let i = 0; i <= 56; i++) {
        const u = i / 56;
        const y = gy - (0.24 + 0.08 * Math.sin(u * 10 + t * 0.7)) * gh;
        if (i === 0) ctx.moveTo(gx + u * gw, y); else ctx.lineTo(gx + u * gw, y);
      }
      ctx.stroke(); ctx.setLineDash([]);
      // Unmixed ELMM target spectrum with luminous fill
      ctx.beginPath();
      for (let i = 0; i <= 56; i++) {
        const u = i / 56;
        const edge = 0.16 + 0.72 / (1 + Math.exp(-(u - 0.44) * 16)) - 0.22 * Math.exp(-Math.pow((u - 0.76) / 0.07, 2));
        const y = gy - (edge + 0.025 * Math.sin(u * 16)) * gh;
        if (i === 0) ctx.moveTo(gx + u * gw, y); else ctx.lineTo(gx + u * gw, y);
      }
      ctx.strokeStyle = '#4ade80';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.lineTo(gx + gw, gy); ctx.lineTo(gx, gy); ctx.closePath();
      const fg = ctx.createLinearGradient(0, gy - gh, 0, gy);
      fg.addColorStop(0, 'rgba(74, 222, 128, 0.22)');
      fg.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = fg; ctx.fill();
      // Glowing wavelength probe dot riding the spectrum
      const probeX = gx + scanU * gw;
      const probeEdge = 0.16 + 0.72 / (1 + Math.exp(-(scanU - 0.44) * 16)) - 0.22 * Math.exp(-Math.pow((scanU - 0.76) / 0.07, 2));
      const probeY = gy - (probeEdge + 0.025 * Math.sin(scanU * 16)) * gh;
      const pg = ctx.createLinearGradient(probeX, gy - gh - 22, probeX, gy);
      pg.addColorStop(0, 'rgba(125,211,252,0)');
      pg.addColorStop(0.5, 'rgba(125,211,252,0.55)');
      pg.addColorStop(1, 'rgba(125,211,252,0.08)');
      ctx.fillStyle = pg;
      ctx.fillRect(probeX - 3, gy - gh - 22, 6, gh + 22);
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath(); ctx.arc(probeX, probeY, 4.2, 0, Math.PI * 2); ctx.fill();
      pill(ctx, 'VARNA · VNIR+SWIR cube & ELMM unmixing', '#d8c28f');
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
      // DISHA v3.1: EO Ortho Grid Correction, Satellite RINEX Arc & Stanford HPL Integrity Ring
      const u = reduced ? 1 : (0.5 - 0.5 * Math.cos(Math.min(1, ((t % CYCLE_SEC) / 3.4)) * Math.PI));
      const warp = (1 - u) * 14;
      const ox = w * 0.12, oy = h * 0.30, ow = w * 0.76, oh = h * 0.54;
      // Reference orthorectified grid (dashed green once aligned)
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.20)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) {
        const gxLine = ox + (ow * i) / 4;
        ctx.beginPath(); ctx.moveTo(gxLine, oy); ctx.lineTo(gxLine, oy + oh); ctx.stroke();
        const gyLine = oy + (oh * i) / 4;
        ctx.beginPath(); ctx.moveTo(ox, gyLine); ctx.lineTo(ox + ow, gyLine); ctx.stroke();
      }
      // Drifted attitude-jitter grid snapping onto true ortho grid
      ctx.strokeStyle = u > 0.88 ? 'rgba(74, 222, 128, 0.85)' : 'rgba(248, 113, 113, 0.72)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.4;
      for (let i = 0; i <= 4; i++) {
        const shiftX = warp * Math.sin(i * 1.4 + t * 0.9);
        const shiftY = warp * 0.7 * Math.cos(i * 1.1);
        const gxLine = ox + (ow * i) / 4 + shiftX;
        ctx.beginPath(); ctx.moveTo(gxLine, oy + shiftY); ctx.lineTo(gxLine - shiftX * 0.4, oy + oh + shiftY); ctx.stroke();
      }
      ctx.setLineDash([]);
      // Animated overhead GNSS/EO satellite arc
      const su = (t * 0.28) % 1;
      const satX = w * (0.14 + 0.72 * su);
      const satY = h * (0.26 - 0.14 * Math.sin(su * Math.PI));
      const rxX = w * 0.50, rxY = h * 0.57;
      // Ionospheric slant signal ray
      const rg = ctx.createLinearGradient(satX, satY, rxX, rxY);
      rg.addColorStop(0, 'rgba(216, 194, 143, 0.55)');
      rg.addColorStop(1, 'rgba(125, 211, 252, 0.18)');
      ctx.strokeStyle = rg;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(satX, satY); ctx.lineTo(rxX, rxY); ctx.stroke();
      // Satellite node
      ctx.fillStyle = '#d8c28f';
      ctx.fillRect(satX - 7, satY - 2, 14, 4);
      ctx.beginPath(); ctx.arc(satX, satY, 3.2, 0, Math.PI * 2); ctx.fill();
      // Stanford HPL protection circle pulsing around reference ground station
      const hplR = 24 + (1 - u) * 18 + Math.sin(t * 2.6) * 2.5;
      ctx.strokeStyle = u > 0.85 ? 'rgba(74, 222, 128, 0.82)' : 'rgba(216, 194, 143, 0.82)';
      ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.arc(rxX, rxY, hplR, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = u > 0.85 ? 'rgba(74, 222, 128, 0.12)' : 'rgba(216, 194, 143, 0.10)';
      ctx.fill();
      // Ground station marker
      ctx.fillStyle = u > 0.85 ? '#4ade80' : '#f5c36a';
      ctx.beginPath(); ctx.arc(rxX, rxY, 4.2, 0, Math.PI * 2); ctx.fill();
      pill(ctx, 'DISHA v3.1 · Ortho Cal/Val & HPL integrity', '#d8c28f');
    }
  }

  function drawBhoomi(ctx, w, h, t) {
    bgBase(ctx, w, h, '#0e1922');
    // Subtle UTM chip grid
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.08)';
    ctx.lineWidth = 1;
    const step = Math.max(24, w / 10);
    for (let x = 0; x < w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Dynamic spectral wavelength beams (G, R, NIR, SWIR, C-band SAR) feeding a central GeoFM hub
    const bands = [
      ['0.56 µm', '#4ade80', 0.22],
      ['0.65 µm', '#f87171', 0.36],
      ['0.82 µm', '#fb923c', 0.50],
      ['1.63 µm', '#d4953a', 0.64],
      ['5.4 GHz', '#7dd3fc', 0.78],
    ];
    const hubX = w * 0.52, hubY = h * 0.53;
    const cloudPhase = reduced ? 0.35 : (0.5 - 0.5 * Math.cos(t * 0.9));
    const cloudy = cloudPhase > 0.52;

    bands.forEach(([label, col, yf], i) => {
      const sy = h * yf;
      const sx = w * 0.08;
      const isSar = i === 4;
      const dimmed = cloudy && !isSar;
      ctx.strokeStyle = dimmed ? 'rgba(148,163,184,0.22)' : col;
      ctx.lineWidth = isSar && cloudy ? 2.6 : 1.5;
      ctx.setLineDash(dimmed ? [4, 4] : []);
      ctx.beginPath();
      ctx.moveTo(sx + 10, sy);
      ctx.quadraticCurveTo(w * 0.30, sy, hubX - 24, hubY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Moving photon / radar pulse packet
      if (!dimmed) {
        const u = ((t * (0.48 + i * 0.05) + i * 0.21) % 1);
        const px = (1 - u) * (1 - u) * (sx + 10) + 2 * (1 - u) * u * (w * 0.30) + u * u * (hubX - 24);
        const py = (1 - u) * (1 - u) * sy + 2 * (1 - u) * u * sy + u * u * hubY;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(px, py, isSar && cloudy ? 4 : 2.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = dimmed ? 'rgba(180,185,195,0.45)' : col;
      ctx.font = '600 8.5px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(label, sx - 2, sy - 4);
    });

    // Rolling monsoon cloud mask overlay when cloudy
    if (cloudy) {
      const alpha = Math.min(0.42, (cloudPhase - 0.52) * 0.9);
      ctx.fillStyle = `rgba(210, 224, 240, ${alpha})`;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(w * (0.20 + 0.07 * i + Math.sin(t + i) * 0.015), h * (0.34 + 0.08 * (i % 2)), w * 0.12, h * 0.14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Central GeoFM token cube (Clay · Prithvi · DOFA)
    const pulse = 0.5 + 0.5 * Math.sin(t * 2.5);
    ctx.fillStyle = 'rgba(14, 25, 38, 0.92)';
    ctx.strokeStyle = cloudy ? '#7dd3fc' : '#d4953a';
    ctx.lineWidth = 1.8;
    ctx.fillRect(hubX - 24, hubY - 26, 48, 52);
    ctx.strokeRect(hubX - 24, hubY - 26, 48, 52);
    ctx.fillStyle = cloudy ? '#7dd3fc' : '#f5c36a';
    ctx.font = '700 8.5px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(cloudy ? 'SAR' : 'GeoFM', hubX, hubY - 4);
    ctx.fillStyle = '#cfcbc0';
    ctx.font = '600 7.5px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(cloudy ? 'HOLD' : 'ViT', hubX, hubY + 10);
    ctx.textAlign = 'left';

    // Right: animated chunked STAC/Zarr output tile grid
    const gx0 = w * 0.69, gy0 = h * 0.28, cell = Math.max(11, Math.min(18, w * 0.048));
    const palette = ['#2d6a4f', '#b59469', '#d4953a', '#f87171', '#0096c7'];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const idx = (r * 3 + c * 2) % palette.length;
        const active = Math.floor(t * 4) % 16 === r * 4 + c;
        ctx.fillStyle = palette[idx];
        ctx.globalAlpha = active ? 0.95 : 0.45 + 0.12 * pulse;
        ctx.fillRect(gx0 + c * (cell + 2), gy0 + r * (cell + 2), cell, cell);
        if (active) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.2;
          ctx.strokeRect(gx0 + c * (cell + 2), gy0 + r * (cell + 2), cell, cell);
        }
      }
    }
    ctx.globalAlpha = 1;
    // Output connector arrow
    ctx.strokeStyle = 'rgba(212, 149, 58, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(hubX + 24, hubY); ctx.lineTo(gx0 - 6, gy0 + cell * 2 + 2); ctx.stroke();

    pill(ctx, cloudy ? 'BHOOMI · 100% cloud → EOS-04 SAR fallback' : 'BHOOMI v1.0 · Clay · Prithvi · DOFA · Zarr', cloudy ? '#7dd3fc' : '#f5c36a');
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
        sec: document.getElementById('climate-qa-chapter'),
        canvas: setupCanvas(document.getElementById('climate-qa-canvas')),
        draws: [
          (ctx, w, h, t) => drawBhoomi(ctx, w, h, t),      // BHOOMI ★
          (ctx, w, h, t) => drawDefence(ctx, w, h, 3, t),  // DISHA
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
        const t = reduced ? 1.2 : Math.max(0, (now - start) / 1000);
        trioDefs.forEach(d => {
          const n = d.draws.length;
          const autoStage = reduced ? 0 : Math.floor(t / CYCLE_SEC) % n;
          const st = (d.lock !== null && d.lock >= 0 && d.lock < n) ? d.lock : autoStage;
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
