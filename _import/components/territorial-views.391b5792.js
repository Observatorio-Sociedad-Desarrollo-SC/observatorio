/**
 * Summary-pyramid boards, master-detail ranked metric explorers, and hierarchical tree region pickers.
 */

import { attachRankBarTooltips, renderRankBarsHtml } from "./bars.0f59ff90.js";
import { attachPyramidTooltips, renderPyramidSvgHtml } from "./pyramid.296f0da1.js";
import { renderKpiCellHtml } from "./kpi.005a91d0.js";
import { bindTooltipEvents, createChartTooltip, resolveToneColor } from "./svg-core.dc0efe3d.js";
import { formatSourceMeta } from "./territorial-shared.321f1b72.js";
import { PRIMARY_COLOR, escapeHtml } from "./theme.b3aea094.js";

function normalizeSearch(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Borderless KPI strip + symmetric demographic pyramid + horizontal top-N ranking board.
 */
export function summaryPyramidView({
  ariaLabel = "Indicadores principales",
  kpis = [],
  pyramid = null,
  ranking = null,
  sideElement = null,
} = {}) {
  const root = document.createElement("div");
  root.className = "terr-root is-slide";

  const kpiCanvas = document.createElement("section");
  kpiCanvas.className = "terr-kpi-canvas";
  kpiCanvas.setAttribute("aria-label", ariaLabel);
  kpiCanvas.innerHTML = `
    <div class="terr-kpi-row terr-kpi-row--3">${kpis.map((s) => renderKpiCellHtml({ ...s, headingTag: "h3" })).join("")}</div>
  `;

  const splitWrap = document.createElement("div");
  splitWrap.className = "terr-split-wrap";
  const splitCols = document.createElement("div");
  splitCols.className = `terr-split-cols terr-split-cols--resumen${sideElement ? " terr-split-cols--resumen-map" : ""}`;

  if (pyramid) {
    const leftCol = document.createElement("div");
    leftCol.className = "terr-col terr-col--pyramid";
    const pyrMeta = formatSourceMeta(pyramid.source);
    leftCol.innerHTML = `
      <div>
        <h3 class="terr-block-title">${escapeHtml(pyramid.title || "")}${pyrMeta ? ` <span>${escapeHtml(pyrMeta)}</span>` : ""}</h3>
        ${pyramid.subtitle ? `<p class="terr-block-sub">${escapeHtml(pyramid.subtitle)}</p>` : ""}
      </div>
      ${renderPyramidSvgHtml(pyramid.data, { ageLabels: pyramid.ageLabels, ariaLabel: pyramid.ariaLabel || pyramid.title || "Pirámide" })}
    `;
    attachPyramidTooltips(leftCol);
    splitCols.appendChild(leftCol);
  }

  if (sideElement) {
    splitCols.appendChild(sideElement);
  } else if (ranking) {
    const rightCol = document.createElement("div");
    rightCol.className = "terr-col terr-col--rank";
    const rankMeta = formatSourceMeta(ranking.source);
    rightCol.innerHTML = `
      <div>
        <h3 class="terr-block-title">${escapeHtml(ranking.title || "")}${rankMeta ? ` <span>${escapeHtml(rankMeta)}</span>` : ""}</h3>
        ${ranking.subtitle ? `<p class="terr-block-sub">${escapeHtml(ranking.subtitle)}</p>` : ""}
      </div>
      ${renderRankBarsHtml(ranking.items, {
        totalForPct: ranking.totalForPct,
        suffix: ranking.suffix || "",
        emptyText: ranking.emptyText,
        metricLabel: ranking.metricLabel || ranking.title || "",
        baseLabel: ranking.baseLabel || "",
        baseValue: ranking.baseValue || "",
      })}
    `;
    splitCols.appendChild(rightCol);
    attachRankBarTooltips(splitCols);
  }

  splitWrap.appendChild(splitCols);
  root.append(kpiCanvas, splitWrap);
  return root;
}

/**
 * Borderless master-detail vertical indicator rail + ranked bar list with reference line and spread badge.
 */
export function rankedMetricExplorerView({
  railLabel = "Indicador",
  items = [],
  metrics = [],
  itemIdKey = "id",
  itemLabelKey = "nombre",
  itemActionLabel = null,
  highlightId = null,
  refLabel = "Media",
  gapLabel = "Brecha",
  initialMetricId = null,
  onSelectMetric = null,
  onSelectItem = null,
  reading = [],
  readingLabel = "Claves analíticas",
} = {}) {
  const root = document.createElement("div");
  root.className = "terr-root is-slide";
  if (Array.isArray(reading) && reading.length > 0) {
    root.__deckMeta = { reading, readingLabel, layout: "evenly" };
  }
  if (!metrics.length) return root;

  const shell = document.createElement("div");
  shell.className = "terr-dist-shell";

  const railWrap = document.createElement("div");
  railWrap.className = "terr-dist-rail-col";

  const railHeading = document.createElement("p");
  railHeading.className = "terr-dist-rail-eyebrow";
  railHeading.id = "terr-dist-rail-lbl";
  railHeading.textContent = railLabel;

  const tablist = document.createElement("div");
  tablist.className = "terr-dist-rail";
  tablist.setAttribute("role", "tablist");
  tablist.setAttribute("focusgroup", "tablist nomemory");
  tablist.setAttribute("aria-orientation", "vertical");
  tablist.setAttribute("aria-labelledby", "terr-dist-rail-lbl");

  const panelsWrap = document.createElement("div");
  panelsWrap.className = "terr-dist-panels";

  const tabEls = [];
  const panelEls = [];
  let activeId = initialMetricId && metrics.some((m) => m.id === initialMetricId) ? initialMetricId : metrics[0].id;

  function buildPanelData(spec) {
    const ranked = [...items]
      .filter((d) => spec.get(d) !== null && spec.get(d) !== undefined)
      .sort((a, b) => Number(spec.get(b)) - Number(spec.get(a)));
    const titleMeta = formatSourceMeta(spec.source);
    const metaHtml = titleMeta ? ` <span>${escapeHtml(titleMeta)}</span>` : "";

    if (!ranked.length) {
      return {
        ranked,
        html: `
          <div class="terr-dist-panel-inner">
            <div class="terr-dist-panel-head">
              <h3 class="terr-dist-panel-title">${escapeHtml(spec.label)}${metaHtml}</h3>
              <p class="terr-block-sub">Sin datos disponibles para este periodo.</p>
            </div>
          </div>
        `,
      };
    }

    const vals = ranked.map((d) => Number(spec.get(d)));
    const maxV = Math.max(...vals);
    const minV = Math.min(...vals);
    const hasRef = spec.refVal !== null && spec.refVal !== undefined && Number.isFinite(Number(spec.refVal));
    const scaleMax = Math.max(0.01, hasRef ? Math.max(maxV, Number(spec.refVal)) : maxV) * 1.06;
    const refPct = hasRef ? Math.min(98, Math.max(2, (Number(spec.refVal) / scaleMax) * 100)) : null;
    const effectiveRefLabel = spec.refLabel || refLabel;

    return {
      ranked,
      html: `
        <div class="terr-dist-panel-inner">
          <header class="terr-dist-panel-head">
            <div class="terr-dist-panel-title-row">
              <h3 class="terr-dist-panel-title">${escapeHtml(spec.label)}${metaHtml}</h3>
              <div class="terr-dist-summary-pills">
                <span><strong>${escapeHtml(spec.refCaption || "")}</strong></span>
                <span class="terr-dist-sep" aria-hidden="true">·</span>
                <span>${escapeHtml(gapLabel)}: <strong>${escapeHtml(spec.gapFmt(maxV, minV))}</strong></span>
              </div>
            </div>
            <p class="terr-block-sub">${escapeHtml(typeof spec.subtitle === "function" ? spec.subtitle(ranked) : (spec.subtitle || ""))}</p>
          </header>

          <ol class="terr-dist-rank-list" role="list">
            ${ranked.map((d, idx) => {
              const v = Number(spec.get(d));
              const pct = Math.max(2, (v / scaleMax) * 100);
              const sub = typeof spec.sub === "function" ? spec.sub(d) : { text: "", cls: "" };
              const isLead = idx === 0;
              const isHighlighted = highlightId !== null && String(d[itemIdKey]) === String(highlightId);
              const isLast = idx === ranked.length - 1;
              const refMarker = refPct !== null
                ? `<span class="terr-dist-refline${isLast ? " has-label" : ""}" style="--ref:${refPct.toFixed(1)}%" aria-hidden="true">${isLast ? `<span>${escapeHtml(effectiveRefLabel)}</span>` : ""}</span>`
                : "";
              const idStr = String(d[itemIdKey]);
              const nameStr = String(d[itemLabelKey] ?? idStr);
              const actionTxt = typeof itemActionLabel === "function" ? itemActionLabel(d) : "";
              const valFmt = spec.fmt(v);
              const refFmt = hasRef ? spec.fmt(Number(spec.refVal)) : "";
              const refCaptionTitle = (spec.refCaption || "").split(":")[0]?.trim() || effectiveRefLabel;
              const rowCls = [
                "terr-dist-rank-item",
                "is-interactive",
                isLead && highlightId === null ? "is-lead" : "",
                isHighlighted ? "is-highlighted" : "",
              ].filter(Boolean).join(" ");
              return `
                <li class="${rowCls}" tabindex="0" data-tip-head="${escapeHtml(nameStr)}" data-tip-pos="${idx + 1}.º" data-tip-label="${escapeHtml(spec.label)}" data-tip-val="${escapeHtml(valFmt)}"${sub.text ? ` data-tip-sub="${escapeHtml(sub.text)}"` : ""}${sub.cls ? ` data-tip-sub-cls="${escapeHtml(sub.cls)}"` : ""}${refFmt ? ` data-tip-ref-label="${escapeHtml(refCaptionTitle)}" data-tip-ref-val="${escapeHtml(refFmt)}"` : ""}>
                  <span class="terr-dist-pos" aria-hidden="true">${idx + 1}</span>
                  <div class="terr-dist-main">
                    <div class="terr-dist-row-head">
                      <span class="terr-dist-name">${escapeHtml(nameStr)}</span>
                      ${actionTxt ? `<button type="button" class="terr-dist-map-btn" data-item-id="${escapeHtml(idStr)}">${escapeHtml(actionTxt)}<span class="visually-hidden"> (${escapeHtml(nameStr)})</span></button>` : ""}
                    </div>
                    <div class="terr-dist-track-wrap" aria-hidden="true">
                      <div class="terr-dist-track">
                        <span class="terr-dist-fill" style="--pct:${pct.toFixed(1)}%"></span>
                      </div>
                      ${refMarker}
                    </div>
                  </div>
                  <div class="terr-dist-fig">
                    <strong class="terr-dist-val">${escapeHtml(spec.fmt(v))}</strong>
                    <span class="terr-dist-delta${sub.cls ? ` ${sub.cls}` : ""}">${escapeHtml(sub.text)}</span>
                  </div>
                </li>
              `;
            }).join("")}
          </ol>
        </div>
      `,
    };
  }

  function selectIndicator(targetId, { focus = false, scroll = true } = {}) {
    activeId = targetId;
    if (typeof onSelectMetric === "function") onSelectMetric(targetId);
    for (let i = 0; i < metrics.length; i++) {
      const isSel = metrics[i].id === targetId;
      const btn = tabEls[i];
      const pnl = panelEls[i];
      btn.setAttribute("aria-selected", String(isSel));
      btn.tabIndex = isSel ? 0 : -1;
      btn.toggleAttribute("focusgroupstart", isSel);
      if (isSel) {
        pnl.removeAttribute("hidden");
        if (scroll && typeof btn.scrollIntoView === "function") {
          try { btn.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" }); }
          catch { btn.scrollIntoView({ block: "nearest", inline: "nearest" }); }
        }
        if (focus) btn.focus({ preventScroll: true });
      } else {
        pnl.hidden = "until-found";
      }
    }
  }

  for (const spec of metrics) {
    const isSel = spec.id === activeId;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "terr-dist-tab";
    btn.id = `terr-dist-tab-${spec.id}`;
    btn.setAttribute("role", "tab");
    btn.setAttribute("aria-selected", String(isSel));
    btn.tabIndex = isSel ? 0 : -1;
    if (isSel) btn.setAttribute("focusgroupstart", "");
    btn.innerHTML = `
      <span class="terr-dist-tab-name">${escapeHtml(spec.label)}</span>
      <span class="terr-dist-tab-ref">${escapeHtml(spec.railRef || "")}</span>
    `;
    btn.addEventListener("click", () => selectIndicator(spec.id, { focus: false, scroll: true }));
    tablist.appendChild(btn);
    tabEls.push(btn);

    const panel = document.createElement("div");
    panel.className = "terr-dist-tabpanel";
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", btn.id);
    if (!isSel) panel.hidden = "until-found";
    const { html: panelHtml, ranked: panelRanked } = buildPanelData(spec);
    panel.innerHTML = panelHtml;
    panel.addEventListener("beforematch", () => selectIndicator(spec.id, { focus: false, scroll: true }));
    panel.querySelectorAll("button[data-item-id]").forEach((rowBtn) => {
      rowBtn.addEventListener("click", () => {
        if (typeof onSelectItem === "function") onSelectItem(rowBtn.dataset.itemId);
      });
    });
    const innerStage = panel.querySelector(".terr-dist-panel-inner");
    const rankItems = innerStage ? Array.from(innerStage.querySelectorAll(".terr-dist-rank-item[data-tip-head]")) : [];
    if (innerStage && rankItems.length) {
      const tooltip = createChartTooltip(innerStage);
      const hideTip = () => {
        for (const node of rankItems) node.classList.remove("is-active");
        tooltip.hide();
      };
      rankItems.forEach((rowEl, idx) => {
        const item = panelRanked[idx];
        const customTip = typeof spec.tooltip === "function" && item
          ? spec.tooltip(item, { rank: idx + 1, total: panelRanked.length, ranked: panelRanked, spec })
          : null;
        if (customTip === false) {
          rowEl.classList.remove("is-interactive");
          rowEl.removeAttribute("tabindex");
          return;
        }
        const showTip = () => {
          for (const node of rankItems) node.classList.toggle("is-active", node === rowEl);
          if (customTip && Array.isArray(customTip.rows) && customTip.rows.length) {
            const resolvedRows = customTip.rows
              .filter((r) => r && r.label && r.value !== undefined && r.value !== null && r.value !== "")
              .map((r) => ({
                color: r.color ?? (r.dot ? PRIMARY_COLOR : null),
                label: String(r.label),
                value: String(r.value),
                sub: r.sub ? String(r.sub) : "",
                isSub: Boolean(r.isSub),
                section: Boolean(r.section),
                deltaClass: r.deltaClass || "",
              }));
            tooltip.show({
              head: String(customTip.head || rowEl.dataset.tipHead || ""),
              tag: customTip.tag !== undefined ? String(customTip.tag) : (rowEl.dataset.tipPos || ""),
              rows: resolvedRows,
              accent: PRIMARY_COLOR,
              anchorEl: rowEl,
              placement: "vertical",
              preferBelow: idx === 0,
            });
            return;
          }
          const tipRows = [
            {
              color: PRIMARY_COLOR,
              label: rowEl.dataset.tipLabel || spec.label,
              value: rowEl.dataset.tipVal || "—",
            },
          ];
          if (rowEl.dataset.tipSub) {
            tipRows.push({
              label: spec.subLabel || "Diferencia",
              value: rowEl.dataset.tipSub,
              isSub: true,
              deltaClass: rowEl.dataset.tipSubCls || "",
            });
          }
          if (rowEl.dataset.tipRefLabel && rowEl.dataset.tipRefVal) {
            tipRows.push({
              label: rowEl.dataset.tipRefLabel,
              value: rowEl.dataset.tipRefVal,
              isSub: true,
            });
          }
          tooltip.show({
            head: rowEl.dataset.tipHead || "",
            tag: rowEl.dataset.tipPos || "",
            rows: tipRows,
            accent: PRIMARY_COLOR,
            anchorEl: rowEl,
            placement: "vertical",
            preferBelow: idx === 0,
          });
        };
        bindTooltipEvents(rowEl, showTip, hideTip);
      });
    }
    panelsWrap.appendChild(panel);
    panelEls.push(panel);
  }

  tablist.addEventListener("keydown", (e) => {
    const curIdx = tabEls.indexOf(document.activeElement);
    if (curIdx < 0) return;
    let nextIdx = -1;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") nextIdx = (curIdx + 1) % tabEls.length;
    else if (e.key === "ArrowUp" || e.key === "ArrowLeft") nextIdx = (curIdx - 1 + tabEls.length) % tabEls.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = tabEls.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      selectIndicator(metrics[nextIdx].id, { focus: true, scroll: true });
    }
  });

  railWrap.append(railHeading, tablist);
  shell.append(railWrap, panelsWrap);
  root.appendChild(shell);
  return root;
}

/**
 * Searchable hierarchical popover checkbox-tree selector for up to `maxSelected` series.
 */
export function createRegionTreeControl({
  label = "Regiones",
  placeholder = "Buscar región…",
  maxSelected = 6,
  onToggle = null,
  onClear = null,
} = {}) {
  const popoverId = `obs-tree-pop-${Math.random().toString(36).slice(2, 8)}`;
  const wrapper = document.createElement("div");
  wrapper.className = "filter-control terr-tree-control";

  const labelEl = document.createElement("span");
  labelEl.className = "terr-tree-control-label";
  labelEl.textContent = label;

  const emptyTriggerText = `Elegir ${String(label || "regiones").toLowerCase()}…`;
  const trigger = document.createElement("button");
  trigger.type = "button";
  trigger.className = "terr-tree-trigger";
  trigger.setAttribute("popovertarget", popoverId);
  trigger.textContent = emptyTriggerText;

  const popover = document.createElement("div");
  popover.id = popoverId;
  popover.setAttribute("popover", "auto");
  popover.className = "terr-tree-popover";

  const popHead = document.createElement("div");
  popHead.className = "terr-tree-head";

  const searchInput = document.createElement("input");
  searchInput.type = "search";
  searchInput.className = "terr-tree-search";
  searchInput.placeholder = placeholder;
  searchInput.setAttribute("aria-label", `Filtrar ${label.toLowerCase()}`);

  const popMeta = document.createElement("div");
  popMeta.className = "terr-tree-head-meta";
  const countEl = document.createElement("span");
  countEl.className = "terr-tree-count";
  const clearBtn = document.createElement("button");
  clearBtn.type = "button";
  clearBtn.className = "terr-chips-clear";
  clearBtn.textContent = "Limpiar";
  clearBtn.addEventListener("click", () => { if (typeof onClear === "function") onClear(); });
  popMeta.append(countEl, clearBtn);
  popHead.append(searchInput, popMeta);

  const bodyEl = document.createElement("div");
  bodyEl.className = "terr-tree-body";

  popover.append(popHead, bodyEl);
  wrapper.append(labelEl, trigger, popover);

  let lastCtx = null;
  const openBranches = new Set();

  function renderTree() {
    if (!lastCtx) return;
    const { tree, selected } = lastCtx;
    const selSet = new Set(selected);
    const flatCount = (tree.branches || []).length === 0 ? (tree.refs || []).length : 0;
    const effMax = flatCount > 0 ? Math.min(maxSelected, flatCount) : maxSelected;
    const atMax = selected.length >= effMax;
    const q = normalizeSearch(searchInput.value);

    trigger.textContent = selected.length ? `${selected.length}/${effMax} seleccionadas` : emptyTriggerText;
    countEl.textContent = `${selected.length}/${effMax}`;
    clearBtn.hidden = selected.length === 0;

    const frag = document.createDocumentFragment();
    let totalMatches = 0;

    const makeCheckRow = (item, { isLeaf = false, meta = "" } = {}) => {
      const checked = selSet.has(item.id);
      const disabled = !checked && atMax;
      const lbl = document.createElement("label");
      lbl.className = `terr-tree-check${isLeaf ? " is-leaf" : ""}${checked ? " is-checked" : ""}${disabled ? " is-disabled" : ""}`;
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.value = item.id;
      cb.checked = checked;
      cb.disabled = disabled;
      cb.addEventListener("change", () => { if (typeof onToggle === "function") onToggle(item.id, cb.checked); });
      const nm = document.createElement("span");
      nm.className = "terr-tree-name";
      nm.textContent = item.label;
      if (item.hint) {
        const ht = document.createElement("span");
        ht.className = "terr-tree-hint";
        ht.textContent = ` (${item.hint})`;
        nm.appendChild(ht);
      }
      lbl.append(cb, nm);
      if (meta) {
        const mt = document.createElement("span");
        mt.className = "terr-tree-meta";
        mt.textContent = meta;
        lbl.appendChild(mt);
      }
      return lbl;
    };

    const matchedRefs = (tree.refs || []).filter((r) => !q || normalizeSearch(r.label).includes(q));
    if (matchedRefs.length) {
      totalMatches += matchedRefs.length;
      const sec = document.createElement("div");
      sec.className = "terr-tree-section";
      const hd = document.createElement("div");
      hd.className = "terr-tree-sec-title";
      hd.textContent = tree.refsSectionTitle || "Referencias";
      sec.appendChild(hd);
      for (const r of matchedRefs) sec.appendChild(makeCheckRow(r));
      frag.appendChild(sec);
    }

    const branchSec = document.createElement("div");
    branchSec.className = "terr-tree-section";
    let branchMatches = 0;

    for (const br of tree.branches || []) {
      const brHay = normalizeSearch(`${br.label} ${br.hint || ""}`);
      const brMatches = !q || brHay.includes(q);
      const matchedChildren = q
        ? (br.children || []).filter((c) => normalizeSearch(`${c.label} ${c.hint || ""}`).includes(q))
        : (br.children || []);

      if (q && !brMatches && !matchedChildren.length) continue;
      branchMatches += 1;
      totalMatches += 1 + matchedChildren.length;

      const selectedChildrenCount = (br.children || []).filter((c) => selSet.has(c.id)).length;
      const isExpanded = q ? matchedChildren.length > 0 : openBranches.has(br.id);

      const branchEl = document.createElement("div");
      branchEl.className = "terr-tree-branch";

      const rowEl = document.createElement("div");
      rowEl.className = "terr-tree-row";

      const toggleBtn = document.createElement("button");
      toggleBtn.type = "button";
      toggleBtn.className = "terr-tree-toggle";
      toggleBtn.setAttribute("aria-expanded", String(isExpanded));
      toggleBtn.setAttribute("aria-label", `${isExpanded ? "Ocultar" : "Mostrar"} ${tree.childNoun || "elementos"} de ${br.label}`);
      toggleBtn.addEventListener("click", () => {
        if (openBranches.has(br.id)) openBranches.delete(br.id);
        else openBranches.add(br.id);
        renderTree();
      });

      const metaText = selectedChildrenCount > 0 ? `${selectedChildrenCount} sel. · ${br.meta || ""}` : (br.meta || "");
      rowEl.append(toggleBtn, makeCheckRow(br, { meta: metaText }));
      branchEl.appendChild(rowEl);

      const childrenToShow = q && !brMatches ? matchedChildren : (br.children || []);
      if (isExpanded && childrenToShow.length) {
        const listEl = document.createElement("div");
        listEl.className = "terr-tree-children";
        for (const child of childrenToShow) listEl.appendChild(makeCheckRow(child, { isLeaf: true }));
        branchEl.appendChild(listEl);
      }
      branchSec.appendChild(branchEl);
    }

    if (branchMatches > 0) {
      const hd = document.createElement("div");
      hd.className = "terr-tree-sec-title";
      hd.textContent = tree.branchSectionTitle || "Ámbitos";
      branchSec.prepend(hd);
      frag.appendChild(branchSec);
    }

    if (totalMatches === 0) {
      const empty = document.createElement("p");
      empty.className = "terr-tree-empty";
      empty.textContent = "Sin coincidencias para esa búsqueda.";
      frag.appendChild(empty);
    }

    bodyEl.replaceChildren(frag);
  }

  searchInput.addEventListener("input", renderTree);
  if (typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover")) {
    popover.addEventListener("toggle", (ev) => {
      if (ev.newState === "open") {
        searchInput.value = "";
        renderTree();
        requestAnimationFrame(() => searchInput.focus());
      }
    });
  } else {
    trigger.addEventListener("click", () => {
      const opening = !popover.classList.contains(":popover-open");
      popover.classList.toggle(":popover-open", opening);
      if (opening) {
        searchInput.value = "";
        renderTree();
        requestAnimationFrame(() => searchInput.focus());
      }
    });
  }

  return {
    element: wrapper,
    sync({ mode, tree, selected = [] }) {
      const modeChanged = lastCtx && lastCtx.mode !== mode;
      if (modeChanged) {
        openBranches.clear();
        const selSet = new Set(selected);
        for (const br of tree.branches || []) {
          if ((br.children || []).some((c) => selSet.has(c.id))) openBranches.add(br.id);
        }
      }
      lastCtx = { mode, tree, selected };
      renderTree();
    },
  };
}

/**
 * Multi-scope × multi-metric focused ranking spotlight matrix (`rankedSpotlightMatrixView`).
 * Renders each cell as a 3-row depth-of-field window around the focus entity (fading neighbors above & below).
 */
export function rankedSpotlightMatrixView({
  columns = [],
  rows = [],
  ariaLabel = "Matriz de posición comparativa",
  reading = [],
  readingLabel = "Claves analíticas",
} = {}) {
  const root = document.createElement("div");
  root.className = "terr-root is-slide spot-root";
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", ariaLabel);
  if (Array.isArray(reading) && reading.length > 0) {
    root.__deckMeta = { reading, readingLabel, layout: "evenly" };
  }

  const colCount = Math.max(1, columns.length);
  root.style.setProperty("--spot-cols", String(colCount));

  const tooltip = createChartTooltip(root);
  const allRowEls = [];
  const clearActive = () => {
    for (const el of allRowEls) el.classList.remove("is-active");
    tooltip.hide();
  };

  // Shared desktop column headers (aligned with left scope column)
  const colHead = document.createElement("div");
  colHead.className = "spot-col-heads";
  colHead.setAttribute("aria-hidden", "true");
  const corner = document.createElement("div");
  corner.className = "spot-col-corner";
  colHead.appendChild(corner);
  for (const col of columns) {
    const tone = ["green", "teal", "blue"].includes(col.tone) ? col.tone : "blue";
    const h = document.createElement("div");
    h.className = `spot-col-head spot-tone--${tone}`;
    h.innerHTML = `<span class="spot-col-title">${escapeHtml(col.title || "")}</span>`;
    colHead.appendChild(h);
  }
  root.appendChild(colHead);

  const bandsWrap = document.createElement("div");
  bandsWrap.className = "spot-bands";

  for (const rowSpec of rows) {
    const band = document.createElement("section");
    band.className = "spot-band";
    const bandHeadingId = `spot-band-${String(rowSpec.id || Math.random().toString(36).slice(2, 7))}`;
    band.setAttribute("aria-labelledby", bandHeadingId);

    const bandHead = document.createElement("div");
    bandHead.className = "spot-band-head";
    bandHead.innerHTML = `
      <h3 class="spot-band-title" id="${escapeHtml(bandHeadingId)}">${escapeHtml(rowSpec.label || "")}</h3>
      ${rowSpec.meta ? `<span class="spot-band-meta">${escapeHtml(rowSpec.meta)}</span>` : ""}
    `;
    band.appendChild(bandHead);

    const grid = document.createElement("div");
    grid.className = "spot-grid";

    (rowSpec.cells || []).forEach((cell, colIdx) => {
      const colSpec = columns[colIdx] || {};
      const tone = ["green", "teal", "blue"].includes(colSpec.tone) ? colSpec.tone : "blue";
      const card = document.createElement("article");
      card.className = `spot-cell spot-tone--${tone}`;

      const cardHead = document.createElement("div");
      cardHead.className = "spot-cell-head";
      cardHead.innerHTML = `<span class="spot-cell-col-inline">${escapeHtml(colSpec.title || "")}</span>`;
      card.appendChild(cardHead);

      const list = document.createElement("ol");
      list.className = "spot-list";
      const items = cell.items || [];

      for (const it of items) {
        const rel = it.rel || "below";
        const li = document.createElement("li");
        li.className = `spot-item is-${rel}`;
        li.tabIndex = 0;
        li.setAttribute(
          "aria-label",
          it.ariaLabel || `${it.pos}.º ${it.name}: ${it.valueText}${it.subText ? ` (${it.subText})` : ""}`
        );

        const rawPct = Number(it.barPct) || 0;
        const pctW = rawPct > 0 ? Math.max(2, Math.min(100, rawPct)) : 0;
        li.innerHTML = `
          <div class="spot-item-top">
            <span class="spot-item-pos">${escapeHtml(String(it.pos))}.º</span>
            <span class="spot-item-name">${escapeHtml(it.name || "")}</span>
            <span class="spot-item-val">${escapeHtml(it.valueText || "—")}</span>
          </div>
          <div class="spot-item-bar-row">
            <div class="spot-track"><span class="spot-fill" style="--pct:${pctW.toFixed(1)}%"></span></div>
            ${it.subText ? `<span class="spot-item-sub">${escapeHtml(it.subText)}</span>` : ""}
          </div>
        `;

        if (it.tooltip) {
          const showTip = () => {
            for (const el of allRowEls) el.classList.toggle("is-active", el === li);
            const accent = resolveToneColor(root, tone);
            const tipRows = (it.tooltip.rows || [])
              .filter((r) => r && r.label && r.value !== undefined && r.value !== null && r.value !== "")
              .map((r) => ({
                color: r.dot ? accent : null,
                label: r.label,
                value: r.value,
                sub: r.sub || "",
                isSub: Boolean(r.isSub),
                section: Boolean(r.section),
                deltaClass: r.deltaClass || "",
              }));
            tooltip.show({
              head: it.tooltip.head || it.name || "",
              tag: it.tooltip.tag || "",
              rows: tipRows,
              accent,
              anchorEl: li,
              placement: "horizontal",
            });
          };
          bindTooltipEvents(li, showTip, clearActive);
        }

        allRowEls.push(li);
        list.appendChild(li);
      }

      card.appendChild(list);
      grid.appendChild(card);
    });

    band.appendChild(grid);
    bandsWrap.appendChild(band);
  }

  root.appendChild(bandsWrap);
  return root;
}
