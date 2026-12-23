# Standardized Project Template

Drop-in starter for adding any new project case study with the **exact** same visual system, gold CTAs (`#d4953a`), top pipeline pill strip, dynamically aligned `552 × 136` legend box (`#stage-hud`), standardized invisible animation frame (`#anim-frame`), bottom caption auto-wrapping, centered Canonical Evidence Summary, and single-viewport Figures grid.

## Shared Assets (already wired — do not duplicate)
- `assets/css/ev-reference.css` — Canonical Evidence Summary card, table, provenance badges, schematic figure & `Figures ↓` CTA
- `assets/css/deck-mode.css` — Top single-row pill strip, single-line centered chapter headers, RHS padding & spacing, `#gallery-s` auto-balanced figure grids (6 → 3×2, 8 → 4×2, 9 → 3×3, 10–12 → 4×3), single-row KPI strip with zero ellipsis, `#d4953a` gold button unification
- `assets/js/deck-mode.js` — Keyboard (`←`/`→`) & swipe navigation, dynamic `alignStageHud()` (locks `#stage-hud` / `.hud-sync` beside RHS `h2` on every viewport size), `wrapBottomSvgCaptions()`, and `fitAnimationBox()` (`#anim-frame`)

## Add a New Project in 3 Steps
1. Copy `templates/project-template.html` → `projects/<slug>/index.html`.
2. Edit only the hero metadata, `#ev-canonical-section` table/schematic, `#dual-use` cards, and the `PROJECT` JS object (recommended: **10 mechanism chapters + 1 closing Benchmarks chapter**).
3. Link `projects/<slug>/` from `index.html` (and bump `?v=` on CSS/JS links if you ever edit the shared assets).

## Design Guardrails
- **Gold buttons**: Always `#d4953a` with `#0b0b0e` ink (handled automatically by `deck-mode.css`).
- **No `...` truncation**: Keep top pill labels concise so all 11 fit on one row (`scrollWidth <= clientWidth`).
- **SVG Legend (`drawHud`)**: Always `x: 24, y: 12, width: 552, height: 136`, lines at `y = 38, 66, 94, 122`, `text-anchor="middle"` at `x: 300`, `font-size: 16 / 15.5 / 15 / 15`.
- **Honest provenance**: Use `.ev-tag` (Real EO), `.ev-tag--proxy` (Proxy), and `.ev-tag--sim` (Simulation / Benchmarked) badges to separate observations from simulations.
