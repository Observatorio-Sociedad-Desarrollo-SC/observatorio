/**
 * Full-Viewport Analytical View Deck Shell.
 * Provides group tabs, vertical vista rail, directional transitions, hash deep-linking,
 * fullscreen mode, keyboard navigation, lazy hydration, and adjacent prefetch.
 */

import { enableEmbedA11ySync, isEmbedded } from "./embed.10ae5c43.js";
import { appendSafeInlineText, escapeHtml } from "./theme.aa3fd86f.js";

const FS_ENTER_ICON = "M2 5.5V2h3.5M10.5 2H14v3.5M14 10.5V14h-3.5M5.5 14H2v-3.5";
const FS_EXIT_ICON = "M5.5 2v3.5H2M14 5.5h-3.5V2M10.5 14v-3.5H14M2 10.5h3.5V14";
const CHEVRON_RIGHT_ICON = "M6 3.5 10.5 8 6 12.5";
const KEY_WIDGET_SELECTOR = 'textarea, [contenteditable="true"], [role="tablist"], [role="toolbar"], .leaflet-container';
const NON_TEXT_INPUT_TYPES = new Set(["button", "submit", "reset", "checkbox", "radio"]);
const HORIZONTAL_NAV_KEYS = new Set(["ArrowRight", "PageDown", "ArrowLeft", "PageUp"]);
const VERTICAL_NAV_KEYS = new Set(["ArrowDown", "ArrowUp", "Home", "End"]);

function isInteractiveSelect(selectEl) {
  if (selectEl.multiple || Number(selectEl.size) > 1) return true;
  try {
    return typeof selectEl.matches === "function" && selectEl.matches(":open");
  } catch {
    return false;
  }
}

function isTextLikeInput(inputEl) {
  return !NON_TEXT_INPUT_TYPES.has(String(inputEl.type || "text").toLowerCase());
}

function getEventOrigin(e) {
  const first = typeof e.composedPath === "function" ? e.composedPath()[0] : null;
  const node = first || e.target || null;
  return node && typeof node.closest === "function" ? node : null;
}

function shouldIgnoreNavKey(origin, inControlBar) {
  if (!origin) return false;
  if (origin.isContentEditable || origin.closest(KEY_WIDGET_SELECTOR)) return true;

  const selectEl = origin.closest("select");
  if (selectEl) return !inControlBar || isInteractiveSelect(selectEl);

  const inputEl = origin.closest("input");
  if (inputEl) return !inControlBar || isTextLikeInput(inputEl);

  return false;
}

function isVerticallyScrollable(node) {
  if (!node || typeof node !== "object" || node.nodeType !== 1 || typeof window === "undefined" || typeof window.getComputedStyle !== "function") {
    return false;
  }
  const oy = window.getComputedStyle(node).overflowY;
  return (oy === "auto" || oy === "scroll") && node.scrollHeight > node.clientHeight + 1;
}

function hasVerticalScrollContext(e, root) {
  const path = typeof e.composedPath === "function" ? e.composedPath() : [e.target];
  for (const node of path) {
    if (node === root) break;
    if (isVerticallyScrollable(node)) return true;
  }
  const docEl = typeof document !== "undefined" ? document.scrollingElement : null;
  return Boolean(docEl && docEl.scrollHeight > docEl.clientHeight + 1);
}

function createIconSvg(pathD) {
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("width", "14");
  svg.setAttribute("height", "14");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.7");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", pathD);
  svg.appendChild(path);
  return svg;
}

function getRailDotColor(idx, total) {
  if (total <= 1) return "var(--sc-teal)";
  const t = idx / (total - 1);
  if (t <= 0.5) {
    const pct = Math.round(t * 200);
    if (pct <= 0) return "var(--sc-blue)";
    if (pct >= 100) return "var(--sc-teal)";
    return `color-mix(in oklab, var(--sc-teal) ${pct}%, var(--sc-blue))`;
  }
  const pct = Math.round((t - 0.5) * 200);
  if (pct <= 0) return "var(--sc-teal)";
  if (pct >= 100) return "var(--sc-green)";
  return `color-mix(in oklab, var(--sc-green) ${pct}%, var(--sc-teal))`;
}

export function viewDeck({ title = "", titleAccent = "", subtitle = "", groups = [], views = [], readingCollapsedByDefault = false } = {}) {
  enableEmbedA11ySync();
  const normGroups = (groups || []).map((g) => ({ id: String(g.id), label: String(g.label || g.id) }));
    const normViews = (views || []).map((v) => ({
    id: String(v.id),
    group: v.group !== undefined && v.group !== null ? String(v.group) : (normGroups[0]?.id || ""),
    label: String(v.label || v.title || v.id),
    title: String(v.title || v.label || v.id),
    subtitle: String(v.subtitle || ""),
    footerNote: String(v.footerNote || ""),
    layout: v.layout || "evenly",
    readingLabel: String(v.readingLabel || "Claves analíticas"),
    hidden: Boolean(v.hidden),
  }));

  const hasGroups = normGroups.length > 0;
  const groupMap = new Map(normGroups.map((g) => [g.id, g]));
  const lastViewByGroup = new Map();
  const filterSlots = new Map();
  const sharedControls = [];
  const viewStates = new Map();

  const firstInitialView = normViews.find((v) => !v.hidden) || normViews[0];
  let activeViewId = firstInitialView?.id || "";
  let activeGroupId = hasGroups ? (firstInitialView?.group || normGroups[0]?.id || "") : "";
  let hasInitialized = false;
  let readingCollapsed = Boolean(readingCollapsedByDefault);
  let transitionSeq = 0;
  let activeTransition = null;
  let fallbackCleanup = null;
  let prefetchHandle = null;

  const root = document.createElement("div");
  root.className = "view-deck";
  root.classList.toggle("is-reading-collapsed", readingCollapsed);
  root.dataset.activeGroup = activeGroupId;
  root.dataset.activeView = activeViewId;

  const liveRegion = document.createElement("div");
  liveRegion.className = "visually-hidden";
  liveRegion.setAttribute("aria-live", "polite");
  liveRegion.setAttribute("aria-atomic", "true");

  const navEl = document.createElement("div");
  navEl.className = "vista-nav";
  const navTop = document.createElement("div");
  navTop.className = "vista-nav-top";
  const deckIdEl = document.createElement("div");
  deckIdEl.className = "vista-deck-id";

  const iconHref =
    document.head?.querySelector('link[rel="icon"][type="image/svg+xml"]')?.getAttribute("href") ||
    "/images/favicon.svg";
  const relRoot = iconHref.match(/^((?:\.\.\/)+)/)?.[1];
  const homeHref = relRoot || (typeof window !== "undefined" && window.__PORTAL_BASE__) || "/";
  const embedded = isEmbedded();
  const homeEl = document.createElement(embedded ? "span" : "a");
  homeEl.className = embedded ? "vista-deck-home is-static" : "vista-deck-home";
  if (embedded) {
    homeEl.setAttribute("aria-hidden", "true");
  } else {
    homeEl.href = homeHref;
    homeEl.setAttribute("aria-label", "Volver al inicio · Portal de Datos");
    homeEl.title = "Volver al inicio";
  }
  const homeImg = document.createElement("img");
  homeImg.src = iconHref;
  homeImg.width = 32;
  homeImg.height = 32;
  homeImg.alt = "";
  homeImg.setAttribute("fetchpriority", "high");
  homeEl.appendChild(homeImg);
  deckIdEl.appendChild(homeEl);

  if (title || titleAccent || subtitle) {
    const brandWrap = document.createElement("div");
    brandWrap.className = "vista-deck-brand";
    if (title || titleAccent) {
      const titleSpan = document.createElement("span");
      titleSpan.className = "vista-deck-title";
      titleSpan.innerHTML = `${escapeHtml(title)}${titleAccent ? ` <em>${escapeHtml(titleAccent)}</em>` : ""}`;
      brandWrap.appendChild(titleSpan);
    }
    if (subtitle) {
      const subSpan = document.createElement("span");
      subSpan.className = "vista-deck-sub";
      subSpan.textContent = subtitle;
      subSpan.title = subtitle;
      brandWrap.appendChild(subSpan);
    }
    deckIdEl.appendChild(brandWrap);
  }

  const groupTabButtons = new Map();
  if (hasGroups) {
    const groupTabsBar = document.createElement("div");
    groupTabsBar.className = "group-tabs-bar";
    const groupTablist = document.createElement("div");
    groupTablist.className = "group-tablist";
    groupTablist.setAttribute("role", "group");
    groupTablist.setAttribute("aria-label", "Secciones");

    for (const g of normGroups) {
      const tabBtn = document.createElement("button");
      tabBtn.type = "button";
      tabBtn.className = "group-tab-btn";
      tabBtn.dataset.groupId = g.id;
      tabBtn.textContent = g.label;
      if (g.id === activeGroupId) tabBtn.setAttribute("aria-current", "true");
      tabBtn.addEventListener("click", () => activateGroup(g.id));
      groupTabButtons.set(g.id, tabBtn);
      groupTablist.appendChild(tabBtn);
    }
    groupTabsBar.appendChild(groupTablist);
    deckIdEl.appendChild(groupTabsBar);
  }

  const deckBar = document.createElement("div");
  deckBar.className = "deck-bar";
  const fsBtn = document.createElement("button");
  fsBtn.type = "button";
  fsBtn.className = "deck-action-btn";
  fsBtn.dataset.deckAction = "fullscreen";
  fsBtn.setAttribute("aria-label", "Pantalla completa");
  fsBtn.setAttribute("aria-pressed", "false");
  fsBtn.title = "Pantalla completa";
  const fsIcon = createIconSvg(FS_ENTER_ICON);
  const fsIconPath = fsIcon.querySelector("path");
  fsBtn.appendChild(fsIcon);
  deckBar.append(fsBtn);

  navTop.append(deckIdEl, deckBar);
  navEl.append(navTop);

  const filterRegion = document.createElement("div");
  filterRegion.className = "deck-filter-region";
  filterRegion.hidden = true;
  const filterBarsWrap = document.createElement("div");
  filterBarsWrap.className = "deck-filter-bars";
  filterBarsWrap.hidden = true;
  const sharedWrap = document.createElement("div");
  sharedWrap.className = "deck-shared-controls";
  sharedWrap.hidden = true;
  filterRegion.append(filterBarsWrap, sharedWrap);

  const workspaceEl = document.createElement("div");
  workspaceEl.className = "deck-workspace";
  const railEl = document.createElement("nav");
  railEl.className = "vista-rail";
  railEl.setAttribute("aria-label", "Vistas del panel");
  const railVeil = document.createElement("div");
  railVeil.className = "vista-rail-veil";
  railVeil.setAttribute("aria-hidden", "true");
  const railList = document.createElement("ol");
  railList.className = "vista-rail-list";
  railList.setAttribute("role", "list");
  railEl.append(railVeil, railList);

  const contentEl = document.createElement("div");
  contentEl.className = "deck-content";
  const flowEl = document.createElement("div");
  flowEl.className = "report-flow";

  const railBtns = [];
  let suppressRailClickUntil = 0;

  for (let i = 0; i < normViews.length; i++) {
    const v = normViews[i];
    const li = document.createElement("li");
    li.className = "vista-rail-item";
    const railBtn = document.createElement("button");
    railBtn.type = "button";
    railBtn.className = "vista-rail-btn";
    railBtn.dataset.vistaId = v.id;
    if (v.subtitle) railBtn.setAttribute("aria-description", v.subtitle);

    const nodeWrap = document.createElement("span");
    nodeWrap.className = "vista-rail-node";
    nodeWrap.setAttribute("aria-hidden", "true");
    const haloSpan = document.createElement("span");
    haloSpan.className = "vista-rail-halo";
    const dotSpan = document.createElement("span");
    dotSpan.className = "vista-rail-dot";
    dotSpan.textContent = String(i + 1);
    nodeWrap.append(haloSpan, dotSpan);

    const railText = document.createElement("span");
    railText.className = "vista-rail-text";
    railText.textContent = v.label;

    railBtn.append(nodeWrap, railText);
    railBtn.addEventListener("click", () => {
      if (Date.now() < suppressRailClickUntil) return;
      switchView(v.id);
    });
    railBtns.push(railBtn);
    li.appendChild(railBtn);
    railList.appendChild(li);

    const sectionEl = document.createElement("section");
    sectionEl.className = "vista";
    sectionEl.dataset.vistaId = v.id;
    if (v.group) sectionEl.dataset.groupId = v.group;
    sectionEl.hidden = v.id !== activeViewId;

    const headEl = document.createElement("header");
    headEl.className = "slide-head";
    const headInner = document.createElement("div");
    headInner.className = "slide-head-inner";

    const titleEl = document.createElement("h2");
    titleEl.className = "slide-title";
    titleEl.tabIndex = -1;
    titleEl.textContent = v.title;
    headInner.appendChild(titleEl);

    if (v.subtitle) {
      const subEl = document.createElement("p");
      subEl.className = "report-subtitle";
      subEl.textContent = v.subtitle;
      headInner.appendChild(subEl);
    }
    headEl.appendChild(headInner);

    const stageEl = document.createElement("div");
    stageEl.className = "vista-stage";
    stageEl.dataset.stageLayout = v.layout;

    const splitEl = document.createElement("div");
    splitEl.className = "view-split is-no-reading";

    const visualColEl = document.createElement("div");
    visualColEl.className = "visual-col";

    const readingAsideEl = document.createElement("aside");
    readingAsideEl.className = "reading-col";
    readingAsideEl.setAttribute("aria-label", v.readingLabel);
    readingAsideEl.hidden = true;

    const readingListEl = document.createElement("div");
    readingListEl.className = "reading-list";
    const readingHeadEl = document.createElement("div");
    readingHeadEl.className = "reading-head";
    const readingToggleBtn = document.createElement("button");
    readingToggleBtn.type = "button";
    readingToggleBtn.className = "reading-toggle-btn";
    readingToggleBtn.setAttribute("aria-label", "Ocultar claves");
    readingToggleBtn.setAttribute("aria-expanded", "true");
    readingToggleBtn.title = "Ocultar claves";
    readingToggleBtn.hidden = true;
    const chevIcon = createIconSvg(CHEVRON_RIGHT_ICON);
    chevIcon.setAttribute("class", "reading-toggle-icon");
    chevIcon.setAttribute("stroke-width", "2");
    const togglePillLbl = document.createElement("span");
    togglePillLbl.className = "reading-toggle-pill-label";
    togglePillLbl.textContent = "Claves";
    readingToggleBtn.append(togglePillLbl, chevIcon);
    const readingHeadingEl = document.createElement("span");
    readingHeadingEl.className = "reading-heading";
    readingHeadingEl.textContent = "Claves";
    readingHeadEl.append(readingToggleBtn, readingHeadingEl);

    const readingBodyWrapEl = document.createElement("div");
    readingBodyWrapEl.className = "reading-body-wrap";
    const readingBodyEl = document.createElement("div");
    readingBodyEl.className = "reading-paragraphs";
    readingBodyWrapEl.appendChild(readingBodyEl);
    readingListEl.append(readingHeadEl, readingBodyWrapEl);
    readingAsideEl.appendChild(readingListEl);

    splitEl.append(visualColEl, readingAsideEl);
    stageEl.appendChild(splitEl);

    const signoffEl = document.createElement("footer");
    signoffEl.className = "inst-signoff";
    if (v.footerNote) {
      const noteSpan = document.createElement("span");
      noteSpan.className = "signoff-note";
      noteSpan.textContent = v.footerNote;
      signoffEl.appendChild(noteSpan);
    }
    const signoffRight = document.createElement("span");
    signoffRight.className = "signoff-right";
    const counterSpan = document.createElement("span");
    counterSpan.className = "signoff-counter";
    signoffRight.appendChild(counterSpan);
    signoffEl.appendChild(signoffRight);

    sectionEl.append(headEl, stageEl, signoffEl);
    flowEl.appendChild(sectionEl);

    viewStates.set(v.id, {
      meta: v,
      index: i,
      hidden: Boolean(v.hidden),
      li,
      railBtn,
      dotSpan,
      sectionEl,
      stageEl,
      splitEl,
      visualColEl,
      readingAsideEl,
      readingToggleBtn,
      readingHeadingEl,
      readingBodyWrapEl,
      readingBodyEl,
      hasReading: false,
      counterSpan,
      builderFn: null,
      viewOpts: {},
      dirty: false,
      rendered: false,
      runToken: 0,
    });

    readingToggleBtn.addEventListener("click", () => {
      readingCollapsed = !readingCollapsed;
      syncReadingCollapse();
    });
  }

  contentEl.append(filterRegion, flowEl);
  workspaceEl.append(railEl, contentEl);
  root.append(liveRegion, navEl, workspaceEl);

  const scheduleFrame = typeof requestAnimationFrame !== "undefined" ? requestAnimationFrame : (fn) => setTimeout(fn, 0);

  const notifyViewReflow = (sectionEl) => {
    if (!sectionEl) return;
    scheduleFrame(() => {
      if (!sectionEl.isConnected || sectionEl.hidden) return;
      const detail = { viewId: activeViewId, groupId: activeGroupId };
      sectionEl.querySelectorAll("[data-deck-reflow]").forEach((node) => {
        node.dispatchEvent(new CustomEvent("deck:viewchange", { detail }));
      });
      if (typeof window !== "undefined") window.dispatchEvent(new Event("resize"));
    });
  };

  const syncFilterVisibility = () => {
    let anyBar = false;
    for (const slot of filterSlots.values()) {
      const vis = slot.targets.has(activeViewId) || (Boolean(activeGroupId) && slot.targets.has(activeGroupId));
      slot.el.hidden = !vis;
      if (vis && slot.el.childElementCount > 0) anyBar = true;
    }
    let anySharedLeft = false;
    let anySharedRight = false;
    for (const item of sharedControls) {
      const vis = item.targets.has(activeViewId) || (Boolean(activeGroupId) && item.targets.has(activeGroupId));
      item.wrap.hidden = !vis;
      if (vis) {
        if (item.position === "left") anySharedLeft = true;
        else anySharedRight = true;
      }
    }
    filterBarsWrap.hidden = !(anyBar || anySharedLeft);
    sharedWrap.hidden = !anySharedRight;
    filterRegion.hidden = filterBarsWrap.hidden && sharedWrap.hidden;
  };

  const getVisibleViews = () => normViews.filter((v) => !viewStates.get(v.id)?.hidden);

  const renderChrome = () => {
    const visibleList = getVisibleViews();
    const total = visibleList.length;
    const visPosById = new Map(visibleList.map((v, idx) => [v.id, idx]));
    for (const [gId, btn] of groupTabButtons.entries()) {
      if (gId === activeGroupId) btn.setAttribute("aria-current", "true");
      else btn.removeAttribute("aria-current");
    }
    railList.classList.toggle("is-single", total <= 1);
    for (const state of viewStates.values()) {
      const isHidden = Boolean(state.hidden);
      const isCurrent = !isHidden && state.meta.id === activeViewId;
      state.li.hidden = isHidden;
      state.sectionEl.hidden = !isCurrent;
      if (isCurrent) state.railBtn.setAttribute("aria-current", "page");
      else state.railBtn.removeAttribute("aria-current");
      if (!isHidden) {
        const visIdx = visPosById.get(state.meta.id) ?? 0;
        state.li.style.setProperty("--dot-color", getRailDotColor(visIdx, total));
        state.dotSpan.textContent = String(visIdx + 1);
        state.counterSpan.textContent = `Vista ${visIdx + 1} de ${total}`;
      }
    }
    root.dataset.activeGroup = activeGroupId;
    root.dataset.activeView = activeViewId;
    syncFilterVisibility();
  };

  const scheduleAdjacentPrefetch = () => {
    if (typeof window === "undefined") return;
    if (prefetchHandle !== null) {
      if (typeof cancelIdleCallback === "function" && prefetchHandle.type === "idle") cancelIdleCallback(prefetchHandle.id);
      else clearTimeout(prefetchHandle.id);
      prefetchHandle = null;
    }
    const run = () => {
      prefetchHandle = null;
      if (!root.isConnected) return;
      const visList = getVisibleViews();
      const idx = visList.findIndex((v) => v.id === activeViewId);
      if (idx < 0) return;
      for (const offset of [1, -1]) {
        const neighbor = visList[idx + offset];
        const st = neighbor ? viewStates.get(neighbor.id) : null;
        if (st && !st.hidden && st.dirty && typeof st.builderFn === "function" && st.sectionEl.getAttribute("aria-busy") !== "true") {
          hydrateView(neighbor.id, { prefetch: true });
        }
      }
    };
    prefetchHandle = typeof requestIdleCallback === "function"
      ? { type: "idle", id: requestIdleCallback(run, { timeout: 500 }) }
      : { type: "timer", id: setTimeout(run, 180) };
  };

  const syncReadingCollapse = () => {
    root.classList.toggle("is-reading-collapsed", readingCollapsed);
    const label = readingCollapsed ? "Mostrar claves" : "Ocultar claves";
    for (const st of viewStates.values()) {
      if (!st.hasReading) continue;
      st.readingBodyWrapEl.inert = readingCollapsed;
      st.readingBodyWrapEl.setAttribute("aria-hidden", String(readingCollapsed));
      st.readingHeadingEl.setAttribute("aria-hidden", String(readingCollapsed));
      st.readingToggleBtn.setAttribute("aria-expanded", String(!readingCollapsed));
      st.readingToggleBtn.setAttribute("aria-label", label);
      st.readingToggleBtn.title = label;
    }
    const activeSec = viewStates.get(activeViewId)?.sectionEl;
    if (activeSec) notifyViewReflow(activeSec);
  };

  const applyViewReading = (state, readingInput, readingLabel) => {
    const rawList = typeof readingInput === "function" ? readingInput() : readingInput;
    const pars = Array.isArray(rawList)
      ? rawList.filter((t) => String(t ?? "").trim().length > 0)
      : [];
    state.hasReading = pars.length > 0;
    state.readingBodyEl.replaceChildren();
    if (readingLabel) {
      state.readingAsideEl.setAttribute("aria-label", String(readingLabel));
    }
    if (!state.hasReading) {
      state.readingAsideEl.hidden = true;
      state.readingToggleBtn.hidden = true;
      state.splitEl.classList.add("is-no-reading");
      return;
    }
    state.readingAsideEl.hidden = false;
    state.readingToggleBtn.hidden = false;
    state.splitEl.classList.remove("is-no-reading");
    if (typeof window !== "undefined" && window.__PORTAL_PREVIEW__) {
      const badge = document.createElement("div");
      badge.className = "reading-draft-badge";
      badge.setAttribute("role", "note");
      badge.textContent = "Borrador IA · Pendiente de revisión humana";
      state.readingBodyEl.appendChild(badge);
    }
    for (const pText of pars) {
      const p = document.createElement("p");
      appendSafeInlineText(p, pText);
      state.readingBodyEl.appendChild(p);
    }
    state.readingBodyWrapEl.inert = readingCollapsed;
    state.readingBodyWrapEl.setAttribute("aria-hidden", String(readingCollapsed));
    state.readingHeadingEl.setAttribute("aria-hidden", String(readingCollapsed));
    state.readingToggleBtn.setAttribute("aria-expanded", String(!readingCollapsed));
    const label = readingCollapsed ? "Mostrar claves" : "Ocultar claves";
    state.readingToggleBtn.setAttribute("aria-label", label);
    state.readingToggleBtn.title = label;
  };

  const mountHydratedResult = (viewId, state, token, result, { prefetch = false } = {}) => {
    if (token !== state.runToken) return false;
    let payload = result;
    let descriptorMeta = null;
    if (
      payload &&
      typeof payload === "object" &&
      !("nodeType" in payload) &&
      !Array.isArray(payload) &&
      ("node" in payload || "nodes" in payload)
    ) {
      descriptorMeta = payload;
      payload = payload.nodes ?? payload.node;
    }
    const raw = Array.isArray(payload) ? payload : [payload];
    const commentType = typeof Node !== "undefined" ? Node.COMMENT_NODE : 8;
    const nodes = raw.filter((n) => n && typeof n === "object" && "nodeType" in n && n.nodeType !== commentType);
    const nodeMeta = nodes.find((n) => n.__deckMeta)?.__deckMeta || null;
    const opts = state.viewOpts || {};
    const resolvedLayout = opts.layout || descriptorMeta?.layout || nodeMeta?.layout || state.meta.layout || "evenly";
    const resolvedReading = opts.reading !== undefined
      ? opts.reading
      : (descriptorMeta?.reading !== undefined ? descriptorMeta.reading : nodeMeta?.reading);
    const resolvedReadingLabel = opts.readingLabel || descriptorMeta?.readingLabel || nodeMeta?.readingLabel || state.meta.readingLabel;

    state.stageEl.dataset.stageLayout = resolvedLayout;
    applyViewReading(state, resolvedReading, resolvedReadingLabel);

    state.dirty = false;
    state.rendered = true;
    state.visualColEl.replaceChildren(...nodes);
    if (viewId === activeViewId) {
      notifyViewReflow(state.sectionEl);
    }
    if (!prefetch && viewId === activeViewId) scheduleAdjacentPrefetch();
    return true;
  };

  const hydrateView = (viewId, { prefetch = false } = {}) => {
    const state = viewStates.get(viewId);
    if (!state || typeof state.builderFn !== "function") return false;
    const token = ++state.runToken;
    state.sectionEl.setAttribute("aria-busy", "true");
    let result;
    try {
      result = state.builderFn();
    } catch (err) {
      if (token === state.runToken) state.sectionEl.removeAttribute("aria-busy");
      throw err;
    }
    if (result && typeof result.then === "function") {
      return Promise.resolve(result)
        .then((resolved) => mountHydratedResult(viewId, state, token, resolved, { prefetch }))
        .finally(() => {
          if (token === state.runToken) state.sectionEl.removeAttribute("aria-busy");
        });
    }
    try {
      return mountHydratedResult(viewId, state, token, result, { prefetch });
    } finally {
      if (token === state.runToken) state.sectionEl.removeAttribute("aria-busy");
    }
  };

  const clearFallbackAnimation = () => {
    if (fallbackCleanup) {
      const fn = fallbackCleanup;
      fallbackCleanup = null;
      fn();
    }
  };

  const supportsDirectionalViewTransition = () => (
    typeof document !== "undefined" &&
    typeof document.startViewTransition === "function" &&
    typeof CSS !== "undefined" &&
    typeof CSS.supports === "function" &&
    CSS.supports("selector(:active-view-transition-type(vista-forward))")
  );

  const switchView = (targetId, { sinHistorial = false, silent = false, direction = null, focusRail = false } = {}) => {
    const id = String(targetId);
    const state = viewStates.get(id);
    if (!state || state.hidden) return;

    const prevState = viewStates.get(activeViewId);
    if (hasInitialized && id === activeViewId) {
      if (focusRail) state.railBtn.focus({ preventScroll: true });
      return;
    }

    let resolvedDir = null;
    if (!silent && hasInitialized) {
      if (direction === "forward" || direction === "backward") resolvedDir = direction;
      else if (prevState && prevState.index !== state.index) resolvedDir = state.index > prevState.index ? "forward" : "backward";
    }

    activeViewId = id;
    hasInitialized = true;
    if (hasGroups && state.meta.group) {
      activeGroupId = state.meta.group;
      lastViewByGroup.set(activeGroupId, activeViewId);
    }

    if (!sinHistorial && typeof window !== "undefined" && typeof history !== "undefined") {
      const nextHash = hasGroups && activeGroupId
        ? `#grupo=${encodeURIComponent(activeGroupId)}&vista-${encodeURIComponent(activeViewId)}`
        : `#vista-${encodeURIComponent(activeViewId)}`;
      try { if (window.location.hash !== nextHash) history.replaceState(null, "", nextHash); } catch {}
    }
    const visList = getVisibleViews();
    const visIdx = visList.findIndex((v) => v.id === id);
    if (!silent) liveRegion.textContent = `${state.meta.title} (Vista ${visIdx + 1} de ${visList.length})`;

    const seq = ++transitionSeq;
    const prefersReducedMotion = typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
    if (activeTransition) {
      try { activeTransition.skipTransition?.(); } catch {}
      activeTransition = null;
    }
    clearFallbackAnimation();

    const finishFocus = () => { if (focusRail && seq === transitionSeq) state.railBtn.focus({ preventScroll: true }); };

    if (resolvedDir && !prefersReducedMotion && supportsDirectionalViewTransition()) {
      const vtType = resolvedDir === "forward" ? "vista-forward" : "vista-backward";
      root.classList.add("is-view-transitioning");
      let transition = null;
      try {
        transition = document.startViewTransition({
          types: [vtType],
          update: async () => {
            renderChrome();
            finishFocus();
            const current = viewStates.get(activeViewId);
            if (current?.dirty) await hydrateView(activeViewId);
          },
        });
      } catch {
        root.classList.remove("is-view-transitioning");
      }
      if (transition) {
        activeTransition = transition;
        transition.ready?.catch(() => {});
        transition.updateCallbackDone?.catch(() => {});
        transition.finished.catch(() => {}).finally(() => {
          if (activeTransition === transition) {
            activeTransition = null;
            root.classList.remove("is-view-transitioning");
          }
          if (seq === transitionSeq) {
            if (state.rendered) notifyViewReflow(state.sectionEl);
            scheduleAdjacentPrefetch();
          }
        });
        return;
      }
    }

    if (resolvedDir && !prefersReducedMotion && prevState && prevState !== state) {
      const leaveClass = resolvedDir === "forward" ? "is-vista-leaving-up" : "is-vista-leaving-down";
      const enterClass = resolvedDir === "forward" ? "is-vista-entering-below" : "is-vista-entering-above";
      renderChrome();
      finishFocus();

      flowEl.classList.add("is-fallback-transitioning");
      prevState.sectionEl.hidden = false;
      prevState.sectionEl.classList.add(leaveClass);
      state.sectionEl.classList.add(enterClass);

      let timerId = null;
      const done = () => {
        if (timerId !== null) clearTimeout(timerId);
        state.sectionEl.removeEventListener("animationend", onEnd);
        prevState.sectionEl.classList.remove(leaveClass);
        state.sectionEl.classList.remove(enterClass);
        flowEl.classList.remove("is-fallback-transitioning");
        if (prevState.meta.id !== activeViewId) prevState.sectionEl.hidden = true;
        if (fallbackCleanup === done) fallbackCleanup = null;
      };
      const onEnd = (ev) => { if (ev.target === state.sectionEl) done(); };
      fallbackCleanup = done;
      state.sectionEl.addEventListener("animationend", onEnd);
      if ((typeof state.sectionEl.getAnimations === "function" ? state.sectionEl.getAnimations() : []).length === 0) done();
      else timerId = setTimeout(done, 560);

      if (state.dirty) hydrateView(activeViewId);
      else if (state.rendered) { notifyViewReflow(state.sectionEl); scheduleAdjacentPrefetch(); }
      return;
    }

    root.classList.remove("is-view-transitioning");
    renderChrome();
    finishFocus();
    if (state.dirty) hydrateView(activeViewId);
    else if (state.rendered) { notifyViewReflow(state.sectionEl); scheduleAdjacentPrefetch(); }
  };

  const activateGroup = (groupId, opts = {}) => {
    const gId = String(groupId);
    if (!groupMap.has(gId)) return;
    const savedId = lastViewByGroup.get(gId);
    const savedState = savedId ? viewStates.get(savedId) : null;
    const fallback = normViews.find((v) => v.group === gId && !viewStates.get(v.id)?.hidden)?.id;
    const targetId = savedState && !savedState.hidden && savedState.meta.group === gId ? savedId : fallback;
    if (targetId) switchView(targetId, opts);
  };

  const stepView = (delta, { focusRail = false } = {}) => {
    const visList = getVisibleViews();
    const idx = visList.findIndex((v) => v.id === activeViewId);
    const nextIdx = idx + delta;
    if (idx >= 0 && nextIdx >= 0 && nextIdx < visList.length) {
      switchView(visList[nextIdx].id, { direction: delta > 0 ? "forward" : "backward", focusRail });
    }
  };

  railList.addEventListener("keydown", (e) => {
    const visList = getVisibleViews();
    if (visList.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); stepView(1, { focusRail: true }); }
    else if (e.key === "ArrowUp") { e.preventDefault(); stepView(-1, { focusRail: true }); }
    else if (e.key === "Home") { e.preventDefault(); switchView(visList[0].id, { focusRail: true }); }
    else if (e.key === "End") { e.preventDefault(); switchView(visList[visList.length - 1].id, { focusRail: true }); }
  });

  // Unified touch & drag scrubbing along the vertical rail (reveals labels & switches on release)
  let scrubPointerId = null;
  let scrubStartY = 0;
  let isScrubbing = false;
  let scrubMoved = false;
  let scrubIndex = null;

  const getRailIndexFromY = (clientY) => {
    if (railBtns.length === 0) return null;
    let bestIdx = null;
    let bestDist = Infinity;
    for (let i = 0; i < railBtns.length; i++) {
      const st = viewStates.get(normViews[i]?.id);
      if (st?.hidden) continue;
      const r = railBtns[i].getBoundingClientRect();
      const midY = r.top + r.height / 2;
      const d = Math.abs(clientY - midY);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const setScrubIndex = (idx) => {
    scrubIndex = idx;
    for (let i = 0; i < railBtns.length; i++) {
      railBtns[i].classList.toggle("is-scrub", idx !== null && i === idx);
    }
  };

  const finishScrub = (commit, pointerType) => {
    const targetIdx = scrubIndex;
    const shouldCommit = commit && targetIdx !== null && (pointerType !== "mouse" || scrubMoved);
    if (scrubPointerId !== null) {
      try { railEl.releasePointerCapture?.(scrubPointerId); } catch {}
    }
    scrubPointerId = null;
    isScrubbing = false;
    scrubMoved = false;
    setScrubIndex(null);
    railEl.classList.remove("is-open", "is-scrubbing");
    if (shouldCommit && normViews[targetIdx]) {
      suppressRailClickUntil = Date.now() + 140;
      switchView(normViews[targetIdx].id);
    }
  };

  railEl.addEventListener("pointerdown", (e) => {
    if (normViews.length === 0) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    scrubPointerId = e.pointerId;
    scrubStartY = e.clientY;
    scrubMoved = false;
    if (e.pointerType !== "mouse") {
      isScrubbing = true;
      railEl.classList.add("is-open", "is-scrubbing");
      try { railEl.setPointerCapture?.(e.pointerId); } catch {}
      setScrubIndex(getRailIndexFromY(e.clientY));
    }
  });

  railEl.addEventListener("pointermove", (e) => {
    if (e.pointerId !== scrubPointerId) return;
    if (!isScrubbing && Math.abs(e.clientY - scrubStartY) > 6) {
      isScrubbing = true;
      railEl.classList.add("is-open", "is-scrubbing");
      try { railEl.setPointerCapture?.(e.pointerId); } catch {}
    }
    if (!isScrubbing) return;
    scrubMoved = true;
    const idx = getRailIndexFromY(e.clientY);
    if (idx !== scrubIndex) setScrubIndex(idx);
  });

  railEl.addEventListener("pointerup", (e) => {
    if (e.pointerId !== scrubPointerId) return;
    finishScrub(true, e.pointerType);
  });

  railEl.addEventListener("pointercancel", (e) => {
    if (e.pointerId !== scrubPointerId) return;
    finishScrub(false, e.pointerType);
  });

  fsBtn.addEventListener("click", async () => {
    if (typeof document === "undefined") return;
    try {
      if (document.fullscreenElement === root) await document.exitFullscreen?.();
      else if (root.requestFullscreen) await root.requestFullscreen();
    } catch {}
  });

  const applyHash = (isInitial = false) => {
    if (typeof window === "undefined") {
      if (isInitial && activeViewId) switchView(activeViewId, { sinHistorial: true, silent: true });
      return;
    }
    const raw = (window.location.hash || "").replace(/^#/, "");
    if (raw) {
      const decode = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
      const gMatch = raw.match(/(?:^|&)grupo=([^&]+)/);
      const vMatch = raw.match(/(?:^|&)vista[-=]([^&]+)/);
      const vId = vMatch ? decode(vMatch[1]) : "";
      const gId = gMatch ? decode(gMatch[1]) : "";
      if (vId && viewStates.has(vId)) { switchView(vId, { sinHistorial: true, silent: isInitial }); return; }
      if (gId && groupMap.has(gId)) { activateGroup(gId, { sinHistorial: true, silent: isInitial }); return; }
    }
    if (isInitial && activeViewId) switchView(activeViewId, { sinHistorial: true, silent: true });
  };

  if (typeof document !== "undefined") {
    document.addEventListener("fullscreenchange", () => {
      const isFs = document.fullscreenElement === root;
      fsBtn.setAttribute("aria-pressed", String(isFs));
      fsBtn.title = isFs ? "Salir de pantalla completa" : "Pantalla completa";
      if (fsIconPath) fsIconPath.setAttribute("d", isFs ? FS_EXIT_ICON : FS_ENTER_ICON);
      const activeSec = viewStates.get(activeViewId)?.sectionEl;
      if (activeSec) notifyViewReflow(activeSec);
    });
  }

  if (typeof window !== "undefined") {
    window.addEventListener("hashchange", () => applyHash(false));
    window.addEventListener("keydown", (e) => {
      if (!root.isConnected || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const isHorizontal = HORIZONTAL_NAV_KEYS.has(e.key);
      const isVertical = !isHorizontal && VERTICAL_NAV_KEYS.has(e.key);
      if (!isHorizontal && !isVertical) return;

      const origin = getEventOrigin(e);
      const inControlBar = Boolean(origin && filterRegion.contains(origin));
      if (shouldIgnoreNavKey(origin, inControlBar)) return;
      if (isVertical && !inControlBar && hasVerticalScrollContext(e, root)) return;

      const inRail = typeof document !== "undefined" && railEl.contains(document.activeElement);
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === "ArrowDown") {
        e.preventDefault();
        stepView(1, { focusRail: inRail });
      } else if (e.key === "ArrowLeft" || e.key === "PageUp" || e.key === "ArrowUp") {
        e.preventDefault();
        stepView(-1, { focusRail: inRail });
      } else if (e.key === "Home") {
        const visList = getVisibleViews();
        if (visList.length > 0) {
          e.preventDefault();
          switchView(visList[0].id, { focusRail: inRail });
        }
      } else if (e.key === "End") {
        const visList = getVisibleViews();
        if (visList.length > 0) {
          e.preventDefault();
          switchView(visList[visList.length - 1].id, { focusRail: inRail });
        }
      }
    });
  }

  applyHash(true);

  return {
    element: root,
    setFilterBar(targetIdOrIds, filterBarElOrPromise) {
      const targets = (Array.isArray(targetIdOrIds) ? targetIdOrIds : [targetIdOrIds]).map(String);
      const key = targets.join("|");
      let slot = filterSlots.get(key);
      if (!slot) {
        const el = document.createElement("div");
        el.className = "deck-filter-slot";
        el.hidden = true;
        filterBarsWrap.appendChild(el);
        slot = { key, targets: new Set(targets), el, token: 0 };
        filterSlots.set(key, slot);
      } else {
        slot.targets = new Set(targets);
      }
      const tok = ++slot.token;
      const mountBar = (barEl) => {
        const activeEl = typeof document !== "undefined" ? document.activeElement : null;
        const hadFocusInside = Boolean(activeEl && slot.el.contains(activeEl));
        if (barEl) slot.el.replaceChildren(barEl);
        else slot.el.replaceChildren();
        if (hadFocusInside && activeEl?.isConnected && document.activeElement !== activeEl) {
          try { activeEl.focus({ preventScroll: true }); } catch {}
        }
        syncFilterVisibility();
      };
      if (filterBarElOrPromise && typeof filterBarElOrPromise.then === "function") {
        syncFilterVisibility();
        Promise.resolve(filterBarElOrPromise).then((barEl) => { if (tok === slot.token) mountBar(barEl); });
      } else {
        mountBar(filterBarElOrPromise);
      }
    },
    setSharedControl({ targets = [], position = "right", control = null } = {}) {
      if (!control) return;
      const targetList = (Array.isArray(targets) ? targets : [targets]).map(String);
      const targetSet = new Set(targetList);
      const pos = position === "left" ? "left" : "right";
      const container = pos === "left" ? filterBarsWrap : sharedWrap;
      const existing = sharedControls.find((s) => s.control === control);
      if (existing) {
        existing.targets = targetSet;
        if (existing.position !== pos) {
          existing.position = pos;
          container.appendChild(existing.wrap);
        }
      } else {
        const wrap = document.createElement("div");
        wrap.className = "deck-shared-item";
        wrap.hidden = true;
        wrap.appendChild(control);
        container.appendChild(wrap);
        sharedControls.push({ targets: targetSet, position: pos, control, wrap });
      }
      syncFilterVisibility();
    },
    setView(viewId, builderFn, options = {}) {
      const id = String(viewId);
      const state = viewStates.get(id);
      if (!state) return;
      state.builderFn = builderFn;
      state.viewOpts = options && typeof options === "object" ? options : {};
      state.dirty = true;
      return id === activeViewId ? hydrateView(id) : undefined;
    },
    setViewVisible(viewId, visible) {
      const id = String(viewId);
      const state = viewStates.get(id);
      if (!state) return;
      const nextHidden = !visible;
      if (state.hidden === nextHidden) return;
      state.hidden = nextHidden;
      if (nextHidden && activeViewId === id) {
        const fallback = getVisibleViews()[0];
        if (fallback) {
          switchView(fallback.id, { sinHistorial: true, silent: true });
          return;
        }
      }
      renderChrome();
    },
    switchView,
    getActiveView: () => activeViewId,
    getActiveGroup: () => activeGroupId,
  };
}
