(() => {
  /* ------------------------------------------------------------------------
     1. Rotating focus line (#eo-role-rotator)
     ------------------------------------------------------------------------ */
  const prefersReduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  const rotator = document.getElementById("eo-role-rotator");
  if (rotator && !prefersReduced) {
    const items = Array.from(rotator.querySelectorAll(".eo-role-item"));
    let idx = 0;

    if (items.length > 1) {
      window.setInterval(() => {
        const current = items[idx];
        idx = (idx + 1) % items.length;
        const next = items[idx];

        current.classList.remove("is-active");
        current.classList.add("is-exit");

        next.classList.remove("is-exit");
        void next.offsetWidth;
        next.classList.add("is-active");

        window.setTimeout(() => {
          current.classList.remove("is-exit");
        }, 520);
      }, 2800);
    }
  }

  /* ------------------------------------------------------------------------
     2. Interactive Satellite Ground-Imaging Canvas Stage (9 Curated Scenes)
     ------------------------------------------------------------------------ */
  const canvas = document.getElementById("satellite-stage-canvas");
  const slot = document.getElementById("stage-canvas-slot");
  const progressFill = document.getElementById("stage-progress-fill");
  const sceneLabel = document.getElementById("stage-scene-label");
  const playToggle = document.getElementById("stage-play-toggle");
  const sceneButtons = Array.from(
    document.querySelectorAll(".stage-ctrl-btn[data-scene]")
  );

  if (!canvas || !slot) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const GRID_N = 26;
  const CYCLE_MS = 5000;
  const MORPH_MS = 650;
  const BASE_DEPTH = -0.14;
  const BASE_YAW = Math.PI / 4;
  const MAX_DRAG_YAW = 0.42;

  const SCENES = [
    { id: 0, label: "01 · Coastline — Dual-Pol SAR" },
    { id: 1, label: "02 · Forest — VNIR Canopy" },
    { id: 2, label: "03 · Plume — Dispersion & Stations" },
    { id: 3, label: "04 · Ocean — Offshore Rig SAR" },
    { id: 4, label: "05 · Dunes — Desert Sensor Siting" },
    { id: 5, label: "06 · Glacier — Retreat & Ice Velocity" },
    { id: 6, label: "07 · Solar — Array & Fault Audit" },
    { id: 7, label: "08 · Landslide — InSAR Tip-and-Cue" },
    { id: 8, label: "09 · Jamming — Ridge & Blind-Spot" },
  ];

  function createRng(seed) {
    let a = seed >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }

  function rgba(rgb, a) {
    return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${clamp(a, 0, 1).toFixed(3)})`;
  }

  function mixRgb(a, b, t) {
    const k = clamp(t, 0, 1);
    return [
      Math.round(lerp(a[0], b[0], k)),
      Math.round(lerp(a[1], b[1], k)),
      Math.round(lerp(a[2], b[2], k)),
    ];
  }

  /* Gold Dark Palette (matches site.css #09090b / #d08f39 / #e5a855) */
  const DARK_PALETTE = {
    isLight: false,
    accent: hexToRgb("#d08f39"),
    accentBright: hexToRgb("#e5a855"),
    champagne: hexToRgb("#f7d89c"),
    unmatched: hexToRgb("#e06c60"),
    teal: hexToRgb("#3a8a8e"),
    indigo: hexToRgb("#46507d"),
    iceDark: hexToRgb("#3a4c56"),
    iceLight: hexToRgb("#9bb3bd"),
    shadow: hexToRgb("#040406"),
    skirtLeft: hexToRgb("#141315"),
    skirtRight: hexToRgb("#0d0c0e"),
    strataLine: "rgba(237, 237, 239, 0.13)",
    borderWire: "rgba(208, 143, 57, 0.28)",
    orbitLine: "rgba(208, 143, 57, 0.34)",
    seaLow: hexToRgb("#0b1117"),
    seaHigh: hexToRgb("#121c25"),
    landLow: hexToRgb("#1a1816"),
    landHigh: hexToRgb("#332e27"),
    mtnLow: hexToRgb("#151417"),
    mtnHigh: hexToRgb("#4c4236"),
    cityBase: hexToRgb("#111114"),
    duneLow: hexToRgb("#1d1712"),
    duneHigh: hexToRgb("#4f3b26"),
    forestLow: hexToRgb("#141813"),
    forestHigh: hexToRgb("#242b20"),
    pond: hexToRgb("#101e23"),
    treeDark: hexToRgb("#1e2d1f"),
    treeMid: hexToRgb("#31482f"),
    treeLight: hexToRgb("#4b6942"),
    satBodyTop: hexToRgb("#e6e2da"),
    satBodyLeft: hexToRgb("#928d84"),
    satBodyRight: hexToRgb("#54504a"),
    satPanel: hexToRgb("#1c2028"),
    satPanelEdge: "#d08f39",
  };

  /* Warm Gold Light Fallback Palette */
  const LIGHT_PALETTE = {
    isLight: true,
    accent: hexToRgb("#a75f14"),
    accentBright: hexToRgb("#c7761f"),
    champagne: hexToRgb("#e5a855"),
    unmatched: hexToRgb("#b83d32"),
    teal: hexToRgb("#2f7377"),
    indigo: hexToRgb("#4a5378"),
    iceDark: hexToRgb("#8da3ad"),
    iceLight: hexToRgb("#dce7ec"),
    shadow: hexToRgb("#221e1a"),
    skirtLeft: hexToRgb("#c7c1b8"),
    skirtRight: hexToRgb("#aba59c"),
    strataLine: "rgba(22, 21, 20, 0.16)",
    borderWire: "rgba(167, 95, 20, 0.32)",
    orbitLine: "rgba(167, 95, 20, 0.36)",
    seaLow: hexToRgb("#ccd5da"),
    seaHigh: hexToRgb("#dce3e6"),
    landLow: hexToRgb("#cec7ba"),
    landHigh: hexToRgb("#b5ac9d"),
    mtnLow: hexToRgb("#ccc6bc"),
    mtnHigh: hexToRgb("#ede8df"),
    cityBase: hexToRgb("#dbd6ce"),
    duneLow: hexToRgb("#d6c6b2"),
    duneHigh: hexToRgb("#b89c78"),
    forestLow: hexToRgb("#c6ccb9"),
    forestHigh: hexToRgb("#aeb89e"),
    pond: hexToRgb("#a2bdc2"),
    treeDark: hexToRgb("#2c422c"),
    treeMid: hexToRgb("#436341"),
    treeLight: hexToRgb("#5d8257"),
    satBodyTop: hexToRgb("#f5f2ec"),
    satBodyLeft: hexToRgb("#aba69f"),
    satBodyRight: hexToRgb("#706b64"),
    satPanel: hexToRgb("#242a33"),
    satPanelEdge: "#a75f14",
  };

  function getPalette() {
    return document.documentElement.getAttribute("data-theme") === "light"
      ? LIGHT_PALETTE
      : DARK_PALETTE;
  }

  /* ------------------------------------------------------------------------
     Deterministic Terrain Heightmaps (GRID_N x GRID_N over u, v in [-1, 1])
     ------------------------------------------------------------------------ */
  function idx(i, j) {
    return i * GRID_N + j;
  }

  function gridCoord(k) {
    return (k / (GRID_N - 1)) * 2 - 1;
  }

  function gauss(u, v, cu, cv, su, sv) {
    const du = (u - cu) / su;
    const dv = (v - cv) / sv;
    return Math.exp(-(du * du + dv * dv));
  }

  // 0: Coastline
  function coastlineHeight(u, v) {
    const curve =
      -0.12 +
      0.24 * Math.sin(u * 2.1 + 0.5) +
      0.1 * Math.cos(u * 4.4 - 0.3) -
      0.18 * u;
    const dist = curve - v;
    const mask = smoothstep(-0.08, 0.22, dist);
    const hill =
      0.14 * gauss(u, v, -0.45, -0.58, 0.55, 0.45) +
      0.08 * gauss(u, v, 0.25, -0.72, 0.45, 0.36) +
      0.03 * Math.sin(u * 5.2) * Math.cos(v * 5.8);
    return mask * (0.065 + Math.max(0, hill));
  }

  // 1: Forest
  function forestHeight(u, v) {
    const roll =
      0.095 +
      0.065 * Math.sin(u * 1.8 + 0.6) * Math.cos(v * 1.7 - 0.3) +
      0.06 * gauss(u, v, -0.52, -0.35, 0.55, 0.5) +
      0.045 * gauss(u, v, 0.48, 0.35, 0.48, 0.46) +
      0.016 * Math.sin(u * 5.1 - v * 4.3);
    const pondMask = gauss(u, v, 0.14, 0.12, 0.27, 0.22);
    return clamp(roll - 0.115 * pondMask, 0.01, 0.22);
  }

  // 2: Plume
  function plumeHeight(u, v) {
    return 0.035 + 0.015 * Math.sin(u * 2.5) * Math.cos(v * 2.2);
  }

  // 3: Ocean (base + dynamic wave offset)
  function oceanWaveOffset(u, v, t) {
    return (
      0.042 * Math.sin(u * 4.6 + v * 2.1 + t * 1.4) +
      0.022 * Math.cos(v * 6.2 - t * 1.1)
    );
  }
  function oceanBaseHeight() {
    return 0.068;
  }

  // 4: Dunes
  function dunesHeight(u, v) {
    const d1 = 0.14 * Math.sin(u * 4.4 + v * 2.2 + 0.4);
    const d2 = 0.08 * Math.cos(u * 2.8 - v * 3.5);
    const ridge = 0.11 * Math.abs(Math.sin(u * 2.6 + v * 1.4));
    return clamp(0.11 + d1 * 0.55 + d2 * 0.45 + ridge, 0.02, 0.32);
  }

  // 5: Glacier
  function glacierHeight(u, v) {
    const center = 0.08 * Math.sin(v * 2.1);
    const dist = Math.abs(u - center);
    const valleyWall = smoothstep(0.24, 0.72, dist) * 0.34;
    const glacier =
      dist < 0.34 && v < 0.42
        ? (0.42 - v) * 0.14 * (1 - Math.pow(dist / 0.34, 2))
        : 0;
    const crag =
      0.024 * Math.sin(u * 9 + v * 6) * smoothstep(0.28, 0.65, dist);
    return clamp(0.05 + valleyWall + glacier + crag, 0.02, 0.46);
  }

  // 6: Solar
  function solarHeight() {
    return 0.025;
  }

  // 7: Landslide (Mountain Slope + InSAR Slip Zone)
  function landslideHeight(u, v) {
    return clamp(
      0.06 +
        (1 - (u + 1) * 0.5) * 0.34 +
        0.03 * Math.sin(v * 5.2 + u * 2.1) -
        0.08 * gauss(u, v, 0.08, 0.06, 0.28, 0.26),
      0.02,
      0.44
    );
  }

  // 8: Jamming (Arid Ridge + Blind-Spot)
  function jammingHeight(u, v) {
    return clamp(
      0.03 + smoothstep(-0.32, -0.78, u) * 0.34 + 0.02 * Math.sin(v * 5),
      0.02,
      0.4
    );
  }

  const heightFns = [
    coastlineHeight,
    forestHeight,
    plumeHeight,
    oceanBaseHeight,
    dunesHeight,
    glacierHeight,
    solarHeight,
    landslideHeight,
    jammingHeight,
  ];

  const heightmaps = heightFns.map((fn) => {
    const arr = new Float32Array(GRID_N * GRID_N);
    for (let i = 0; i < GRID_N; i++) {
      const u = gridCoord(i);
      for (let j = 0; j < GRID_N; j++) {
        const v = gridCoord(j);
        arr[idx(i, j)] = fn(u, v);
      }
    }
    return arr;
  });

  function sampleHeight(sceneId, u, v) {
    const base = heightFns[sceneId](u, v);
    return sceneId === 3 ? base + oceanWaveOffset(u, v, animTime) : base;
  }

  function sampleBlendedHeight(u, v) {
    if (morphProgress >= 1) return sampleHeight(currScene, u, v);
    const e = easeInOutCubic(morphProgress);
    return lerp(sampleHeight(prevScene, u, v), sampleHeight(currScene, u, v), e);
  }

  /* ------------------------------------------------------------------------
     Scene Prop Data (deterministic)
     ------------------------------------------------------------------------ */
  // Coastline vessels (5 gold AIS-matched + 2 coral unmatched)
  const vessels = [
    { u: -0.45, v: 0.42, du: 0.12, dv: -0.05, matched: true },
    { u: -0.08, v: 0.24, du: 0.09, dv: 0.09, matched: true },
    { u: 0.32, v: 0.16, du: -0.1, dv: 0.07, matched: true },
    { u: 0.62, v: -0.12, du: -0.06, dv: -0.11, matched: true },
    { u: 0.18, v: 0.68, du: 0.13, dv: -0.04, matched: true },
    { u: 0.64, v: 0.48, du: 0, dv: 0, matched: false },
    { u: -0.56, v: 0.72, du: 0, dv: 0, matched: false },
  ];

  const seaSpeckles = (() => {
    const rng = createRng(104729);
    const list = [];
    for (let k = 0; k < 120; k++) {
      const u = rng() * 1.9 - 0.95;
      const v = rng() * 1.9 - 0.95;
      if (coastlineHeight(u, v) < 0.008) {
        list.push({ u, v, phase: rng() * Math.PI * 2, s: 0.6 + rng() * 1.1 });
      }
    }
    return list;
  })();

  // Forest trees & spectral anomalies
  const trees = (() => {
    const rng = createRng(919191);
    const list = [];
    let guard = 0;
    while (list.length < 56 && guard < 400) {
      guard++;
      const u = rng() * 1.76 - 0.88;
      const v = rng() * 1.76 - 0.88;
      if (gauss(u, v, 0.14, 0.12, 0.25, 0.2) > 0.32) continue;
      if (list.some((t) => Math.hypot(t.u - u, t.v - v) < 0.16)) continue;
      list.push({
        u,
        v,
        r: 0.058 + rng() * 0.032,
        h: 0.13 + rng() * 0.085,
        shade: rng(),
      });
    }
    return list;
  })();

  const forestAnomalies = [
    { u: -0.46, v: -0.34 },
    { u: -0.22, v: -0.52 },
  ];

  // Plume fires & ground monitoring stations
  const plumeFires = [
    { u: -0.62, v: -0.52 },
    { u: -0.34, v: -0.62 },
    { u: -0.68, v: -0.18 },
  ];
  const plumeStations = [
    { u: 0.12, v: -0.25 },
    { u: 0.48, v: -0.1 },
    { u: 0.18, v: 0.38 },
    { u: 0.6, v: 0.46 },
    { u: -0.24, v: 0.56 },
  ];

  /* ------------------------------------------------------------------------
     State & Controls
     ------------------------------------------------------------------------ */
  let width = 520;
  let height = 460;
  let dpr = 1;

  let currScene = 0;
  let prevScene = 0;
  let morphProgress = 1;
  let cycleElapsed = 0;
  let isPaused = prefersReduced;

  let dragYaw = 0;
  let targetDragYaw = 0;
  let isDragging = false;
  let dragStartX = 0;
  let dragStartYaw = 0;

  let scanSweepT = 1;
  let lastTime = performance.now();
  let animTime = 0;

  const currentHeights = new Float32Array(GRID_N * GRID_N);
  currentHeights.set(heightmaps[0]);

  function syncUi() {
    if (sceneLabel) {
      sceneLabel.textContent = SCENES[currScene].label;
    }
    sceneButtons.forEach((btn) => {
      const id = Number(btn.getAttribute("data-scene"));
      btn.setAttribute("aria-pressed", String(id === currScene));
    });
    if (playToggle) {
      playToggle.setAttribute("aria-pressed", String(isPaused));
      playToggle.setAttribute(
        "aria-label",
        isPaused ? "Resume scene cycling" : "Pause scene cycling"
      );
    }
  }

  function switchScene(nextId) {
    const target = ((nextId % SCENES.length) + SCENES.length) % SCENES.length;
    if (target === currScene && morphProgress >= 1) {
      cycleElapsed = 0;
      scanSweepT = 0;
      return;
    }
    prevScene = currScene;
    currScene = target;
    morphProgress = prefersReduced ? 1 : 0;
    cycleElapsed = 0;
    scanSweepT = prefersReduced ? 1 : 0;
    syncUi();
  }

  sceneButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      switchScene(Number(btn.getAttribute("data-scene")));
    });
  });

  if (playToggle) {
    playToggle.addEventListener("click", () => {
      isPaused = !isPaused;
      syncUi();
    });
  }

  slot.addEventListener("pointerdown", (e) => {
    isDragging = true;
    dragStartX = e.clientX;
    dragStartYaw = targetDragYaw;
    slot.classList.add("is-dragging");
    slot.setPointerCapture?.(e.pointerId);
  });

  slot.addEventListener("pointermove", (e) => {
    if (!isDragging) return;
    const dx = e.clientX - dragStartX;
    targetDragYaw = clamp(
      dragStartYaw + dx * 0.0045,
      -MAX_DRAG_YAW,
      MAX_DRAG_YAW
    );
  });

  function endDrag() {
    isDragging = false;
    slot.classList.remove("is-dragging");
  }
  slot.addEventListener("pointerup", endDrag);
  slot.addEventListener("pointercancel", endDrag);

  /* ------------------------------------------------------------------------
     HiDPI Resize Handling
     ------------------------------------------------------------------------ */
  function resize() {
    const rect = slot.getBoundingClientRect();
    width = Math.max(240, Math.round(rect.width));
    height = Math.max(240, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(resize).observe(slot);
  } else {
    window.addEventListener("resize", resize);
  }
  resize();
  syncUi();

  /* ------------------------------------------------------------------------
     Isometric Projection & Helpers
     ------------------------------------------------------------------------ */
  function makeProjector(yaw) {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const scale = Math.min(width * 0.33, height * 0.42);
    const originX = width * 0.5;
    const originY = height * 0.63;
    const tiltY = 0.49;
    const elevScale = scale * 0.94;

    return function project(u, v, h) {
      const rx = u * cosY - v * sinY;
      const ry = u * sinY + v * cosY;
      return {
        x: originX + rx * scale,
        y: originY + ry * scale * tiltY - h * elevScale,
        depth: ry,
      };
    };
  }

  function drawPoly(pts, fill, stroke, lineWidth = 1) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let k = 1; k < pts.length; k++) {
      ctx.lineTo(pts[k].x, pts[k].y);
    }
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }

  function drawGroundShadow(pal) {
    const cx = width * 0.5;
    const cy = height * 0.725;
    const rx = Math.min(width * 0.42, height * 0.52);
    const ry = rx * 0.32;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
    grad.addColorStop(0, rgba(pal.shadow, pal.isLight ? 0.2 : 0.72));
    grad.addColorStop(0.55, rgba(pal.shadow, pal.isLight ? 0.09 : 0.3));
    grad.addColorStop(1, rgba(pal.shadow, 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function sceneWeight(id) {
    if (morphProgress >= 1) return currScene === id ? 1 : 0;
    const e = easeInOutCubic(morphProgress);
    if (currScene === id) return e;
    if (prevScene === id) return 1 - e;
    return 0;
  }

  function cellColor(h, slopeX, slopeY, pal, u, v, ws, t) {
    const lightDir = clamp(0.52 - slopeX * 2.1 - slopeY * 1.4, 0, 1);
    let r = 0;
    let g = 0;
    let b = 0;

    // 0: Coastline
    if (ws[0] > 0.001) {
      let c;
      if (h < 0.014) {
        const wave = 0.5 + 0.5 * Math.sin(u * 10 + v * 7 + t * 2.1);
        c = mixRgb(pal.seaLow, pal.seaHigh, 0.3 + 0.45 * wave);
      } else {
        c = mixRgb(pal.landLow, pal.landHigh, clamp(h * 5.2, 0, 1));
      }
      r += c[0] * ws[0]; g += c[1] * ws[0]; b += c[2] * ws[0];
    }

    // 1: Forest
    if (ws[1] > 0.001) {
      const pond = gauss(u, v, 0.14, 0.12, 0.25, 0.2);
      const base = mixRgb(pal.forestLow, pal.forestHigh, clamp(h * 4.5, 0, 1));
      const c =
        pond > 0.34
          ? mixRgb(base, pal.pond, smoothstep(0.34, 0.62, pond))
          : base;
      r += c[0] * ws[1]; g += c[1] * ws[1]; b += c[2] * ws[1];
    }

    // 2: Plume
    if (ws[2] > 0.001) {
      const plot = (Math.floor((u + 1.2) * 3) + Math.floor((v + 1.2) * 3)) % 2;
      const c = plot === 0 ? pal.landLow : pal.cityBase;
      r += c[0] * ws[2]; g += c[1] * ws[2]; b += c[2] * ws[2];
    }

    // 3: Ocean
    if (ws[3] > 0.001) {
      const c = mixRgb(pal.seaLow, pal.seaHigh, clamp((h - 0.015) * 9.5, 0, 1));
      r += c[0] * ws[3]; g += c[1] * ws[3]; b += c[2] * ws[3];
    }

    // 4: Dunes
    if (ws[4] > 0.001) {
      const c = mixRgb(pal.duneLow, pal.duneHigh, clamp(h * 3.3, 0, 1));
      r += c[0] * ws[4]; g += c[1] * ws[4]; b += c[2] * ws[4];
    }

    // 5: Glacier
    if (ws[5] > 0.001) {
      const center = 0.08 * Math.sin(v * 2.1);
      const dist = Math.abs(u - center);
      let c;
      if (v > 0.38 && dist < 0.28) {
        c = pal.pond;
      } else if (dist < 0.31 && v <= 0.42) {
        c = mixRgb(pal.iceDark, pal.iceLight, clamp((0.42 - v) * 0.75 + 0.18, 0, 0.85));
      } else {
        c = mixRgb(pal.mtnLow, pal.mtnHigh, clamp(h * 2.2, 0, 1));
      }
      r += c[0] * ws[5]; g += c[1] * ws[5]; b += c[2] * ws[5];
    }

    // 6: Solar
    if (ws[6] > 0.001) {
      const c = mixRgb(
        pal.cityBase,
        pal.landLow,
        0.5 + 0.3 * Math.sin(u * 2 + v * 2)
      );
      r += c[0] * ws[6]; g += c[1] * ws[6]; b += c[2] * ws[6];
    }

    // 7: Landslide (InSAR fringes)
    if (ws[7] > 0.001) {
      const rad = Math.hypot(u - 0.08, v - 0.06);
      let c;
      if (rad < 0.52) {
        const f =
          (((rad * 15) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) /
          (Math.PI * 2);
        const fringe =
          f < 0.33
            ? mixRgb(pal.indigo, pal.teal, f / 0.33)
            : f < 0.66
              ? mixRgb(pal.teal, pal.accent, (f - 0.33) / 0.33)
              : mixRgb(pal.accent, pal.champagne, (f - 0.66) / 0.34);
        c = mixRgb(pal.mtnLow, fringe, 0.72 * (1 - rad / 0.58));
      } else {
        c = mixRgb(pal.mtnLow, pal.mtnHigh, clamp(h / 0.4, 0, 1));
      }
      r += c[0] * ws[7]; g += c[1] * ws[7]; b += c[2] * ws[7];
    }

    // 8: Jamming (Arid Ridge)
    if (ws[8] > 0.001) {
      const c = mixRgb(pal.duneLow, pal.duneHigh, clamp(h * 3, 0, 1));
      r += c[0] * ws[8]; g += c[1] * ws[8]; b += c[2] * ws[8];
    }

    const shade = lerp(0.76, 1.18, lightDir);
    return [
      clamp(Math.round(r * shade), 0, 255),
      clamp(Math.round(g * shade), 0, 255),
      clamp(Math.round(b * shade), 0, 255),
    ];
  }

  function drawTerrainAndSkirts(project, pal, ws, swathV) {
    const pts = new Array(GRID_N * GRID_N);
    for (let i = 0; i < GRID_N; i++) {
      const u = gridCoord(i);
      for (let j = 0; j < GRID_N; j++) {
        const v = gridCoord(j);
        const id = idx(i, j);
        pts[id] = project(u, v, currentHeights[id]);
      }
    }

    const cells = [];
    for (let i = 0; i < GRID_N - 1; i++) {
      for (let j = 0; j < GRID_N - 1; j++) {
        const p00 = pts[idx(i, j)];
        const p10 = pts[idx(i + 1, j)];
        const p11 = pts[idx(i + 1, j + 1)];
        const p01 = pts[idx(i, j + 1)];
        const depth = (p00.depth + p10.depth + p11.depth + p01.depth) * 0.25;
        cells.push({ i, j, p00, p10, p11, p01, depth });
      }
    }
    cells.sort((a, b) => a.depth - b.depth);

    const contourBand =
      ws[1] * 0.4 +
      ws[4] * 0.8 +
      ws[5] * 0.65 +
      ws[7] * 0.72 +
      ws[8] * 0.75;
    const coastLineStrength = ws[0];

    for (let c = 0; c < cells.length; c++) {
      const { i, j, p00, p10, p11, p01 } = cells[c];
      const h00 = currentHeights[idx(i, j)];
      const h10 = currentHeights[idx(i + 1, j)];
      const h11 = currentHeights[idx(i + 1, j + 1)];
      const h01 = currentHeights[idx(i, j + 1)];
      const hAvg = (h00 + h10 + h11 + h01) * 0.25;
      const sx = (h10 - h00 + (h11 - h01)) * 0.5;
      const sy = (h01 - h00 + (h11 - h10)) * 0.5;
      const u = gridCoord(i + 0.5);
      const v = gridCoord(j + 0.5);

      let rgb = cellColor(hAvg, sx, sy, pal, u, v, ws, animTime);

      const inSwath = Math.exp(-Math.pow((v - swathV) / 0.14, 2));
      if (inSwath > 0.05) {
        rgb = mixRgb(rgb, pal.accent, inSwath * (pal.isLight ? 0.18 : 0.24));
      }

      if (scanSweepT < 1) {
        const sweepV = lerp(-1.15, 1.15, scanSweepT);
        const sweepGlow = Math.exp(-Math.pow((v - sweepV) / 0.09, 2));
        if (sweepGlow > 0.05) {
          rgb = mixRgb(rgb, pal.champagne, sweepGlow * 0.42);
        }
      }

      let stroke = rgba(rgb, 0.9);
      let lw = 0.6;

      if (contourBand > 0.05 && hAvg > 0.035) {
        const step = 0.06;
        if (Math.abs((hAvg % step) - step * 0.5) < 0.0085) {
          stroke = rgba(pal.accent, 0.36 * contourBand);
          lw = 0.95;
        }
      }

      if (coastLineStrength > 0.1 && hAvg > 0.01 && hAvg < 0.048) {
        stroke = rgba(pal.accent, 0.6 * coastLineStrength);
        lw = 1.05;
      }

      drawPoly(
        [p00, p10, p11, p01],
        `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`,
        stroke,
        lw
      );
    }

    const edges = [
      { fn: (k) => [GRID_N - 1, k] },
      { fn: (k) => [k, GRID_N - 1] },
      { fn: (k) => [0, k] },
      { fn: (k) => [k, 0] },
    ];

    const scoredEdges = edges.map((e) => {
      const [mi, mj] = e.fn(Math.floor(GRID_N / 2));
      return { ...e, depth: project(gridCoord(mi), gridCoord(mj), 0).depth };
    });
    scoredEdges.sort((a, b) => a.depth - b.depth);
    const frontEdges = scoredEdges.slice(2);

    frontEdges.forEach((edge, eIdx) => {
      const fill =
        eIdx === 0 ? rgba(pal.skirtLeft, 0.98) : rgba(pal.skirtRight, 0.98);
      for (let k = 0; k < GRID_N - 1; k++) {
        const [i0, j0] = edge.fn(k);
        const [i1, j1] = edge.fn(k + 1);
        const u0 = gridCoord(i0), v0 = gridCoord(j0);
        const u1 = gridCoord(i1), v1 = gridCoord(j1);
        const top0 = project(u0, v0, currentHeights[idx(i0, j0)]);
        const top1 = project(u1, v1, currentHeights[idx(i1, j1)]);
        const bot1 = project(u1, v1, BASE_DEPTH);
        const bot0 = project(u0, v0, BASE_DEPTH);
        drawPoly([top0, top1, bot1, bot0], fill, fill, 0.5);

        const mid0 = project(u0, v0, BASE_DEPTH * 0.45);
        const mid1 = project(u1, v1, BASE_DEPTH * 0.45);
        ctx.beginPath();
        ctx.moveTo(mid0.x, mid0.y);
        ctx.lineTo(mid1.x, mid1.y);
        ctx.strokeStyle = pal.strataLine;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(top0.x, top0.y);
        ctx.lineTo(top1.x, top1.y);
        ctx.strokeStyle = pal.borderWire;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Scene Overlays
     ------------------------------------------------------------------------ */
  // 0: Coastline
  function drawCoastlineProps(project, pal, alpha) {
    if (alpha <= 0.02) return;
    for (let k = 0; k < seaSpeckles.length; k++) {
      const sp = seaSpeckles[k];
      const shimmer =
        0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(animTime * 2.2 + sp.phase), 2);
      const p = project(sp.u, sp.v, 0.004);
      ctx.fillStyle = rgba(
        pal.isLight ? pal.accent : [230, 210, 178],
        alpha * 0.22 * shimmer
      );
      ctx.fillRect(p.x, p.y, sp.s, sp.s);
    }

    vessels.forEach((vs) => {
      const p = project(vs.u, vs.v, 0.015);
      const color = vs.matched ? pal.accentBright : pal.unmatched;
      const pulse = 1 + 0.16 * Math.sin(animTime * 3.5 + vs.u * 4);
      const r = 7 * alpha;

      if (vs.matched) {
        const p2 = project(vs.u + vs.du, vs.v + vs.dv, 0.015);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = rgba(color, alpha * 0.78);
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      ctx.strokeStyle = rgba(color, alpha * 0.92);
      ctx.lineWidth = 1.25;
      const c = r * 0.48;
      ctx.beginPath();
      ctx.moveTo(p.x - r, p.y - r + c); ctx.lineTo(p.x - r, p.y - r); ctx.lineTo(p.x - r + c, p.y - r);
      ctx.moveTo(p.x + r - c, p.y - r); ctx.lineTo(p.x + r, p.y - r); ctx.lineTo(p.x + r, p.y - r + c);
      ctx.moveTo(p.x - r, p.y + r - c); ctx.lineTo(p.x - r, p.y + r); ctx.lineTo(p.x - r + c, p.y + r);
      ctx.moveTo(p.x + r - c, p.y + r); ctx.lineTo(p.x + r, p.y + r); ctx.lineTo(p.x + r, p.y + r - c);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2 * alpha * pulse, 0, Math.PI * 2);
      ctx.fillStyle = rgba(pal.isLight ? color : pal.champagne, alpha);
      ctx.fill();
    });
  }

  // 1: Forest
  function drawForestProps(project, pal, alpha) {
    if (alpha <= 0.02) return;
    const sorted = trees
      .map((t) => ({ ...t, depth: project(t.u, t.v, 0).depth }))
      .sort((a, b) => a.depth - b.depth);

    sorted.forEach((tr) => {
      const hBase = sampleBlendedHeight(tr.u, tr.v);
      const base = project(tr.u, tr.v, hBase);
      const midTop = project(tr.u, tr.v, hBase + tr.h * 0.62 * alpha);
      const apex = project(tr.u, tr.v, hBase + tr.h * alpha);
      const rPx = tr.r * Math.min(width * 0.33, height * 0.42);
      const lowerCol = mixRgb(pal.treeDark, pal.treeMid, tr.shade * 0.65);
      const upperCol = mixRgb(pal.treeMid, pal.treeLight, 0.35 + tr.shade * 0.55);

      drawPoly([{ x: base.x - rPx, y: base.y - rPx * 0.25 }, { x: base.x, y: base.y + rPx * 0.2 }, midTop], rgba(upperCol, alpha * 0.94), null);
      drawPoly([{ x: base.x, y: base.y + rPx * 0.2 }, { x: base.x + rPx, y: base.y - rPx * 0.25 }, midTop], rgba(lowerCol, alpha * 0.96), null);
      const rUp = rPx * 0.72;
      drawPoly([{ x: midTop.x - rUp, y: midTop.y + rUp * 0.4 }, { x: midTop.x, y: midTop.y + rUp * 0.68 }, apex], rgba(pal.treeLight, alpha * 0.92), null);
      drawPoly([{ x: midTop.x, y: midTop.y + rUp * 0.68 }, { x: midTop.x + rUp, y: midTop.y + rUp * 0.4 }, apex], rgba(pal.treeMid, alpha * 0.94), null);
    });

    forestAnomalies.forEach((an, idxA) => {
      const p = project(an.u, an.v, sampleBlendedHeight(an.u, an.v) + 0.085);
      const r = 8 * alpha * (1 + 0.18 * Math.sin(animTime * 3.8 + idxA * 1.7));
      ctx.strokeStyle = rgba(pal.champagne, alpha * 0.95);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.65, 0, Math.PI * 2);
      ctx.moveTo(p.x - r, p.y); ctx.lineTo(p.x - r * 0.4, p.y);
      ctx.moveTo(p.x + r * 0.4, p.y); ctx.lineTo(p.x + r, p.y);
      ctx.moveTo(p.x, p.y - r); ctx.lineTo(p.x, p.y - r * 0.4);
      ctx.moveTo(p.x, p.y + r * 0.4); ctx.lineTo(p.x, p.y + r);
      ctx.stroke();
    });
  }

  // 2: Plume
  function drawPlumeProps(project, pal, alpha) {
    if (alpha <= 0.02) return;
    plumeFires.forEach((f, fi) => {
      for (let k = 0; k < 10; k++) {
        const drift = (animTime * 0.22 + k * 0.1 + fi * 0.13) % 1;
        const pu = f.u + drift * 1.15;
        const pv = f.v + drift * 0.85 + Math.sin(drift * 6 + fi) * 0.06;
        if (pu > 0.96 || pv > 0.96) continue;
        const p = project(pu, pv, sampleBlendedHeight(pu, pv) + 0.04 + drift * 0.16);
        const r = 10 + drift * 22;
        const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, r);
        g.addColorStop(0, rgba(pal.champagne, alpha * 0.22 * (1 - drift)));
        g.addColorStop(1, rgba(pal.champagne, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
      }
      const fp = project(f.u, f.v, sampleBlendedHeight(f.u, f.v) + 0.015);
      ctx.beginPath(); ctx.arc(fp.x, fp.y, 5 * alpha * (1 + 0.28 * Math.sin(animTime * 5 + fi)), 0, Math.PI * 2);
      ctx.fillStyle = rgba(pal.unmatched, alpha * 0.34); ctx.fill();
      ctx.beginPath(); ctx.arc(fp.x, fp.y, 2.4 * alpha, 0, Math.PI * 2);
      ctx.fillStyle = rgba(pal.champagne, alpha * 0.96); ctx.fill();
    });

    plumeStations.forEach((st, si) => {
      const hb = sampleBlendedHeight(st.u, st.v);
      const base = project(st.u, st.v, hb);
      const top = project(st.u, st.v, hb + 0.11 * alpha);
      const ringR = (10 + 4 * Math.sin(animTime * 2.2 + si)) * alpha;
      ctx.beginPath(); ctx.ellipse(base.x, base.y, ringR, ringR * 0.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(pal.accent, alpha * 0.45); ctx.lineWidth = 1; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y);
      ctx.strokeStyle = rgba(pal.accentBright, alpha * 0.92); ctx.lineWidth = 1.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(top.x, top.y, 2.4 * alpha, 0, Math.PI * 2);
      ctx.fillStyle = rgba(pal.champagne, alpha); ctx.fill();
    });
  }

  // 3: Ocean
  function drawOceanProps(project, pal, alpha) {
    if (alpha <= 0.02) return;
    const ru = 0.08, rv = -0.05;
    const rh = sampleBlendedHeight(ru, rv);
    ctx.strokeStyle = rgba(pal.accent, alpha * 0.78);
    ctx.lineWidth = 1.25;
    [[-0.08, -0.08], [0.08, -0.08], [0.08, 0.08], [-0.08, 0.08]].forEach(([du, dv]) => {
      const b = project(ru + du, rv + dv, rh);
      const top = project(ru + du, rv + dv, rh + 0.12 * alpha);
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(top.x, top.y); ctx.stroke();
    });
    drawPoly(
      [
        project(ru - 0.11, rv - 0.11, rh + 0.12 * alpha),
        project(ru + 0.11, rv - 0.11, rh + 0.12 * alpha),
        project(ru + 0.11, rv + 0.11, rh + 0.12 * alpha),
        project(ru - 0.11, rv + 0.11, rh + 0.12 * alpha),
      ],
      rgba(pal.satBodyLeft, alpha * 0.92),
      rgba(pal.champagne, alpha * 0.92),
      1
    );
    const c = project(ru, rv, rh + 0.14 * alpha);
    ctx.strokeStyle = rgba(pal.champagne, alpha * (0.52 + 0.25 * Math.sin(animTime * 3)));
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(c.x - 18 * alpha, c.y); ctx.lineTo(c.x + 18 * alpha, c.y);
    ctx.moveTo(c.x, c.y - 18 * alpha); ctx.lineTo(c.x, c.y + 18 * alpha);
    ctx.stroke();

    const sv = lerp(-0.85, 0.85, (animTime * 0.14) % 1);
    const su = 0.54;
    const sp = project(su, sv, sampleBlendedHeight(su, sv) + 0.015);
    const wv = Math.max(-0.95, sv - 0.36);
    const w1 = project(su - 0.16, wv, sampleBlendedHeight(su - 0.16, wv) + 0.008);
    const w2 = project(su + 0.16, wv, sampleBlendedHeight(su + 0.16, wv) + 0.008);
    ctx.strokeStyle = rgba(pal.accentBright, alpha * 0.38);
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(w1.x, w1.y); ctx.lineTo(sp.x, sp.y); ctx.lineTo(w2.x, w2.y); ctx.stroke();
    ctx.beginPath(); ctx.arc(sp.x, sp.y, 2.5 * alpha, 0, Math.PI * 2);
    ctx.fillStyle = rgba(pal.champagne, alpha); ctx.fill();
  }

  // 4: Dunes
  function drawDunesProps(project, pal, alpha) {
    if (alpha <= 0.02) return;
    const su = -0.2, sv = 0.1;
    const hb = sampleBlendedHeight(su, sv);
    const base = project(su, sv, hb);
    const top = project(su, sv, hb + 0.09 * alpha);
    const sweepA = animTime * 1.1;
    const pts = [top];
    for (let k = 0; k <= 12; k++) {
      const ang = sweepA + (k / 12) * 1.15;
      const fu = clamp(su + Math.cos(ang) * 0.82, -0.96, 0.96);
      const fv = clamp(sv + Math.sin(ang) * 0.82, -0.96, 0.96);
      pts.push(project(fu, fv, sampleBlendedHeight(fu, fv) + 0.01));
    }
    drawPoly(pts, rgba(pal.accent, alpha * 0.22), rgba(pal.accentBright, alpha * 0.58), 1);
    ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(top.x, top.y);
    ctx.strokeStyle = rgba(pal.accentBright, alpha * 0.95); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath(); ctx.arc(top.x, top.y, 2.8 * alpha, 0, Math.PI * 2);
    ctx.fillStyle = rgba(pal.champagne, alpha); ctx.fill();
  }

  // 5: Glacier
  function drawGlacierProps(project, pal, alpha) {
    if (alpha <= 0.02) return;
    [-0.65, -0.4, -0.15, 0.1, 0.28].forEach((vv) => {
      ctx.beginPath();
      for (let k = -4; k <= 4; k++) {
        const u = 0.08 * Math.sin(vv * 2.1) + k * 0.055;
        const v2 = vv + 0.035 * (1 - (k * k) / 16);
        const p = project(u, v2, sampleBlendedHeight(u, v2) + 0.008);
        if (k === -4) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.strokeStyle = rgba([20, 32, 38], alpha * 0.55);
      ctx.lineWidth = 1.1;
      ctx.stroke();
    });
    [-0.5, -0.12, 0.18].forEach((vv, i) => {
      const slide = ((animTime * 0.18 + i * 0.33) % 1) * 0.1;
      const u = 0.08 * Math.sin(vv * 2.1) + (i - 1) * 0.1;
      const p0 = project(u, vv - 0.06 + slide, sampleBlendedHeight(u, vv) + 0.02);
      const p1 = project(u, vv + 0.08 + slide, sampleBlendedHeight(u, vv + 0.08) + 0.02);
      ctx.strokeStyle = rgba(pal.accentBright, alpha * 0.92);
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
      ctx.beginPath(); ctx.arc(p1.x, p1.y, 2 * alpha, 0, Math.PI * 2);
      ctx.fillStyle = rgba(pal.champagne, alpha); ctx.fill();
    });
  }

  // 6: Solar
  function drawSolarProps(project, pal, alpha) {
    if (alpha <= 0.02) return;
    const rows = [-0.66, -0.38, -0.1, 0.18, 0.46, 0.72];
    const cols = [-0.62, -0.16, 0.3, 0.66];
    rows.forEach((rv, ri) => {
      cols.forEach((cu, ci) => {
        const fault = ri === 3 && ci === 2;
        const hw = 0.16, hd = 0.068;
        const glint = 0.5 + 0.5 * Math.sin(animTime * 2.2 - ri * 0.5 - ci * 0.3);
        const pts = [
          project(cu - hw, rv - hd, 0.03),
          project(cu + hw, rv - hd, 0.03),
          project(cu + hw, rv + hd, 0.075 * alpha),
          project(cu - hw, rv + hd, 0.075 * alpha),
        ];
        drawPoly(
          pts,
          fault
            ? rgba([86, 40, 34], alpha * 0.92)
            : rgba(mixRgb(hexToRgb("#141d26"), pal.accent, 0.16 * glint), alpha * 0.96),
          fault ? rgba(pal.unmatched, alpha * 0.95) : rgba(pal.accent, alpha * (0.42 + 0.25 * glint)),
          fault ? 1.4 : 0.85
        );
        if (fault) {
          const c = project(cu, rv, 0.085);
          ctx.beginPath();
          ctx.arc(c.x, c.y, (10 + 2 * Math.sin(animTime * 5)) * alpha, 0, Math.PI * 2);
          ctx.strokeStyle = rgba(pal.unmatched, alpha * 0.92);
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      });
    });
  }

  // 7: Landslide (InSAR Slip Zone + Tip-and-Cue Box)
  function drawLandslideProps(project, pal, alpha) {
    if (alpha <= 0.02) return;
    const c = project(0.08, 0.06, sampleBlendedHeight(0.08, 0.06) + 0.02);
    const s = (18 + 3 * Math.sin(animTime * 3.2)) * alpha;
    ctx.fillStyle = rgba(pal.accent, alpha * 0.14);
    ctx.fillRect(c.x - s, c.y - s * 0.72, s * 2, s * 1.44);
    ctx.strokeStyle = rgba(pal.champagne, alpha * 0.92);
    ctx.lineWidth = 1.3;
    ctx.strokeRect(c.x - s, c.y - s * 0.72, s * 2, s * 1.44);
  }

  // 8: Jamming (Arid Ridge + Sensor Fan + Jamming Dome + Rerouted Track)
  function drawJammingProps(project, pal, alpha) {
    if (alpha <= 0.02) return;
    const s = project(-0.55, -0.1, sampleBlendedHeight(-0.55, -0.1) + 0.07 * alpha);
    const fan = [s];
    for (let k = 0; k <= 8; k++) {
      const a = lerp(-0.6, 0.65, k / 8);
      const fu = clamp(-0.55 + Math.cos(a) * 1.2, -0.95, 0.95);
      const fv = clamp(-0.1 + Math.sin(a) * 1.1, -0.95, 0.95);
      fan.push(project(fu, fv, sampleBlendedHeight(fu, fv) + 0.01));
    }
    drawPoly(fan, rgba(pal.accent, alpha * 0.18), rgba(pal.accentBright, alpha * 0.38), 0.9);
    ctx.beginPath(); ctx.arc(s.x, s.y, 2.8 * alpha, 0, Math.PI * 2);
    ctx.fillStyle = rgba(pal.champagne, alpha); ctx.fill();

    // Coral jamming dome
    const jc = project(0.28, -0.05, sampleBlendedHeight(0.28, -0.05) + 0.02);
    const jr = (28 + 4 * Math.sin(animTime * 3.2)) * alpha;
    const jg = ctx.createRadialGradient(jc.x, jc.y, 2, jc.x, jc.y, jr);
    jg.addColorStop(0, rgba(pal.unmatched, alpha * 0.34));
    jg.addColorStop(1, rgba(pal.unmatched, alpha * 0.02));
    ctx.fillStyle = jg;
    ctx.beginPath(); ctx.arc(jc.x, jc.y, jr, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = rgba(pal.unmatched, alpha * 0.85);
    ctx.stroke();
    ctx.restore();

    // Rerouted ground track curving around jamming dome
    ctx.beginPath();
    for (let k = 0; k <= 20; k++) {
      const v = lerp(-0.85, 0.85, k / 20);
      const u = clamp(0.27 + 0.42 * Math.sin(((v + 0.85) / 1.7) * Math.PI), -0.9, 0.9);
      const p = project(u, v, sampleBlendedHeight(u, v) + 0.015);
      if (k === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.strokeStyle = rgba(pal.champagne, alpha * 0.9);
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  /* ------------------------------------------------------------------------
     Orbiting Satellite & Volumetric Swath Beam
     ------------------------------------------------------------------------ */
  function getOrbitPoint(uOrb) {
    const x = lerp(width * 0.2, width * 0.8, uOrb);
    const arc = Math.sin(uOrb * Math.PI);
    const y = height * 0.18 - arc * height * 0.065;
    return { x, y };
  }

  function drawSatelliteAndBeam(project, pal, swathV, uOrb, passT) {
    ctx.save();
    ctx.beginPath();
    for (let s = 0; s <= 40; s++) {
      const pt = getOrbitPoint(s / 40);
      if (s === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.setLineDash([5, 6]);
    ctx.strokeStyle = pal.orbitLine;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();

    const sat = getOrbitPoint(uOrb);
    const hoverY = Math.sin(animTime * 2.1) * 3.5;
    const sx = sat.x;
    const sy = sat.y + hoverY;

    const stripHalfWidth = 0.14;
    const vMin = clamp(swathV - stripHalfWidth, -0.98, 0.98);
    const vMax = clamp(swathV + stripHalfWidth, -0.98, 0.98);
    const gLF = project(-0.96, vMax, sampleBlendedHeight(-0.96, vMax));
    const gLB = project(-0.96, vMin, sampleBlendedHeight(-0.96, vMin));
    const gRF = project(0.96, vMax, sampleBlendedHeight(0.96, vMax));
    const gRB = project(0.96, vMin, sampleBlendedHeight(0.96, vMin));

    const nadirX = sx;
    const nadirY = sy + 12;

    const coneGrad = ctx.createLinearGradient(
      nadirX,
      nadirY,
      (gLF.x + gRF.x) * 0.5,
      (gLF.y + gRF.y) * 0.5
    );
    coneGrad.addColorStop(0, rgba(pal.accentBright, pal.isLight ? 0.34 : 0.42));
    coneGrad.addColorStop(0.55, rgba(pal.accent, pal.isLight ? 0.12 : 0.16));
    coneGrad.addColorStop(1, rgba(pal.accent, 0.03));

    drawPoly([{ x: nadirX, y: nadirY }, gLB, gRB], coneGrad, null);
    drawPoly([{ x: nadirX, y: nadirY }, gLF, gRF], coneGrad, null);

    [gLB, gLF, gRB, gRF].forEach((gp, idxG) => {
      ctx.beginPath();
      ctx.moveTo(nadirX, nadirY);
      ctx.lineTo(gp.x, gp.y);
      ctx.strokeStyle = rgba(pal.accentBright, idxG === 1 || idxG === 3 ? 0.56 : 0.28);
      ctx.lineWidth = idxG === 1 || idxG === 3 ? 1.05 : 0.8;
      ctx.stroke();
    });

    drawPoly(
      [gLB, gRB, gRF, gLF],
      rgba(pal.accent, pal.isLight ? 0.08 : 0.11),
      rgba(pal.champagne, pal.isLight ? 0.68 : 0.78),
      1.15
    );

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(-0.14 + (passT - 0.5) * 0.14);

    const wing = (sign) => {
      const x1 = sign * 11;
      const x2 = sign * 42;
      const pts = [
        { x: x1, y: -5 },
        { x: x2, y: -9 },
        { x: x2 + sign * 2, y: 5 },
        { x: x1, y: 6 },
      ];
      drawPoly(pts, rgba(pal.satPanel, 0.96), pal.satPanelEdge, 1.0);
      ctx.strokeStyle = rgba(pal.accent, 0.38);
      ctx.lineWidth = 0.7;
      for (let c = 1; c <= 3; c++) {
        const k = c / 4;
        ctx.beginPath();
        ctx.moveTo(lerp(pts[0].x, pts[1].x, k), lerp(pts[0].y, pts[1].y, k));
        ctx.lineTo(lerp(pts[3].x, pts[2].x, k), lerp(pts[3].y, pts[2].y, k));
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(lerp(pts[0].x, pts[3].x, 0.5), lerp(pts[0].y, pts[3].y, 0.5));
      ctx.lineTo(lerp(pts[1].x, pts[2].x, 0.5), lerp(pts[1].y, pts[2].y, 0.5));
      ctx.stroke();
    };
    wing(-1);
    wing(1);

    ctx.strokeStyle = rgba(pal.satBodyLeft, 0.9);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-12, 0.5); ctx.lineTo(-7, 0.5);
    ctx.moveTo(7, 0.5); ctx.lineTo(12, 0.5);
    ctx.stroke();

    drawPoly([{ x: 0, y: -11 }, { x: 10, y: -5 }, { x: 0, y: 0 }, { x: -10, y: -5 }], rgba(pal.satBodyTop, 1), rgba(pal.accent, 0.4), 0.8);
    drawPoly([{ x: -10, y: -5 }, { x: 0, y: 0 }, { x: 0, y: 11 }, { x: -10, y: 5 }], rgba(pal.satBodyLeft, 1), null);
    drawPoly([{ x: 10, y: -5 }, { x: 0, y: 0 }, { x: 0, y: 11 }, { x: 10, y: 5 }], rgba(pal.satBodyRight, 1), null);

    ctx.beginPath();
    ctx.ellipse(0, 11, 4.5, 2.2, 0, 0, Math.PI * 2);
    ctx.fillStyle = rgba(pal.champagne, 0.95);
    ctx.fill();

    const led = 0.65 + 0.35 * Math.sin(animTime * 5);
    ctx.beginPath();
    ctx.arc(0, -5, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = rgba(pal.champagne, led);
    ctx.fill();

    ctx.restore();
  }

  /* ------------------------------------------------------------------------
     Main Animation Loop
     ------------------------------------------------------------------------ */
  function frame(now) {
    const dt = Math.min(64, Math.max(0, now - lastTime));
    lastTime = now;

    if (!prefersReduced) {
      animTime += dt / 1000;
    }

    dragYaw = lerp(dragYaw, targetDragYaw, clamp(dt * 0.012, 0, 1));
    const ambientSway = prefersReduced ? 0 : Math.sin(animTime * 0.42) * 0.035;
    const yaw = BASE_YAW + ambientSway + dragYaw;

    if (!isPaused) {
      cycleElapsed += dt;
      if (cycleElapsed >= CYCLE_MS) {
        switchScene((currScene + 1) % SCENES.length);
      }
    }

    if (morphProgress < 1) {
      morphProgress = Math.min(1, morphProgress + dt / MORPH_MS);
    }
    if (scanSweepT < 1) {
      scanSweepT = Math.min(1, scanSweepT + dt / (MORPH_MS * 1.15));
    }

    const easeT = easeInOutCubic(morphProgress);
    const prevMap = heightmaps[prevScene];
    const currMap = heightmaps[currScene];
    const ws = SCENES.map((s) => sceneWeight(s.id));
    const oceanW = ws[3];
    for (let i = 0; i < GRID_N; i++) {
      const u = gridCoord(i);
      for (let j = 0; j < GRID_N; j++) {
        const k = idx(i, j);
        const wave =
          oceanW > 0.001
            ? oceanWaveOffset(u, gridCoord(j), animTime) * oceanW
            : 0;
        currentHeights[k] = lerp(prevMap[k], currMap[k], easeT) + wave;
      }
    }

    const sweepFrac = clamp(cycleElapsed / CYCLE_MS, 0, 1);
    if (progressFill) {
      progressFill.style.width = `${(sweepFrac * 100).toFixed(2)}%`;
    }

    const pal = getPalette();
    const project = makeProjector(yaw);
    const passT = prefersReduced
      ? 0.5
      : currScene % 2 === 0
        ? sweepFrac
        : 1 - sweepFrac;
    const uOrb = prefersReduced ? 0.5 : lerp(0.24, 0.76, passT);
    const swathV = prefersReduced ? 0.0 : lerp(-0.74, 0.74, passT);

    ctx.clearRect(0, 0, width, height);
    drawGroundShadow(pal);
    drawTerrainAndSkirts(project, pal, ws, swathV);

    drawCoastlineProps(project, pal, ws[0]);
    drawForestProps(project, pal, ws[1]);
    drawPlumeProps(project, pal, ws[2]);
    drawOceanProps(project, pal, ws[3]);
    drawDunesProps(project, pal, ws[4]);
    drawGlacierProps(project, pal, ws[5]);
    drawSolarProps(project, pal, ws[6]);
    drawLandslideProps(project, pal, ws[7]);
    drawJammingProps(project, pal, ws[8]);

    drawSatelliteAndBeam(project, pal, swathV, uOrb, passT);

    window.requestAnimationFrame(frame);
  }

  window.requestAnimationFrame(frame);
})();
