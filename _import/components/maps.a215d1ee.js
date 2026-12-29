/**
 * Dedicated Leaflet Choropleth Map + Accessible Tabbed Detail Drawer entry point.
 * Isolated from `components/index.js` so non-map dashboards do not bundle Leaflet or map styles.
 * Callers supply GeoJSON layer specs and declarative detail tab descriptors.
 */

import L from "../../_npm/leaflet@1.9.4/b6187c6b.js";
import { attachRankBarTooltips, renderRankBarsHtml } from "./bars.99dc83e0.js";
import { createAccessibleTabs } from "./dom.515bfffe.js";
import { attachPyramidTooltips, renderPyramidSvgHtml } from "./pyramid.a8a5251c.js";
import { renderKpiCellHtml } from "./kpi.5c02f6c5.js";
import { ensureMapStyles } from "./map-styles.04aea6aa.js";
import {
  colorForScale,
  computeChoroplethScale,
  createMapZoomControls,
  formatSourceMeta,
  renderChoroplethLegendHtml,
} from "./territorial-shared.910eb4ca.js";
import {
  PERCENT_SCALE_STOPS,
  SANTACRUZ_PALETTE,
  escapeHtml,
  formatValue,
  isItemActive,
  percentColor,
  readableInkColor,
} from "./theme.5f229fee.js";

const IGN_BASE_GRIS_URL =
  "https://www.ign.es/wmts/ign-base?service=WMTS&request=GetTile&version=1.0.0" +
  "&layer=IGNBase-gris&style=default&tilematrixset=GoogleMapsCompatible" +
  "&tilematrix={z}&tilerow={y}&tilecol={x}&format=image/jpeg";

function createIgnBaseLayer({ opacity = 1, maxZoom = 18 } = {}) {
  return L.tileLayer(IGN_BASE_GRIS_URL, {
    attribution: "&copy; IGN España",
    maxNativeZoom: 19,
    maxZoom,
    opacity,
  });
}

/**
 * Shared Leaflet map lifecycle manager (DRY): single source of truth for
 * official IGNBase-gris tiles, scroll-wheel zoom, zoom-adaptive tile opacity,
 * dynamic minZoom/maxBounds clamping, flat top-right zoom controls, and reflow.
 */
function createManagedLeafletMap({
  stageEl,
  canvasEl,
  center,
  zoom,
  minZoom,
  maxZoom,
  maxMinZoom = 12,
  fitPadding = 26,
  opacityForZoom = (z) => (z <= 12 ? 0.42 : z === 13 ? 0.58 : z === 14 ? 0.78 : 0.94),
} = {}) {
  let map = null;
  let baseTiles = null;
  let fullBounds = null;
  let homeBounds = null;

  const fitOptions = (animate = true) => ({
    padding: [fitPadding, fitPadding],
    maxZoom: Math.min(15, maxZoom),
    animate,
  });

  const sync = () => {
    if (!map) return;
    const z = map.getZoom();
    const curMin = map.getMinZoom();
    if (baseTiles) baseTiles.setOpacity(opacityForZoom(z));
    controls.sync({
      canZoomIn: z < maxZoom,
      canZoomOut: z > curMin,
      canReset: Boolean(homeBounds?.isValid()) && z > curMin,
    });
  };

  const applyDynamicMinZoom = () => {
    if (!map || !fullBounds?.isValid()) return;
    const padPx = fitPadding * 2;
    const fittedMin = Math.max(
      minZoom,
      Math.min(maxMinZoom, Math.floor(map.getBoundsZoom(fullBounds, false, L.point(padPx, padPx))))
    );
    map.setMinZoom(fittedMin);
  };

  const controls = createMapZoomControls({
    onZoomIn: () => map?.zoomIn(),
    onZoomOut: () => map?.zoomOut(),
    onReset: () => {
      if (map && homeBounds?.isValid()) map.fitBounds(homeBounds, fitOptions(true));
    },
  });
  stageEl.appendChild(controls.element);

  const ensure = () => {
    if (map) return map;
    if (typeof L?.map !== "function") return null;
    map = L.map(canvasEl, {
      center,
      zoom,
      minZoom,
      maxZoom,
      maxBoundsViscosity: 0.85,
      zoomControl: false,
      scrollWheelZoom: true,
      preferCanvas: true,
    });
    baseTiles = createIgnBaseLayer({ opacity: opacityForZoom(zoom), maxZoom });
    baseTiles.on("tileerror", () => { canvasEl.style.background = "var(--canvas)"; });
    baseTiles.addTo(map);
    map.on("zoomend", sync);
    sync();
    return map;
  };

  const setBounds = ({ full = null, home = null, fit = false, animate = false } = {}) => {
    if (!map) return;
    if (home?.isValid?.()) homeBounds = home;
    if (full?.isValid?.()) {
      fullBounds = full;
      map.setMaxBounds(fullBounds.pad(0.45));
      applyDynamicMinZoom();
    }
    if (fit && homeBounds?.isValid()) {
      map.fitBounds(homeBounds, fitOptions(animate));
    }
    sync();
  };

  const reflow = ({ bounds = null, animate = true } = {}) => {
    if (!map || !canvasEl.isConnected) return;
    map.invalidateSize({ animate: false });
    applyDynamicMinZoom();
    if (bounds?.isValid?.()) map.fitBounds(bounds, fitOptions(animate));
    sync();
  };

  return {
    get map() { return map; },
    get fullBounds() { return fullBounds; },
    get homeBounds() { return homeBounds; },
    ensure,
    setBounds,
    reflow,
    sync,
  };
}

function renderDetailBlock(block) {
  if (!block) return "";
  if (block.type === "stack") {
    return `<div class="terr-col-stack">${(block.blocks || []).map(renderDetailBlock).join("")}</div>`;
  }
  if (block.type === "callout") {
    const act = block.action
      ? `<button type="button" class="terr-inline-link" data-drill-type="${escapeHtml(block.action.drillType)}" data-drill-id="${escapeHtml(block.action.drillId)}">${escapeHtml(block.action.label)}</button>`
      : "";
    return `
      <div class="terr-col">
        <div class="terr-callout-note">
          <p><strong>${escapeHtml(block.title || "")}</strong> ${escapeHtml(block.text || "")}</p>
          ${act}
        </div>
      </div>
    `;
  }
  const sourceMeta = formatSourceMeta(block.source);
  const headHtml = `
    <div>
      <h4 class="terr-block-title">${escapeHtml(block.title || "")}${sourceMeta ? ` <span>${escapeHtml(sourceMeta)}</span>` : ""}</h4>
      ${block.subtitle ? `<p class="terr-block-sub">${escapeHtml(block.subtitle)}</p>` : ""}
    </div>
  `;
  if (block.type === "pyramid") {
    return `
      <div class="terr-col terr-col--pyramid">
        ${headHtml}
        ${renderPyramidSvgHtml(block.data, { ageLabels: block.ageLabels, ariaLabel: block.ariaLabel || block.title || "Pirámide" })}
      </div>
    `;
  }
  const cls = block.isRankCol ? "terr-col terr-col--rank" : "terr-col";
  return `
    <div class="${cls}">
      ${headHtml}
      ${renderRankBarsHtml(block.items, {
        suffix: block.suffix || "",
        totalForPct: block.totalForPct || null,
        scaleMax: block.scaleMax || null,
        emptyText: block.emptyText || "Sin datos disponibles para este ejercicio.",
        metricLabel: block.metricLabel || block.title || "",
        baseLabel: block.baseLabel || "",
        baseValue: block.baseValue || "",
      })}
    </div>
  `;
}

function renderDetailTabContent(tab) {
  const frag = document.createDocumentFragment();
  const kpis = tab.kpis || [];
  const kpiCols = tab.kpiCols || kpis.length;
  if (kpis.length) {
    const kpiRow = document.createElement("div");
    kpiRow.className = `terr-detail-kpi-row terr-detail-kpi-row--${kpiCols}`;
    kpiRow.innerHTML = kpis.map((k) => renderKpiCellHtml({ ...k, headingTag: "h4" })).join("");
    frag.appendChild(kpiRow);
  }
  const layoutClass = {
    "pyramid-rank": "terr-detail-resumen-split",
    "pyramid-map": "terr-detail-resumen-split terr-detail-resumen-split--map",
    "cols-2": "terr-detail-cols-2",
    "cols-3": "terr-detail-cols-3",
  }[tab.layout] || "terr-detail-cols-2";
  const grid = document.createElement("div");
  grid.className = layoutClass;
  for (const block of tab.blocks || []) {
    if (!block) continue;
    if (block.type === "element" && block.element instanceof Node) {
      grid.appendChild(block.element);
    } else {
      grid.insertAdjacentHTML("beforeend", renderDetailBlock(block));
    }
  }
  attachPyramidTooltips(grid);
  frag.appendChild(grid);
  return frag;
}

/** Accessible single-row scrolling tabs with keyboard navigation and find-in-page support. */
function buildAccessibleTabs({ ariaLabel, tabs, activeId = null, onSelectTab = null }) {
  const wrap = document.createElement("div");
  wrap.className = "terr-tabs";
  const renderedTabs = tabs.map((t) => {
    const inner = document.createElement("div");
    inner.className = "terr-tabpanel-inner";
    inner.appendChild(renderDetailTabContent(t));
    attachRankBarTooltips(inner);
    return { id: t.id, label: t.label, node: inner };
  });
  const { tablist, panelsWrap } = createAccessibleTabs({
    idPrefix: "terr-tab",
    ariaLabel,
    tabs: renderedTabs,
    activeId,
    onChange: onSelectTab,
    tablistClass: "terr-tablist",
    tabClass: "terr-tab",
    panelsClass: "terr-tabpanels",
    panelClass: "terr-tabpanel",
    scrollTabIntoView: true,
    resetPanelsScroll: false,
  });
  wrap.append(tablist, panelsWrap);
  return wrap;
}

/**
 * Interactive Leaflet choropleth map with accessible tabbed detail drawer.
 */
export function createChoroplethMapView({
  initialState = {},
  center = [28.468, -16.256],
  zoom = 12,
  minZoom = 11,
  maxZoom = 16,
  hintText = "Haz clic en una región para abrir su ficha territorial",
  getLayerSpec,
  buildDetail,
  onJumpToEvolution = null,
} = {}) {
  ensureMapStyles();

  const state = {
    ...initialState,
    selected: null,
    activeDetailTab: null,
  };

  const root = document.createElement("div");
  root.className = "terr-root is-map-stage";
  root.setAttribute("data-deck-reflow", "");

  const mapShell = document.createElement("div");
  mapShell.className = "terr-map-shell";
  const workspace = document.createElement("div");
  workspace.className = "terr-map-workspace";

  const mapPane = document.createElement("div");
  mapPane.className = "terr-map-pane terr-map-surface";
  const canvas = document.createElement("div");
  canvas.className = "terr-leaflet-canvas";
  const hint = document.createElement("div");
  hint.className = "terr-map-hint";
  hint.textContent = hintText;

  const mapEvoBtn = document.createElement("button");
  mapEvoBtn.type = "button";
  mapEvoBtn.className = "terr-map-evo-btn";
  mapEvoBtn.textContent = "Ver evolución →";
  let currentEvoTarget = null;
  mapEvoBtn.addEventListener("click", () => {
    if (currentEvoTarget && typeof onJumpToEvolution === "function") {
      onJumpToEvolution(currentEvoTarget);
    }
  });

  const legendEl = document.createElement("div");
  legendEl.className = "terr-map-legend";

  let activeLayer = null;
  let selectedBounds = null;

  mapPane.append(canvas, hint, mapEvoBtn, legendEl);
  const managed = createManagedLeafletMap({
    stageEl: mapPane,
    canvasEl: canvas,
    center,
    zoom,
    minZoom,
    maxZoom,
    maxMinZoom: 12,
    fitPadding: 26,
  });

  const detailPane = document.createElement("section");
  detailPane.className = "terr-detail-pane";
  detailPane.setAttribute("aria-label", "Detalle del territorio seleccionado");
  detailPane.inert = true;

  workspace.append(mapPane, detailPane);
  mapShell.appendChild(workspace);
  root.appendChild(mapShell);

  function renderLegend(metric, scale, hasNulls, nullLabel) {
    legendEl.innerHTML = renderChoroplethLegendHtml({
      title: metric.label,
      scale,
      paletteKey: metric.palette,
      unit: metric.unit || "",
      hasNulls,
      nullLabel,
    });
  }

  function scheduleReflow(boundsToFit = null) {
    if (!managed.map) return;
    const run = () => {
      if (!root.isConnected) return;
      managed.reflow({ bounds: boundsToFit, animate: true });
    };
    requestAnimationFrame(() => {
      run();
      setTimeout(run, 280);
    });
  }

  function renderLayer({ fitAll = false } = {}) {
    const m = managed.ensure();
    if (!m) return;
    if (activeLayer) {
      m.removeLayer(activeLayer);
      activeLayer = null;
    }

    const layerSpec = getLayerSpec(state);
    if (!layerSpec) return;
    const {
      features = [],
      scaleFeatures = null,
      getKey,
      getValue,
      getTooltipTitle,
      getSelectionType,
      metric,
      polygonWeight = 0.9,
      nullLabel = "Sin dato",
      evoTarget = null,
    } = layerSpec;

    currentEvoTarget = evoTarget;
    mapEvoBtn.hidden = !evoTarget;
    if (evoTarget) {
      mapEvoBtn.setAttribute("aria-label", `Ver evolución histórica de ${metric.label}`);
      mapEvoBtn.title = `Ver evolución histórica de ${metric.label}`;
    }

    const values = features.map((f) => getValue(f));
    const hasNulls = values.some((v) => v === null || v === undefined);
    const referenceValues = Array.isArray(scaleFeatures) && scaleFeatures.length ? scaleFeatures.map((f) => getValue(f)) : values;
    const scale = computeChoroplethScale(referenceValues);
    renderLegend(metric, scale, hasNulls, nullLabel);

    const selKey = state.selected?.id || null;
    const strokeSelected = resolveCanvasColor("var(--sc-black)", "#1D1D1B");
    const strokeNormal = resolveCanvasColor("var(--canvas)", "#FFFFFF");

    activeLayer = L.geoJSON({ type: "FeatureCollection", features }, {
      style: (feat) => {
        const key = getKey(feat);
        const val = getValue(feat);
        const isSel = selKey && key === selKey;
        return {
          fillColor: colorForScale(val, scale, metric.palette),
          fillOpacity: isSel ? 0.92 : (val === null || val === undefined ? 0.55 : 0.78),
          color: isSel ? strokeSelected : strokeNormal,
          weight: isSel ? 2.6 : polygonWeight,
          dashArray: val === null || val === undefined ? "3 3" : null,
        };
      },
      onEachFeature: (feat, layer) => {
        const key = getKey(feat);
        const val = getValue(feat);
        const title = getTooltipTitle(feat);
        const valLabel = val === null || val === undefined ? nullLabel : metric.fmt(val);
        const dotFill = colorForScale(val, scale, metric.palette);
        layer.bindTooltip(
          `<div class="tt-head"><span>${escapeHtml(title)}</span></div>` +
          `<div class="tt-row tt-primary"><span class="tt-label"><span class="tt-dot" style="background:${dotFill}"></span>${escapeHtml(metric.label)}</span><span class="tt-val">${escapeHtml(valLabel)}</span></div>`,
          { sticky: true, direction: "top", opacity: 1 }
        );
        layer.on("mouseover", () => {
          if (state.selected?.id !== key) layer.setStyle({ weight: 2.2, color: strokeSelected, fillOpacity: 0.88 });
        });
        layer.on("mouseout", () => {
          if (state.selected?.id !== key && activeLayer) activeLayer.resetStyle(layer);
        });
        layer.on("click", () => {
          selectedBounds = layer.getBounds();
          openDrawer({ type: getSelectionType(feat), id: key }, selectedBounds);
        });
      },
    }).addTo(m);

    if (activeLayer.getBounds().isValid()) {
      const bounds = activeLayer.getBounds();
      managed.setBounds({
        home: bounds,
        full: managed.fullBounds ? null : bounds,
      });
      if (fitAll) scheduleReflow(bounds);
    }
  }

  function buildQuickSwitcher(sw) {
    const wrap = document.createElement("div");
    wrap.className = "terr-quick-switch";
    const selectId = `terr-qs-${Math.random().toString(36).slice(2, 8)}`;
    const lbl = document.createElement("label");
    lbl.htmlFor = selectId;
    lbl.textContent = sw.label || "";
    const sel = document.createElement("select");
    sel.id = selectId;
    if (sw.placeholder) {
      const ph = document.createElement("option");
      ph.value = "";
      ph.textContent = sw.placeholder;
      sel.appendChild(ph);
    }
    for (const o of sw.options || []) {
      const opt = document.createElement("option");
      opt.value = o.value;
      opt.textContent = o.label;
      if (o.selected) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener("change", () => {
      if (sel.value && typeof sw.onSelect === "function") {
        const nextSel = sw.onSelect(sel.value);
        if (nextSel) openDrawer(nextSel, null, { focusSwitcher: true });
      }
    });
    wrap.append(lbl, sel);
    return wrap;
  }

  function openDrawer(sel, bounds = null, { focusBack = false, focusSwitcher = false } = {}) {
    state.selected = sel;
    if (bounds) selectedBounds = bounds;
    const detail = buildDetail(sel, state);
    if (!detail) return;

    const wasOpen = workspace.classList.contains("is-detail-open");
    workspace.classList.add("is-detail-open");
    mapPane.inert = true;
    detailPane.inert = false;
    detailPane.replaceChildren();

    const head = document.createElement("header");
    head.className = "terr-detail-head";

    const navBar = document.createElement("div");
    navBar.className = "terr-detail-nav";

    const bcNav = document.createElement("nav");
    bcNav.className = "terr-breadcrumb";
    bcNav.setAttribute("aria-label", "Navegación territorial");
    const bcList = document.createElement("ol");

    const backLi = document.createElement("li");
    const backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.className = "terr-back-map-btn";
    backBtn.innerHTML = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5"/></svg><span>Volver al mapa</span>`;
    backBtn.addEventListener("click", () => closeDrawer({ focusMap: true }));
    backLi.appendChild(backBtn);
    bcList.appendChild(backLi);

    if (detail.parentCrumb) {
      const parentLi = document.createElement("li");
      const parentBtn = document.createElement("button");
      parentBtn.type = "button";
      parentBtn.className = "terr-crumb-link";
      parentBtn.innerHTML = detail.parentCrumb.labelRef
        ? `${escapeHtml(detail.parentCrumb.label)} <span>(${escapeHtml(detail.parentCrumb.labelRef)})</span>`
        : escapeHtml(detail.parentCrumb.label);
      parentBtn.addEventListener("click", () => openDrawer(detail.parentCrumb.sel, null));
      parentLi.appendChild(parentBtn);
      bcList.appendChild(parentLi);
    }

    const titleHtml = detail.titleRef
      ? `${escapeHtml(detail.title)} <span>(${escapeHtml(detail.titleRef)})</span>`
      : escapeHtml(detail.title);
    const curLi = document.createElement("li");
    const curBtn = document.createElement("button");
    curBtn.type = "button";
    curBtn.className = "terr-crumb-current";
    curBtn.setAttribute("aria-current", "page");
    curBtn.innerHTML = titleHtml;
    curLi.appendChild(curBtn);
    bcList.appendChild(curLi);
    bcNav.appendChild(bcList);

    const actions = document.createElement("div");
    actions.className = "terr-detail-actions";
    if (detail.switcher) actions.appendChild(buildQuickSwitcher(detail.switcher));

    navBar.append(bcNav, actions);
    head.appendChild(navBar);

    const titleBlock = document.createElement("div");
    titleBlock.className = "terr-detail-title-row";
    titleBlock.innerHTML = `<h3 class="terr-detail-title">${titleHtml}</h3>`;
    head.appendChild(titleBlock);

    const tabsWidget = buildAccessibleTabs({
      ariaLabel: `Indicadores de ${detail.title}`,
      tabs: detail.tabs || [],
      activeId: state.activeDetailTab,
      onSelectTab: (tabId) => { state.activeDetailTab = tabId; },
    });

    tabsWidget.querySelectorAll("button[data-drill-type]").forEach((btn) => {
      btn.addEventListener("click", () => {
        openDrawer({ type: btn.dataset.drillType, id: btn.dataset.drillId }, null);
      });
    });

    detailPane.append(head, tabsWidget);
    if (focusSwitcher) {
      detailPane.querySelector(".terr-quick-switch select")?.focus({ preventScroll: true });
    } else if (!wasOpen || focusBack) {
      backBtn.focus({ preventScroll: true });
    }
  }

  function closeDrawer({ focusMap = false } = {}) {
    state.selected = null;
    selectedBounds = null;
    workspace.classList.remove("is-detail-open");
    mapPane.inert = false;
    detailPane.inert = true;
    renderLayer({ fitAll: false });
    scheduleReflow(activeLayer?.getBounds?.()?.isValid?.() ? activeLayer.getBounds() : null);
    if (focusMap && canvas) canvas.focus({ preventScroll: true });
  }

  detailPane.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && workspace.classList.contains("is-detail-open")) {
      e.preventDefault();
      e.stopPropagation();
      closeDrawer({ focusMap: true });
    }
  });

  root.addEventListener("deck:viewchange", () => {
    if (!managed.ensure()) return;
    if (!activeLayer) renderLayer({ fitAll: true });
    else scheduleReflow(selectedBounds || (activeLayer.getBounds().isValid() ? activeLayer.getBounds() : null));
  });

  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => {
      if (managed.map && root.isConnected) managed.reflow();
    });
    ro.observe(mapPane);
  }

  root.__deckMeta = { layout: "fill" };
  return {
    element: root,
    getState: () => ({ ...state }),
    refresh() {
      if (managed.map) renderLayer({ fitAll: false });
      if (state.selected && workspace.classList.contains("is-detail-open")) {
        const detail = buildDetail(state.selected, state);
        if (detail) openDrawer(state.selected, selectedBounds);
        else closeDrawer({ focusMap: false });
      }
    },
    setFilters(patch = {}, { fitAll = true, closeOnChange = false, refreshDetail = false } = {}) {
      let changed = false;
      for (const [k, v] of Object.entries(patch)) {
        if (v !== undefined && state[k] !== v) {
          state[k] = v;
          changed = true;
        }
      }
      const isDetailOpen = workspace.classList.contains("is-detail-open");
      if (changed && closeOnChange && isDetailOpen) {
        state.selected = null;
        selectedBounds = null;
        workspace.classList.remove("is-detail-open");
        mapPane.inert = false;
        detailPane.inert = true;
      }
      if (managed.map) renderLayer({ fitAll: Boolean(fitAll && changed) });
      if (changed && !closeOnChange && refreshDetail && isDetailOpen && state.selected) {
        const detail = buildDetail(state.selected, state);
        if (detail) openDrawer(state.selected, selectedBounds);
        else closeDrawer({ focusMap: false });
      }
    },
    focus(patch = {}, { openSelection = null, bbox = null } = {}) {
      Object.assign(state, patch);
      state.selected = null;
      selectedBounds = null;
      workspace.classList.remove("is-detail-open");
      mapPane.inert = false;
      detailPane.inert = true;
      managed.ensure();
      renderLayer({ fitAll: true });
      if (openSelection) {
        const b = bbox ? L.latLngBounds([[bbox[0], bbox[1]], [bbox[2], bbox[3]]]) : null;
        openDrawer(openSelection, b);
      }
    },
  };
}

/**
 * Leaflet point-distribution map card.
 * Groups co-located points into scaled markers colored on the corporate 0%–100% Oklab scale.
 */
const _cssColorCache = new Map();
function resolveCanvasColor(cssExpr, fallback = "#999898") {
  if (!cssExpr || typeof document === "undefined") return fallback;
  const contrastKey = document.documentElement?.dataset?.a11yContrast || "";
  const cacheKey = `${contrastKey}|${cssExpr}`;
  if (_cssColorCache.has(cacheKey)) return _cssColorCache.get(cacheKey);
  const probe = document.createElement("span");
  probe.style.color = cssExpr;
  probe.style.display = "none";
  document.body.appendChild(probe);
  const resolved = getComputedStyle(probe).color || fallback;
  probe.remove();
  _cssColorCache.set(cacheKey, resolved);
  return resolved;
}

export function createPointMapView({
  data = null,
  points = [],
  title = null,
  subtitle = null,
  latKey = "latitude",
  lonKey = "longitude",
  nameKey = "name",
  idKey = "id",
  zoneKey = "zone",
  valueKey = "value",
  limitKey = "limit",
  unitSingular = "punto",
  unitPlural = "puntos",
  unitLabel = "registros",
  rateLabel = "del límite",
  valueLabel = "Valor",
  valueFormat = "eur",
  legendTitle = "Escala (%)",
  zeroLegendLabel = "Sin datos (0%)",
  center = [28.4636, -16.2518],
  zoom = 13,
  minZoom = 9,
  maxZoom = 17,
  activeItems = null,
} = {}) {
  ensureMapStyles();
  let currentList = data ?? points ?? [];
  let currentActiveItems = activeItems;
  const scaleGradient = `linear-gradient(90deg in oklab, ${PERCENT_SCALE_STOPS.join(", ")})`;
  const cleanLegendTitle = String(legendTitle || "").replace(/:\s*$/, "");

  const card = document.createElement("article");
  card.className = "card map-figure";
  card.innerHTML = `
    <header class="card-header">
      ${title ? `<h3>${escapeHtml(title)}</h3>` : ""}
      ${subtitle ? `<p class="card-subtitle">${escapeHtml(subtitle)}</p>` : ""}
    </header>
    <div class="map-stage terr-map-surface">
      <div class="leaflet-map-container is-fill"></div>
      <div class="terr-map-legend">
        <div class="terr-legend-title">${escapeHtml(cleanLegendTitle)}</div>
        <div class="terr-legend-items">
          <div class="terr-legend-row map-legend-scale" aria-label="Escala continua del 0 % al 100 %">
            <span>&gt; 0%</span>
            <span class="map-legend-ramp" style="background:${scaleGradient}" aria-hidden="true"></span>
            <span>100%</span>
          </div>
          <div class="terr-legend-row">
            <span class="terr-legend-swatch is-dot" style="background:${SANTACRUZ_PALETTE.gray}"></span>
            <span>${escapeHtml(zeroLegendLabel)}</span>
          </div>
        </div>
      </div>
    </div>
    <footer class="card-note"></footer>`;

  const stage = card.querySelector(".map-stage");
  const container = card.querySelector(".leaflet-map-container");
  const footerEl = card.querySelector(".card-note");
  const headerEl = card.querySelector(".card-header");
  container.dataset.deckReflow = "1";
  let didInitialFit = false;
  let markerGroup = null;

  const syncFooter = () => {
    const geoCount = currentList.filter((p) => Number.isFinite(Number(p[latKey])) && Number.isFinite(Number(p[lonKey])) && !(Number(p[latKey]) === 0 && Number(p[lonKey]) === 0)).length;
    const activeCount = currentList.filter((p) => isItemActive(p, currentActiveItems)).length;
    footerEl.textContent = `Total: ${activeCount.toLocaleString("es-ES")} resaltados de ${currentList.length.toLocaleString("es-ES")} ${unitLabel} (${geoCount.toLocaleString("es-ES")} con coordenadas).`;
  };
  syncFooter();

  const managed = createManagedLeafletMap({
    stageEl: stage,
    canvasEl: container,
    center,
    zoom,
    minZoom,
    maxZoom,
    maxMinZoom: 13,
    fitPadding: 30,
    opacityForZoom: (z) => (z <= 11 ? 0.5 : z <= 13 ? 0.65 : z === 14 ? 0.8 : 0.94),
  });

  const renderMarkers = ({ fit = true, animate = false } = {}) => {
    const map = managed.map;
    if (!map) return;
    if (!markerGroup) markerGroup = L.layerGroup().addTo(map);
    markerGroup.clearLayers();

    const surfaceStroke = resolveCanvasColor(SANTACRUZ_PALETTE.surface, "#ffffff");
    const groups = new Map();
    for (const p of currentList) {
      const lat = Number(p[latKey]);
      const lon = Number(p[lonKey]);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) continue;
      const key = `${lat.toFixed(5)},${lon.toFixed(5)}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(p);
    }

    if (groups.size > 0) {
      const bounds = L.latLngBounds();
      const activeBounds = L.latLngBounds();
      for (const group of groups.values()) {
        const lat = Number(group[0][latKey]);
        const lon = Number(group[0][lonKey]);
        const active = group.some((p) => isItemActive(p, currentActiveItems));
        bounds.extend([lat, lon]);
        if (active) activeBounds.extend([lat, lon]);

        let metricSum = 0;
        let capacitySum = 0;
        for (const g of group) {
          if (Number(g[limitKey]) > 0) {
            capacitySum += Number(g[limitKey]);
            metricSum += Number(g[valueKey] || 0);
          }
        }
        const rate = capacitySum > 0 ? (metricSum / capacitySum) * 100 : null;
        const cssColor = percentColor(rate);
        const canvasFill = resolveCanvasColor(cssColor, "#999898");
        const marker = L.circleMarker([lat, lon], {
          radius: active ? (group.length > 1 ? 8.5 : 6.5) : 4.5,
          fillColor: canvasFill,
          color: surfaceStroke,
          weight: active ? 1.8 : 1,
          opacity: active ? 0.96 : 0.38,
          fillOpacity: active ? 0.88 : 0.22,
        }).addTo(markerGroup);

        const rateTxt = rate === null ? "Sin datos" : `${rate.toLocaleString("es-ES", { maximumFractionDigits: 1 })} %`;
        const itemsHtml = group.map((s) => `
          <div class="map-popup-item">
            <strong>${escapeHtml(s[nameKey] || "—")}</strong><br/>
            <span class="map-popup-meta">#${escapeHtml(s[idKey] || "")} · ${escapeHtml(s[zoneKey] || "")}</span><br/>
            <span class="map-popup-val">${escapeHtml(valueLabel)}: ${escapeHtml(formatValue(s[valueKey], valueFormat))}</span>
          </div>`).join("");
        marker.bindPopup(`
          <div class="map-popup">
            <div class="map-popup-title">${group.length} ${escapeHtml(group.length === 1 ? unitSingular : unitPlural)}</div>
            <div class="map-popup-rate" style="color:${readableInkColor(cssColor)}">${escapeHtml(rateTxt)} ${escapeHtml(rateLabel)}</div>
            <div class="map-popup-list">${itemsHtml}</div>
          </div>`);
      }
      const target = activeBounds.isValid() ? activeBounds : bounds;
      if (target.isValid()) {
        managed.setBounds({ full: bounds, home: target, fit, animate });
        if (fit) didInitialFit = true;
      }
    } else {
      managed.sync();
    }
  };

  const initMap = () => {
    if (managed.map || !container.isConnected || container.clientWidth <= 0 || container.clientHeight <= 0) return;
    const map = managed.ensure();
    if (!map) return;

    renderMarkers({ fit: true, animate: false });

    setTimeout(() => {
      if (!managed.map || !container.isConnected || container.clientWidth <= 0 || container.clientHeight <= 0) return;
      managed.reflow({ bounds: managed.homeBounds, animate: false });
      if (managed.homeBounds?.isValid()) didInitialFit = true;
    }, 150);
  };

  const reflowMap = () => {
    if (container.clientWidth <= 0 || container.clientHeight <= 0) return;
    if (!managed.map) initMap();
    if (!managed.map) return;
    const shouldFit = !didInitialFit && managed.homeBounds?.isValid();
    managed.reflow({ bounds: shouldFit ? managed.homeBounds : null, animate: true });
    if (shouldFit) didInitialFit = true;
  };

  card.updatePoints = ({ data: nextData, points: nextPoints, activeItems: nextActive, title: nextTitle, subtitle: nextSubtitle, fit = true } = {}) => {
    if (nextData !== undefined || nextPoints !== undefined) {
      currentList = nextData ?? nextPoints ?? [];
    }
    if (nextActive !== undefined) {
      currentActiveItems = nextActive;
    }
    if (headerEl && (nextTitle !== undefined || nextSubtitle !== undefined)) {
      headerEl.innerHTML = `${nextTitle ? `<h3>${escapeHtml(nextTitle)}</h3>` : ""}${nextSubtitle ? `<p class="card-subtitle">${escapeHtml(nextSubtitle)}</p>` : ""}`;
    }
    syncFooter();
    if (managed.map) renderMarkers({ fit, animate: true });
  };

  container.addEventListener("deck:viewchange", reflowMap);
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver((entries) => {
      if (entries.some((e) => e.contentRect.width > 0 && e.contentRect.height > 0)) reflowMap();
    }).observe(container);
  }
  requestAnimationFrame(initMap);
  setTimeout(initMap, 120);
  return card;
}
