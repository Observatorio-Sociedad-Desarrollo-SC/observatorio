/**
 * Lazy stylesheet ONLY for map-heavy components (`maps.js`, `world-map.js`).
 * Keeps non-map dashboards free of Leaflet, choropleth drawer, and world map CSS.
 */

const MAP_CSS = `
/* ── Leaflet Choropleth & Point Map Workspace + Accessible Detail Drawer ── */
.map-stage { display: flex; flex-direction: column; flex: 1 1 auto; min-block-size: 0; inline-size: 100%; }
.map-legend-scale { display: inline-flex; align-items: center; gap: 0.35rem; font-variant-numeric: tabular-nums; }
.map-legend-ramp { display: inline-block; inline-size: 86px; block-size: 8px; border-radius: 999px; }
.leaflet-map-container { width: 100%; border: 0; border-radius: 0; z-index: 1; background: var(--canvas); }
.leaflet-map-container.is-fill { flex: 1 1 auto; min-block-size: 200px; height: 100%; }
.map-popup { font-family: var(--font-sans); font-size: calc(0.85rem * var(--a11y-text-scale, 1)); line-height: calc(1.38 * var(--lh-scale)); max-width: 260px; color: var(--ink); }
.map-popup-title { font-weight: 700; margin-bottom: 2px; }
.map-popup-rate { font-weight: 600; margin-bottom: 6px; }
.map-popup-list { max-height: 140px; overflow-y: auto; padding-top: 4px; }
.map-popup-item { margin-bottom: 5px; padding-bottom: 4px; }
.map-popup-meta { color: var(--muted); font-size: 0.92em; }
.map-popup-val { color: var(--sc-blue); font-weight: 600; }

.terr-root.is-map-stage { overflow: hidden; }

.terr-map-shell {
  container-type: inline-size;
  flex: 1 1 auto;
  inline-size: 100%;
  min-block-size: 18rem;
  display: flex;
  flex-direction: column;
}

.terr-map-workspace {
  flex: 1 1 auto;
  min-block-size: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  position: relative;
  overflow: hidden;
}

.terr-map-surface {
  position: relative;
  overflow: hidden;
  background: var(--canvas);
}

.terr-map-surface .leaflet-container {
  background: var(--canvas);
  font-family: var(--font-brand);
}

.terr-map-surface .leaflet-tile-pane {
  filter: brightness(1.08) contrast(1.06);
}

.terr-map-surface .leaflet-control-attribution {
  background: color-mix(in oklab, var(--canvas) 82%, transparent);
  color: var(--sc-muted);
  font-size: 0.75rem;
  padding: 2px 6px;
}

.terr-map-surface .leaflet-tooltip {
  padding: 0.54rem 0.76rem;
  border: 1px solid var(--sc-border-strong);
  border-inline-start: 3.5px solid var(--sc-blue);
  border-radius: 6px;
  background: color-mix(in oklab, var(--canvas) 98%, transparent);
  color: var(--sc-black);
  font-family: var(--font-brand);
  font-size: calc(0.8rem * var(--a11y-text-scale, 1));
  line-height: calc(1.38 * var(--lh-scale));
  min-inline-size: 13em;
  max-inline-size: min(26.5em, calc(100vw - 16px));
  white-space: normal;
  box-shadow: var(--shadow-tooltip);
}

.terr-map-surface .leaflet-tooltip-top::before {
  border-top-color: var(--sc-border-strong);
}

.terr-map-surface .terr-map-controls {
  inset-block-start: 0.65rem;
  inset-inline-end: 0.75rem;
  z-index: 500;
}

.terr-map-pane {
  grid-area: 1 / 1;
  min-block-size: 20rem;
  block-size: 100%;
  transform: translateY(0);
  opacity: 1;
  visibility: visible;
}

@media (prefers-reduced-motion: no-preference) {
  .terr-map-pane {
    transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.26s ease, visibility 0s linear 0s;
  }
}

.terr-map-workspace.is-detail-open .terr-map-pane {
  transform: translateY(-100%);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}

@media (prefers-reduced-motion: no-preference) {
  .terr-map-workspace.is-detail-open .terr-map-pane {
    transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease, visibility 0s linear 0.34s;
  }
}

.terr-leaflet-canvas {
  position: absolute;
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  background: var(--canvas);
}

.terr-map-hint {
  position: absolute;
  inset-block-start: 0.65rem;
  inset-inline-start: 0.75rem;
  z-index: 500;
  background: color-mix(in oklab, var(--canvas) 93%, transparent);
  border-block-end: 2px solid var(--sc-black);
  padding: 0.24rem 0.6rem;
  font-size: calc(0.8125rem * var(--a11y-text-scale, 1));
  line-height: calc(1.3 * var(--lh-scale));
  font-weight: 600;
  color: var(--sc-black);
  pointer-events: none;
}

.terr-map-evo-btn {
  position: absolute;
  inset-block-start: 0.65rem;
  inset-inline-end: 3.1rem;
  z-index: 500;
  appearance: none;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--subtle);
  color: var(--sc-black);
  font: inherit;
  font-size: 0.84em;
  font-weight: 700;
  padding: 0.3em 0.78em;
  min-block-size: max(2.05em, var(--target-size));
  display: inline-flex;
  align-items: center;
  gap: 0.3em;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.terr-map-evo-btn[hidden] { display: none; }
.terr-map-evo-btn:hover { background: var(--brand-tint); color: var(--sc-blue); }
.terr-map-evo-btn:focus-visible { outline: 2px solid var(--sc-blue); outline-offset: 2px; }

.terr-map-legend {
  position: absolute;
  inset-block-end: 0.75rem;
  inset-inline-start: 0.75rem;
  z-index: 500;
  background: color-mix(in oklab, var(--canvas) 95%, transparent);
  border-block-start: 2px solid var(--sc-black);
  padding: 0.5rem 0.75rem 0.48rem;
  font-size: calc(0.8125rem * var(--a11y-text-scale, 1));
  line-height: calc(1.25 * var(--lh-scale));
  color: var(--sc-black);
  max-inline-size: 24rem;
}

.terr-legend-title { font-weight: 700; margin-block-end: 0.36rem; line-height: calc(1.2 * var(--lh-scale)); }
.terr-legend-mode { font-weight: 500; color: var(--sc-muted); white-space: nowrap; }

.terr-legend-continuous {
  inline-size: 100%;
  min-inline-size: 16.5rem;
  display: flex;
  flex-direction: column;
  gap: 0.16rem;
  font-variant-numeric: tabular-nums;
}

.terr-legend-ramp {
  inline-size: 100%;
  block-size: 10px;
  border-radius: 999px;
  border: 0;
  box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--sc-black) 16%, transparent);
}

.terr-legend-ticks {
  position: relative;
  inline-size: 100%;
  block-size: 1.38em;
  margin-block-start: 0.04rem;
}

.terr-legend-tick {
  position: absolute;
  inset-inline-start: var(--pos, 0%);
  inset-block-start: 0;
  transform: translateX(-50%);
  padding-block-start: 0.24rem;
  font-size: 0.92em;
  font-weight: 600;
  line-height: 1.1;
  color: var(--sc-black);
  white-space: nowrap;
}

.terr-legend-tick::before {
  content: "";
  position: absolute;
  inset-block-start: -0.05rem;
  inset-inline-start: 50%;
  inline-size: 1px;
  block-size: 0.22rem;
  background: color-mix(in oklab, var(--sc-black) 45%, transparent);
  transform: translateX(-50%);
}

.terr-legend-tick.is-start { transform: none; }
.terr-legend-tick.is-start::before { inset-inline-start: 0; transform: none; }

.terr-legend-null {
  margin-block-start: 0.32rem;
  padding-block-start: 0.26rem;
  border-block-start: 1px solid var(--sc-border);
}

.terr-legend-items { display: flex; flex-direction: column; gap: 0.14rem; }
.terr-legend-row { display: flex; align-items: center; gap: 0.4rem; }

.terr-legend-swatch {
  inline-size: 13px;
  block-size: 9px;
  flex: 0 0 13px;
  border: 1px solid color-mix(in oklab, var(--sc-black) 16%, transparent);
}

.terr-legend-swatch.is-dot {
  inline-size: 10px;
  block-size: 10px;
  flex-basis: 10px;
  border-radius: 50%;
}

.terr-legend-swatch.is-suppressed {
  background: repeating-linear-gradient(
    -45deg,
    var(--sc-border),
    var(--sc-border) 3px,
    var(--sc-surface) 3px,
    var(--sc-surface) 6px
  );
}

/* Detail Drawer */
.terr-detail-pane {
  --detail-gutter: clamp(1.25em, calc((100cqi - 66em) / 3), 4.5em);
  grid-area: 1 / 1;
  container-type: inline-size;
  min-inline-size: 0;
  min-block-size: 0;
  block-size: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: var(--canvas);
  transform: translateY(100%);
  opacity: 0;
  visibility: hidden;
  pointer-events: none;
}

@media (prefers-reduced-motion: no-preference) {
  .terr-detail-pane {
    transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease, visibility 0s linear 0.34s;
  }
}

.terr-map-workspace.is-detail-open .terr-detail-pane {
  transform: translateY(0);
  opacity: 1;
  visibility: visible;
  pointer-events: auto;
}

@media (prefers-reduced-motion: no-preference) {
  .terr-map-workspace.is-detail-open .terr-detail-pane {
    transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.26s ease, visibility 0s linear 0s;
  }
}

.terr-detail-head {
  flex: 0 0 auto;
  inline-size: 100%;
  padding: 0.35em 0 0.2em;
  display: flex;
  flex-direction: column;
  gap: 0.35em;
}

.terr-detail-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.45em 1.2em;
}

.terr-breadcrumb > ol {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.3em 0.45em;
}

.terr-breadcrumb > ol > li {
  display: inline-flex;
  align-items: center;
  gap: 0.45em;
}

.terr-breadcrumb > ol > li + li::before {
  content: "›" / "";
  color: var(--sc-gray);
  font-size: 0.95em;
  line-height: 1;
}

.terr-back-map-btn {
  appearance: none;
  border: 0;
  border-radius: 999px;
  background: var(--sc-surface);
  color: var(--sc-blue);
  font: inherit;
  font-size: 0.8em;
  font-weight: 700;
  padding: 0.28em 0.75em 0.28em 0.6em;
  min-block-size: max(2em, var(--target-size));
  display: inline-flex;
  align-items: center;
  gap: 0.35em;
  cursor: pointer;
  white-space: nowrap;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.terr-back-map-btn:hover { background: var(--brand-tint); color: var(--brand-dark); }

.terr-back-map-btn:focus-visible,
.terr-crumb-link:focus-visible,
.terr-crumb-current:focus-visible {
  position: relative;
  z-index: 1;
  outline: 2px solid var(--sc-blue);
  outline-offset: 2px;
}

.terr-crumb-link,
.terr-crumb-current {
  appearance: none;
  border: 0;
  background: transparent;
  font: inherit;
  font-size: 0.82em;
  padding: 0.18em 0.25em;
  min-block-size: max(1.9em, var(--target-size));
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
}

.terr-crumb-link {
  color: var(--sc-muted);
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;
  text-decoration-color: transparent;
  text-underline-offset: 3px;
  transition: color 0.14s ease, text-decoration-color 0.14s ease;
}

.terr-crumb-link:hover { color: var(--brand-dark); text-decoration-color: currentColor; }
.terr-crumb-current { color: var(--sc-black); font-weight: 700; cursor: default; }
.terr-crumb-link span,
.terr-crumb-current span { font-weight: 500; color: var(--sc-muted); margin-inline-start: 0.28em; }

.terr-detail-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.55em 0.9em; flex-shrink: 0; }
.terr-quick-switch { display: inline-flex; align-items: center; gap: 0.45em; }
.terr-quick-switch label { font-size: 0.78em; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em; color: var(--sc-muted); white-space: nowrap; }

.terr-quick-switch select {
  font: inherit;
  font-size: 0.88em;
  font-weight: 600;
  color: var(--sc-blue);
  background: var(--sc-surface);
  border: 0;
  border-radius: 999px;
  padding: 0.26em 0.78em;
  min-block-size: max(2em, var(--target-size));
  max-inline-size: 16em;
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.terr-quick-switch select:hover { background: var(--brand-tint); color: var(--brand-dark); }

.terr-detail-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: flex-start;
  text-align: start;
  gap: 0.18em 0.8em;
}

.terr-detail-title { font-size: 1.24em; font-weight: 700; color: var(--sc-black); line-height: calc(1.14 * var(--lh-scale)); letter-spacing: -0.015em; }
.terr-detail-title span { font-weight: 500; color: var(--sc-muted); font-size: 0.78em; }

.terr-inline-link {
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--brand-dark);
  font: inherit;
  font-size: 0.8em;
  font-weight: 700;
  padding: 0.2rem 0.25rem;
  min-block-size: max(1.9em, var(--target-size));
  cursor: pointer;
  white-space: nowrap;
}

.terr-inline-link:hover { text-decoration: underline; text-underline-offset: 2px; }

.terr-tabs { flex: 1 1 0; min-block-size: 0; display: flex; flex-direction: column; }

.terr-tablist {
  inline-size: 100%;
  display: flex;
  flex-wrap: nowrap;
  justify-content: flex-start;
  overflow-x: auto;
  scrollbar-width: none;
  scroll-snap-type: inline proximity;
  scroll-padding-inline: 1.75rem;
  padding-inline: 0;
  gap: 0.4em;
  --fade-size: 1.75rem;
  --fade-dir: right;
  --fade-start-pos: 0;
  --fade-end-pos: 100%;
  mask:
    linear-gradient(black, black) no-clip subtract,
    linear-gradient(to var(--fade-dir), black, transparent) var(--fade-start-pos) 0 / var(--fade-start) 100% no-repeat no-clip,
    linear-gradient(to var(--fade-dir), transparent, black) var(--fade-end-pos) 0 / var(--fade-end) 100% no-repeat no-clip;
  animation: terr-reveal-fade-start linear both, terr-hide-fade-end linear both;
  animation-timeline: scroll(self inline);
  animation-range: 0 var(--fade-size), calc(100% - var(--fade-size)) 100%;
}

.terr-tablist::-webkit-scrollbar { display: none; }

.terr-tab {
  position: relative;
  flex: none;
  scroll-snap-align: start;
  appearance: none;
  border: 0;
  background: transparent;
  color: var(--sc-muted);
  font: inherit;
  font-size: 0.86em;
  font-weight: 600;
  padding: 0.42em 0.85em;
  min-block-size: max(2.15em, var(--target-size));
  cursor: pointer;
  white-space: nowrap;
  transition: color 0.14s ease;
}

.terr-tab:hover { color: var(--sc-black); }
.terr-tab[aria-selected="true"] { color: var(--sc-blue); }
.terr-tab[aria-selected="true"]::after {
  content: "";
  position: absolute;
  inset: auto 0.35em 0;
  border-block-end: 3px solid var(--sc-blue);
  border-radius: 2px;
}

.terr-tabpanels { flex: 1 1 0; min-block-size: 0; overflow-y: auto; display: flex; flex-direction: column; }
.terr-tabpanel { flex: 1 0 auto; min-block-size: 0; display: flex; flex-direction: column; }
.terr-tabpanel[hidden] { pointer-events: none; user-select: none; z-index: 0; }
.terr-tabpanel:not([hidden]) { position: relative; z-index: 1; }
.terr-tabpanel[hidden="until-found"] { flex: 0 0 0; block-size: 0; overflow: hidden; }

.terr-tabpanel-inner {
  position: relative;
  flex: 1 0 auto;
  min-block-size: 0;
  inline-size: 100%;
  padding: 0.35em 0;
  display: flex;
  flex-direction: column;
  justify-content: space-evenly;
  gap: 0.8em;
}

.terr-detail-kpi-row {
  flex: 0 0 auto;
  inline-size: 100%;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, max-content));
  justify-content: space-evenly;
  align-items: start;
  column-gap: 1.25em;
  row-gap: 1em;
  padding-inline: 1.1em;
}

.terr-detail-kpi-row--3 { grid-template-columns: repeat(3, minmax(0, max-content)); }
.terr-detail-kpi-row--4 { grid-template-columns: repeat(4, minmax(0, max-content)); }
.terr-detail-kpi-row .kpi-value { font-size: 1.96em; margin-block-end: 0.24em; }

.terr-detail-resumen-split,
.terr-detail-cols-2,
.terr-detail-cols-3 {
  flex: 0 1 auto;
  min-block-size: 0;
  inline-size: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  padding-inline: var(--detail-gutter);
  column-gap: var(--detail-gutter);
  row-gap: 1em;
  align-items: safe center;
}

.terr-col-stack { min-inline-size: 0; display: flex; flex-direction: column; justify-content: space-evenly; gap: 1.25em; }
.terr-detail-cols-3 > .terr-col { justify-content: center; }
.terr-detail-cols-3 .terr-block-title { font-size: 0.92em; }

@container (min-width: 48rem) {
  .terr-detail-resumen-split { grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); align-items: stretch; }
  .terr-detail-resumen-split--map { grid-template-columns: minmax(0, 1.05fr) minmax(0, 1.28fr); }
  .terr-detail-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: center; }
  .terr-detail-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: clamp(1.5em, 2.8cqi, 3em); align-items: stretch; }
}

@container (max-width: 47.99rem) {
  .terr-detail-kpi-row,
  .terr-detail-kpi-row--3,
  .terr-detail-kpi-row--4 { grid-template-columns: repeat(2, minmax(0, max-content)); }
}

@container (max-width: 24rem) {
  .terr-detail-kpi-row,
  .terr-detail-kpi-row--3,
  .terr-detail-kpi-row--4 { grid-template-columns: minmax(0, 1fr); justify-content: stretch; }
}

.terr-callout-note {
  font-size: 0.86em;
  color: var(--sc-muted);
  line-height: calc(1.5 * var(--lh-scale));
  max-inline-size: 56ch;
  margin-block: auto;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.45em;
}

/* ── Interactive SVG World Choropleth ── */
.terr-col--worldmap { block-size: 100%; gap: 0.4em; }

.terr-wmap-stage {
  position: relative;
  flex: 1 1 auto;
  min-block-size: 10.5em;
  inline-size: 100%;
  background: transparent;
  overflow: hidden;
  user-select: none;
  touch-action: pan-y;
}

.terr-wmap-stage:focus-visible { outline: 2px solid var(--sc-blue); outline-offset: 2px; }
.terr-wmap-stage.is-zoomed { cursor: grab; touch-action: none; }
.terr-wmap-stage.is-dragging { cursor: grabbing; }
.terr-wmap-canvas { inline-size: 100%; block-size: 100%; display: flex; align-items: center; justify-content: center; }
.terr-wmap-svg { display: block; inline-size: 100%; block-size: auto; max-block-size: 100%; }

.terr-wmap-country {
  stroke: var(--canvas);
  stroke-width: 0.55;
  vector-effect: non-scaling-stroke;
  transition: fill-opacity 0.14s ease, stroke 0.14s ease;
}

.terr-wmap-country.is-ref { stroke: var(--sc-border-strong); stroke-width: 0.65; }
.terr-wmap-country.is-data { cursor: pointer; }
.terr-wmap-country.is-active { stroke: var(--sc-black); stroke-width: 1.4; }

.terr-wmap-badge { cursor: pointer; outline: none; }
.terr-wmap-badge rect {
  fill: color-mix(in oklab, var(--canvas) 96%, transparent);
  stroke: color-mix(in oklab, var(--sc-black) 28%, transparent);
  transition: fill 0.14s ease, stroke 0.14s ease;
}
.terr-wmap-badge.is-lead rect { stroke: var(--sc-blue); }
.terr-wmap-badge.is-active rect,
.terr-wmap-badge:hover rect,
.terr-wmap-badge:focus-visible rect { fill: var(--brand-tint); stroke: var(--sc-blue); }

.terr-wmap-badge text {
  fill: var(--sc-black);
  font-family: var(--font-brand);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
  pointer-events: none;
  transition: fill 0.14s ease;
}

.terr-wmap-badge.is-lead text,
.terr-wmap-badge.is-active text,
.terr-wmap-badge:hover text,
.terr-wmap-badge:focus-visible text { fill: var(--tone-blue-deep); }

.terr-map-controls {
  position: absolute;
  inset-block-start: 0.2rem;
  inset-inline-end: 0.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  z-index: 2;
}

.terr-map-ctrl {
  inline-size: 1.75rem;
  block-size: 1.75rem;
  min-inline-size: 28px;
  min-block-size: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: var(--radius-sm);
  background: var(--subtle);
  color: var(--sc-black);
  cursor: pointer;
  transition: background-color 0.14s ease, color 0.14s ease;
}

.terr-map-ctrl svg { inline-size: 0.85rem; block-size: 0.85rem; }
.terr-map-ctrl:hover:not(:disabled) { background: var(--brand-tint); color: var(--sc-blue); }
.terr-map-ctrl:focus-visible { outline: 2px solid var(--sc-blue); outline-offset: 2px; }
.terr-map-ctrl:disabled { color: color-mix(in oklab, var(--sc-black) 28%, transparent); cursor: default; }

.terr-wmap-stage .terr-map-legend {
  inset-block-end: 0.25rem;
  inset-inline-start: 0.1rem;
  z-index: 2;
  padding: 0.42rem 0.65rem 0.4rem;
  font-size: 0.84em;
  max-inline-size: 19rem;
  pointer-events: none;
}

.terr-wmap-stage .terr-legend-continuous { min-inline-size: 13.5rem; }

@media (forced-colors: active) {
  .terr-legend-ramp { forced-color-adjust: none; border: 1px solid CanvasText; box-shadow: none; }
  .terr-legend-tick::before { background: CanvasText; }
  .terr-back-map-btn { border: 1px solid ButtonText; }
  .terr-crumb-current[aria-current="page"] { text-decoration: underline; }
}

@container visual-area (inline-size < 52rem) {
  .view-deck .grid.grid-weighted:has(.map-stage) .leaflet-map-container.is-fill {
    height: clamp(280px, 48dvh, 440px);
    min-block-size: 280px;
  }
}

@media screen and (max-aspect-ratio: 5 / 4) {
  html:not([data-a11y-desktop-shell="true"]) .view-deck .leaflet-map-container.is-fill { height: clamp(280px, 48dvh, 460px); min-block-size: 280px; }
}
@media screen and (max-width: 59.999rem), screen and (max-height: 539.98px) {
  .view-deck .leaflet-map-container.is-fill { height: clamp(280px, 48dvh, 460px); min-block-size: 280px; }
}

html:is([data-a11y-contrast="dark"], [data-a11y-contrast="high"]) :is(.terr-map-hint, .terr-map-legend) {
  background: var(--surface);
  color: var(--ink);
  border-color: var(--sc-border-strong);
}

html:is([data-a11y-contrast="dark"], [data-a11y-contrast="high"]) :is(.terr-map-surface, .terr-map-surface .leaflet-container, .terr-leaflet-canvas, .leaflet-map-container) {
  background: var(--canvas);
}

html[data-a11y-contrast="high"] .terr-inline-link {
  color: #ffff00;
  text-decoration: underline;
  text-underline-offset: 0.2em;
}
`;

const MAP_STYLE_ID = "obs-map-styles";

export function ensureMapStyles() {
  if (typeof document === "undefined") return;
  let st = document.getElementById(MAP_STYLE_ID);
  if (!st) {
    st = document.createElement("style");
    st.id = MAP_STYLE_ID;
    document.head.appendChild(st);
  }
  if (st.textContent !== MAP_CSS) st.textContent = MAP_CSS;
}
