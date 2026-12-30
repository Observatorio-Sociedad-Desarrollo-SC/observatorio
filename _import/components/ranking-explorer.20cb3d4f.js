/**
 * Borderless sortable multi-column graphic matrix comparator with slide-up detail sheet (`rankingMatrixExplorerView`).
 */

import { deltaClass, fmtInt, fmtPct } from "./stats.7f12c366.js";
import { bindTooltipEvents, createChartTooltip, resolveToneColor } from "./svg-core.dc0efe3d.js";
import { formatSourceMeta } from "./territorial-shared.321f1b72.js";
import { escapeHtml } from "./theme.b3aea094.js";
import {
  buildDetailHeader,
  buildMirrorHeader,
  buildMirrorRow,
  buildPairStatStrip,
  buildPairTooltipSpec,
  buildUnderlineTabs,
  hasNum,
  renderLegendStripEl,
} from "./mirror-shared.648d8c18.js";

let _reSeq = 0;

/**
 * Borderless sortable multi-column graphic matrix comparator showing all items directly with inline
 * period variations, clickable column volume sorts, cross-row hover tooltips, and slide-up detail sheet.
 */
export function rankingMatrixExplorerView({
  columns = [],
  metrics = null,
  metricALabel = "Serie A",
  metricBLabel = "Serie B",
  toneADeep = "green-deep",
  toneALight = "green-light",
  toneBDeep = "blue-deep",
  toneBLight = "blue-light",
  initialSortCol = null,
  initialSortDir = "desc",
  state = null,
  centerLabel = "Categoría",
  groupLabel = "Elementos",
  switchLabel = "Cambiar",
  backLabel = "Volver",
  items = [],
  legend = [],
  legendNote = "",
  buildDetail = null,
  onSelectItem = null,
  compact = false,
  emptyText = "Sin datos disponibles.",
  defaultAccent = "teal-deep",
  ariaLabel = "Comparador global por categorías",
  reading = [],
  readingLabel = "Claves analíticas",
} = {}) {
  const seq = ++_reSeq;
  const root = document.createElement("div");
  root.className = `terr-root re-root rmx-root${compact ? " is-compact" : ""}`;
  root.__deckMeta = { reading, readingLabel, layout: "fill" };
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", ariaLabel);

  const safeCols = Array.isArray(columns) ? columns : [];
  const safeItems = Array.isArray(items) ? items : [];
  const byKey = new Map(safeItems.map((it) => [it.key, it]));

  root.style.setProperty("--rmx-cols", String(Math.max(1, safeCols.length)));
  if (safeCols.length <= 2) root.classList.add("is-cols-2");

  let sortColId = state?.sortColId && safeCols.some((c) => c.id === state.sortColId)
    ? state.sortColId
    : (safeCols.some((c) => c.id === initialSortCol) ? initialSortCol : (safeCols[0]?.id || null));
  let sortDir = state?.sortDir === "asc" || state?.sortDir === "desc"
    ? state.sortDir
    : (initialSortDir === "asc" ? "asc" : "desc");
  let activeKey = null;
  let activeDetailTabId = state?.activeDetailTabId || "estructura";
  let lastTriggerKey = null;

  const syncExternalState = () => {
    if (!state || typeof state !== "object") return;
    state.sortColId = sortColId;
    state.sortDir = sortDir;
    state.activeKey = activeKey;
    state.activeDetailTabId = activeDetailTabId;
  };

  const workspace = document.createElement("div");
  workspace.className = "re-workspace";

  // Layer 1: Borderless sortable graphic matrix showing all rows with inline variations
  const overviewPane = document.createElement("div");
  overviewPane.className = "re-overview-pane rmx-overview-pane";

  if ((Array.isArray(legend) && legend.length) || legendNote) {
    const legBar = document.createElement("div");
    legBar.className = "rmx-legend-bar";
    if (legendNote) {
      const noteEl = document.createElement("span");
      noteEl.className = "rmx-legend-note";
      noteEl.textContent = String(legendNote);
      legBar.appendChild(noteEl);
    }
    if (Array.isArray(legend) && legend.length) {
      legBar.appendChild(renderLegendStripEl(legend));
    }
    overviewPane.appendChild(legBar);
  }

  const matrixWrap = document.createElement("div");
  matrixWrap.className = "rmx-matrix-wrap";
  const headEl = document.createElement("div");
  headEl.className = "rmx-head";
  const listScroll = document.createElement("div");
  listScroll.className = "rmx-scroll";
  const listInner = document.createElement("div");
  listInner.className = "rmx-inner";
  const listEl = document.createElement("div");
  listEl.className = "rmx-list";
  listEl.setAttribute("role", "group");
  listEl.setAttribute("aria-label", groupLabel || ariaLabel);
  listInner.append(headEl, listEl);
  listScroll.append(listInner);
  matrixWrap.append(listScroll);
  overviewPane.append(matrixWrap);

  // Layer 2: Slide-up detail pane
  const detailPane = document.createElement("div");
  detailPane.className = "re-detail-pane";
  detailPane.setAttribute("role", "region");
  detailPane.setAttribute("aria-hidden", "true");
  detailPane.setAttribute("inert", "");

  workspace.append(overviewPane, detailPane);
  root.appendChild(workspace);

  const tooltip = createChartTooltip(root);
  let activeTipEl = null;
  let suppressFocusTip = false;

  function hideTip() {
    if (activeTipEl) {
      activeTipEl.classList.remove("is-hovered");
      activeTipEl = null;
    }
    tooltip.hide();
  }

  function showTip(anchorEl, tipSpec, placement = "horizontal") {
    if (!tipSpec) return;
    if (activeTipEl && activeTipEl !== anchorEl) activeTipEl.classList.remove("is-hovered");
    activeTipEl = anchorEl;
    anchorEl.classList.add("is-hovered");
    const rows = (tipSpec.rows || [])
      .filter((r) => r && r.label && r.value !== undefined && r.value !== null && r.value !== "")
      .map((r) => ({
        color: r.dot ? resolveToneColor(root, r.tone || tipSpec.accentTone || defaultAccent) : null,
        label: r.label,
        value: r.value,
        sub: r.sub || "",
        isSub: Boolean(r.isSub),
        section: Boolean(r.section),
        deltaClass: r.deltaClass || "",
      }));
    tooltip.show({
      head: tipSpec.head || "",
      tag: tipSpec.tag ?? tipSpec.badge ?? "",
      rows,
      accent: resolveToneColor(root, tipSpec.accentTone || defaultAccent),
      anchorEl,
      placement,
    });
  }

  function attachTip(node, tipSpec, placement = "horizontal") {
    if (!tipSpec) return;
    bindTooltipEvents(
      node,
      () => {
        if (suppressFocusTip) return;
        showTip(node, tipSpec, placement);
      },
      hideTip
    );
  }

  const colVal = (col, item) => (typeof col.getVal === "function" ? col.getVal(item) : null);

  function getSortedItems() {
    const col = safeCols.find((c) => c.id === sortColId) || safeCols[0];
    if (!col) return [...safeItems];
    return [...safeItems].sort((a, b) => {
      const av = colVal(col, a);
      const bv = colVal(col, b);
      const aOk = hasNum(av);
      const bOk = hasNum(bv);
      if (!aOk && !bOk) return String(a.label || "").localeCompare(String(b.label || ""), "es");
      if (!aOk) return 1;
      if (!bOk) return -1;
      const diff = sortDir === "desc" ? Number(bv) - Number(av) : Number(av) - Number(bv);
      return diff !== 0 ? diff : String(a.label || "").localeCompare(String(b.label || ""), "es");
    });
  }

  function toggleSort(colId) {
    if (sortColId === colId) {
      sortDir = sortDir === "desc" ? "asc" : "desc";
    } else {
      sortColId = colId;
      sortDir = "desc";
    }
    syncExternalState();
    renderMatrix();
  }

  function renderMatrix() {
    hideTip();
    const sorted = getSortedItems();

    const colMaxMap = new Map();
    for (const col of safeCols) {
      if (col.barScale === "pct100") continue;
      if (hasNum(col.scaleMax) && Number(col.scaleMax) > 0) {
        colMaxMap.set(col.id, Number(col.scaleMax));
        continue;
      }
      let colMax = 0;
      for (const it of safeItems) {
        const v = colVal(col, it);
        if (hasNum(v)) colMax = Math.max(colMax, Math.max(0, Number(v)));
      }
      colMaxMap.set(col.id, Math.max(0.01, colMax));
    }

    // Sticky sortable column headers
    headEl.replaceChildren();
    const leftHead = document.createElement("div");
    leftHead.className = "rmx-head-label";
    leftHead.innerHTML = `<span>${escapeHtml(centerLabel)}</span>`;
    headEl.appendChild(leftHead);

    for (const col of safeCols) {
      const isColAct = col.id === sortColId;
      const toneCls = ["green", "teal", "blue"].includes(col.tone) ? col.tone : "blue";
      const colHead = document.createElement("div");
      colHead.className = `rmx-col-head rmx-tone--${toneCls}`;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `rmx-sort-btn${isColAct ? " is-active" : ""}`;
      btn.dataset.sortCol = col.id;
      btn.setAttribute("aria-pressed", String(isColAct));
      const arrow = isColAct ? (sortDir === "desc" ? "↓" : "↑") : "";
      btn.innerHTML = `<span class="rmx-dot" aria-hidden="true"></span><span>${escapeHtml(col.label)}${arrow ? `<span class="rmx-arrow" aria-hidden="true">\u00A0${escapeHtml(arrow)}</span>` : ""}</span>`;
      btn.addEventListener("click", () => toggleSort(col.id));
      colHead.appendChild(btn);
      headEl.appendChild(colHead);
    }

    listEl.replaceChildren();
    if (!sorted.length) {
      const emp = document.createElement("p");
      emp.className = "re-empty";
      emp.textContent = emptyText;
      listEl.appendChild(emp);
      return;
    }

    const canOpen = typeof buildDetail === "function";
    const canSelect = !canOpen && typeof onSelectItem === "function";
    const isActionable = canOpen || canSelect;
    sorted.forEach((it, idx) => {
      const rowBtn = document.createElement(isActionable ? "button" : "div");
      if (isActionable) rowBtn.type = "button";
      rowBtn.className = `rmx-row${isActionable ? " is-interactive" : ""}${it.highlighted ? " is-highlighted" : ""}`;
      rowBtn.dataset.key = String(it.key);
      if (!isActionable && it.tooltip) rowBtn.tabIndex = 0;

      const nameCell = document.createElement("div");
      nameCell.className = "rmx-name-cell";
      const rankSpan = document.createElement("span");
      rankSpan.className = `rmx-rank${idx < 3 ? " is-top" : ""}`;
      rankSpan.textContent = String(idx + 1);
      const labelSpan = document.createElement("span");
      labelSpan.className = "rmx-name";
      labelSpan.textContent = it.shortLabel || it.label || "";
      if (it.sublabel || it.badge) {
        const nameStack = document.createElement("div");
        nameStack.className = "rmx-name-stack";
        nameStack.appendChild(labelSpan);
        const subRow = document.createElement("div");
        subRow.className = "rmx-sublabel";
        if (it.badge) {
          const badgeEl = document.createElement("span");
          badgeEl.className = `rmx-badge${it.badgeTone ? ` rmx-badge--${it.badgeTone}` : ""}`;
          badgeEl.textContent = String(it.badge);
          subRow.appendChild(badgeEl);
        }
        if (it.sublabel) {
          const subTxt = document.createElement("span");
          subTxt.textContent = String(it.sublabel);
          subRow.appendChild(subTxt);
        }
        nameStack.appendChild(subRow);
        nameCell.append(rankSpan, nameStack);
      } else {
        nameCell.append(rankSpan, labelSpan);
      }
      rowBtn.appendChild(nameCell);

      for (const col of safeCols) {
        const isColAct = col.id === sortColId;
        const toneCls = ["green", "teal", "blue"].includes(col.tone) ? col.tone : "blue";
        const cell = document.createElement("div");
        cell.className = `rmx-cell rmx-tone--${toneCls}${isColAct ? " is-sorted" : ""}`;
        const v = colVal(col, it);

        if (!hasNum(v)) {
          const nullSpan = document.createElement("span");
          nullSpan.className = "rmx-null";
          nullSpan.textContent = typeof col.nullLabel === "function" ? col.nullLabel(it) : (col.nullLabel || "—");
          cell.appendChild(nullSpan);
        } else {
          const rawNum = Number(v);
          const sharePct = typeof col.getPct === "function" ? col.getPct(it) : null;
          const pctW = col.barScale === "pct100"
            ? (hasNum(sharePct) ? Math.max(0, Math.min(100, Number(sharePct))) : 0)
            : Math.min(100, (Math.max(0, rawNum) / (colMaxMap.get(col.id) || 1)) * 100);
          const valStr = typeof col.fmtVal === "function" ? col.fmtVal(rawNum, it) : fmtInt(rawNum);

          const track = document.createElement("div");
          track.className = "rmx-track";
          const segPct = typeof col.getSegPct === "function" ? col.getSegPct(it) : null;
          if (hasNum(segPct) && pctW > 0) {
            const segWrap = document.createElement("span");
            segWrap.className = "pair-bar-wrap has-value";
            segWrap.style.setProperty("--pct", `${pctW.toFixed(1)}%`);
            const s1Pct = Math.max(0, Math.min(100, Number(segPct)));
            const s1 = document.createElement("span");
            s1.className = `pair-seg tone-${col.toneDeep || `${toneCls}-deep`}`;
            s1.style.setProperty("--seg", `${s1Pct.toFixed(1)}%`);
            const s2 = document.createElement("span");
            s2.className = `pair-seg tone-${col.toneLight || `${toneCls}-light`}`;
            s2.style.setProperty("--seg", `${(100 - s1Pct).toFixed(1)}%`);
            segWrap.append(s1, s2);
            track.appendChild(segWrap);
          } else {
            const fill = document.createElement("span");
            fill.className = `rmx-fill rank-fill-${col.toneBase || toneCls}${pctW > 0 ? " has-value" : ""}`;
            fill.style.setProperty("--pct", `${pctW.toFixed(1)}%`);
            track.appendChild(fill);
          }

          const valStack = document.createElement("div");
          valStack.className = "rmx-cell-stack";

          const valEl = document.createElement("span");
          valEl.className = `rmx-val${isColAct ? " is-active-metric" : ""}`;
          valEl.appendChild(document.createTextNode(valStr));
          const customSuffix = typeof col.getSuffix === "function" ? col.getSuffix(it) : "";
          const suffixStr = customSuffix
            || (hasNum(sharePct)
              ? (typeof col.fmtPct === "function" ? col.fmtPct(Number(sharePct), it) : fmtPct(Number(sharePct), true))
              : "");
          if (suffixStr) {
            const pctSpan = document.createElement("span");
            pctSpan.className = "rmx-val-pct";
            pctSpan.textContent = ` (${suffixStr})`;
            valEl.appendChild(pctSpan);
          }
          valStack.appendChild(valEl);

          const subLines = typeof col.getSubLines === "function" ? col.getSubLines(it) : null;
          for (const sl of Array.isArray(subLines) ? subLines : []) {
            if (!sl) continue;
            const sEl = document.createElement("span");
            sEl.className = `rmx-subline${sl.deltaClass ? ` ${sl.deltaClass}` : ""}${sl.muted ? " is-muted" : ""}`;
            if (sl.value !== undefined && sl.label !== undefined) {
              const vSp = document.createElement("strong");
              vSp.textContent = String(sl.value);
              const lSp = document.createElement("span");
              lSp.textContent = String(sl.label);
              sEl.append(vSp, lSp);
            } else {
              sEl.textContent = String(sl.text ?? sl.value ?? "");
            }
            valStack.appendChild(sEl);
          }

          for (const d of Array.isArray(col.deltas) ? col.deltas : []) {
            const dv = typeof d.get === "function" ? d.get(it) : null;
            const dEl = document.createElement("span");
            const vSpan = document.createElement("span");
            vSpan.className = "rmx-delta-val";
            if (hasNum(dv)) {
              const dn = Number(dv);
              const dCls = Math.abs(dn) < 0.05 ? "is-zero" : deltaClass(dn, col.higherBetter !== false);
              dEl.className = `rmx-delta${dCls ? ` ${dCls}` : ""}`;
              vSpan.textContent = typeof d.fmt === "function" ? d.fmt(dn, it) : String(dn);
            } else {
              dEl.className = "rmx-delta is-missing";
              vSpan.textContent = "—";
            }
            const lblSpan = document.createElement("span");
            lblSpan.className = "rmx-delta-lbl";
            lblSpan.textContent = d.label;
            dEl.append(vSpan, lblSpan);
            valStack.appendChild(dEl);
          }
          cell.append(track, valStack);
        }
        rowBtn.appendChild(cell);
      }

      if (canOpen) {
        rowBtn.addEventListener("click", () => {
          lastTriggerKey = it.key;
          openDetail(it.key);
        });
      } else if (canSelect) {
        rowBtn.addEventListener("click", () => {
          hideTip();
          onSelectItem(it.key, it);
        });
      }
      const rowTip = it.tooltip || (metrics ? buildPairTooltipSpec(it, metrics) : null);
      attachTip(rowBtn, rowTip, "horizontal");
      listEl.appendChild(rowBtn);
    });
  }

  listEl.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const btns = Array.from(listEl.querySelectorAll(".rmx-row"));
    if (!btns.length) return;
    const idx = btns.indexOf(document.activeElement);
    if (idx < 0) return;
    const next = e.key === "ArrowDown"
      ? Math.min(btns.length - 1, idx + 1)
      : Math.max(0, idx - 1);
    if (next === idx) return;
    e.preventDefault();
    btns[next].focus({ preventScroll: false });
    btns[next].scrollIntoView({ block: "nearest" });
  });

  function resolveSubBlockValues(blk, r, parentItem) {
    const isPct = blk.mode === "pct";
    const aCount = hasNum(r.aCount) ? r.aCount : (!isPct && hasNum(r.aVal) ? r.aVal : null);
    const bCount = hasNum(r.bCount) ? r.bCount : (!isPct && hasNum(r.bVal) ? r.bVal : null);
    const aShare = isPct
      ? (hasNum(r.aVal) ? r.aVal : null)
      : (hasNum(parentItem.aVal) && Number(parentItem.aVal) > 0 && hasNum(aCount) ? (Number(aCount) * 100) / Number(parentItem.aVal) : null);
    const bShare = isPct
      ? (hasNum(r.bVal) ? r.bVal : null)
      : (hasNum(parentItem.bVal) && Number(parentItem.bVal) > 0 && hasNum(bCount) ? (Number(bCount) * 100) / Number(parentItem.bVal) : null);
    return { aCount, bCount, aShare, bShare };
  }

  function buildSubBlockRowTooltip(blk, r, parentItem) {
    if (r.tooltip) return r.tooltip;
    const { aCount, bCount, aShare, bShare } = resolveSubBlockValues(blk, r, parentItem);
    const rows = [];
    if (hasNum(aCount) || hasNum(aShare)) {
      rows.push({
        dot: true,
        tone: toneADeep,
        label: blk.tooltipALabel || metricALabel,
        value: hasNum(aCount) ? fmtInt(aCount) : fmtPct(aShare, false),
        sub: hasNum(aCount) && hasNum(aShare) ? `(${fmtPct(aShare, false)})` : "",
      });
      if (!metrics?.isProvisional && hasNum(r.aSubPct)) {
        rows.push({
          label: metrics?.a?.subShortLabel || metrics?.a?.subLabel || "Subcategoría A",
          value: fmtPct(r.aSubPct, false),
          isSub: true,
        });
      }
    }
    const hasBlockA = rows.length > 0;
    if (hasNum(bCount) || hasNum(bShare)) {
      rows.push({
        dot: true,
        tone: toneBDeep,
        label: blk.tooltipBLabel || metricBLabel,
        value: hasNum(bCount) ? fmtInt(bCount) : fmtPct(bShare, false),
        sub: hasNum(bCount) && hasNum(bShare) ? `(${fmtPct(bShare, false)})` : "",
        section: hasBlockA,
      });
      if (!metrics?.isProvisional && hasNum(r.bSubPct)) {
        rows.push({
          label: metrics?.b?.subShortLabel || metrics?.b?.subLabel || "Subcategoría B",
          value: fmtPct(r.bSubPct, false),
          isSub: true,
        });
      }
    }
    if (!rows.length) return null;
    return {
      head: r.label || "",
      accentTone: blk.accentTone || defaultAccent,
      rows,
    };
  }

  function renderDetailSheet(key) {
    const item = byKey.get(key);
    if (!item || typeof buildDetail !== "function") return false;
    const detail = buildDetail(item) || {};
    const titleId = `re-dh-${seq}`;
    detailPane.setAttribute("aria-labelledby", titleId);

    const { head } = buildDetailHeader({
      titleId,
      backLabel,
      groupLabel: detail.breadcrumbGroup || groupLabel,
      title: detail.title || item.label || "",
      titleRef: detail.titleRef || "",
      switchId: `re-sw-${seq}`,
      switchLabel,
      switchItems: getSortedItems(),
      activeKey: key,
      onBack: closeDetail,
      onSwitch: (nextKey) => openDetail(nextKey, { focusBack: false, focusSwitch: true, preserveTab: true }),
    });

    const structInner = document.createElement("div");
    structInner.className = "detail-tabpanel-inner is-structure";

    if (Array.isArray(detail.legend) && detail.legend.length) {
      const legBar = document.createElement("div");
      legBar.className = "detail-legend";
      legBar.appendChild(renderLegendStripEl(detail.legend));
      structInner.appendChild(legBar);
    }

    const structBody = document.createElement("div");
    structBody.className = "detail-structure-body";

    const statsList = Array.isArray(detail.stats) && detail.stats.length
      ? detail.stats
      : (metrics ? buildPairStatStrip(item, metrics) : []);
    if (statsList.length) {
      const strip = document.createElement("div");
      strip.className = "detail-stat-strip";
      for (const st of statsList) {
        const card = document.createElement("article");
        card.className = "kpi-card detail-kpi-card";
        const lbl = document.createElement("h4");
        lbl.className = "kpi-label";
        lbl.textContent = st.label || "";
        const val = document.createElement("div");
        const toneCls = st.tone === "green" || st.tone === "a" ? "green" : st.tone === "teal" ? "teal" : "blue";
        val.className = `kpi-value kpi-value--${toneCls}`;
        val.appendChild(document.createTextNode(String(st.value ?? "—")));
        if (st.suffix) {
          val.appendChild(document.createTextNode(" "));
          const sp = document.createElement("span");
          sp.className = "kpi-pct";
          sp.textContent = st.suffix;
          val.appendChild(sp);
        }
        card.append(lbl, val);
        if (Array.isArray(st.stats) && st.stats.length) {
          const ul = document.createElement("ul");
          ul.className = "kpi-stats";
          ul.setAttribute("role", "list");
          for (const row of st.stats) {
            if (!row || (!row.label && (row.value === null || row.value === undefined || row.value === ""))) continue;
            const li = document.createElement("li");
            const strong = document.createElement("strong");
            if (row.delta && row.delta.value !== null && row.delta.value !== undefined) {
              const cls = deltaClass(row.delta.value, row.delta.goodWhenPositive !== false);
              if (cls) strong.className = cls;
            }
            strong.textContent = String(row.value ?? "—");
            const sp = document.createElement("span");
            sp.textContent = row.label || "";
            li.append(strong, sp);
            ul.appendChild(li);
          }
          card.appendChild(ul);
        }
        strip.appendChild(card);
      }
      structBody.appendChild(strip);
    }

    const blocks = (detail.blocks || []).filter((b) => b && (b.element instanceof Node || (Array.isArray(b.items) && b.items.length)));
    if (blocks.length) {
      const blocksWrap = document.createElement("div");
      const isFullSingle = blocks.length === 1 && Boolean(blocks[0].fullWidth);
      blocksWrap.className = `viz-pair-grid detail-blocks${isFullSingle ? " is-full" : blocks.length === 1 ? " is-single" : ""}`;
      for (const blk of blocks) {
        const sec = document.createElement("section");
        sec.className = "viz-block";
        const blkToneADeep = blk.toneADeep || toneADeep;
        const blkToneALight = blk.toneALight || toneALight;
        const blkToneBDeep = blk.toneBDeep || toneBDeep;
        const blkToneBLight = blk.toneBLight || toneBLight;
        sec.style.setProperty("--mirror-tone-a", `var(--tone-${blkToneADeep})`);
        sec.style.setProperty("--mirror-tone-b", `var(--tone-${blkToneBDeep})`);

        if (blk.title || blk.subtitle) {
          const blkHead = document.createElement("div");
          blkHead.className = "viz-block-head";
          const titleBox = document.createElement("div");
          if (blk.title) {
            const h4 = document.createElement("h4");
            h4.className = "terr-block-title";
            const metaTxt = formatSourceMeta(blk.source);
            h4.innerHTML = `${escapeHtml(blk.title || "")}${metaTxt ? ` <span>${escapeHtml(metaTxt)}</span>` : ""}`;
            titleBox.appendChild(h4);
          }
          if (blk.subtitle) {
            const p = document.createElement("p");
            p.className = "terr-block-sub";
            p.textContent = blk.subtitle;
            titleBox.appendChild(p);
          }
          blkHead.appendChild(titleBox);
          sec.appendChild(blkHead);
        }

        if (blk.element instanceof Node) {
          sec.appendChild(blk.element);
          blocksWrap.appendChild(sec);
          continue;
        }

        const maxVal = blk.mode === "pct"
          ? Math.max(10, ...blk.items.flatMap((r) => [Number(r.aVal) || 0, Number(r.bVal) || 0]))
          : Math.max(0.01, ...blk.items.flatMap((r) => [Number(r.aVal) || 0, Number(r.bVal) || 0]));
        const scaleMaxBlk = blk.mode === "pct" ? Math.min(100, Math.max(maxVal * 1.05, 10)) : maxVal;

        sec.appendChild(
          buildMirrorHeader({
            leftLabel: blk.leftLabel || metricALabel,
            centerLabel: blk.centerHeader || "",
            rightLabel: blk.rightLabel || metricBLabel,
            compact: true,
          })
        );
        const ul = document.createElement("ul");
        ul.className = "mirror-list is-compact";
        ul.setAttribute("role", "list");
        for (const r of blk.items) {
          const li = document.createElement("li");
          li.className = "mirror-item";
          const aW = Math.max(0, Math.min(100, ((Number(r.aVal) || 0) / scaleMaxBlk) * 100));
          const bW = Math.max(0, Math.min(100, ((Number(r.bVal) || 0) / scaleMaxBlk) * 100));
          const { aCount: aCountVal, bCount: bCountVal, aShare: aShareVal, bShare: bShareVal } =
            resolveSubBlockValues(blk, r, item);
          const aText = r.aText ?? (hasNum(aCountVal) ? fmtInt(aCountVal) : (hasNum(aShareVal) ? fmtPct(aShareVal, true) : "—"));
          const aSubText = r.aSubText ?? (hasNum(aCountVal) && hasNum(aShareVal) ? `(${fmtPct(aShareVal, true)})` : "");
          const bText = r.bText ?? (hasNum(bCountVal) ? fmtInt(bCountVal) : (hasNum(bShareVal) ? fmtPct(bShareVal, true) : "—"));
          const bSubText = r.bSubText ?? (hasNum(bCountVal) && hasNum(bShareVal) ? `(${fmtPct(bShareVal, true)})` : "");
          const tipSpec = buildSubBlockRowTooltip(blk, r, item);
          const rowNode = buildMirrorRow({
            label: r.label || "",
            sublabel: r.sublabel || "",
            aW,
            bW,
            aSubPct: metrics?.isProvisional ? null : r.aSubPct,
            bSubPct: metrics?.isProvisional ? null : r.bSubPct,
            aText,
            aSubText,
            bText,
            bSubText,
            toneADeep: r.toneADeep || blkToneADeep,
            toneALight: r.toneALight || blkToneALight,
            toneBDeep: r.toneBDeep || blkToneBDeep,
            toneBLight: r.toneBLight || blkToneBLight,
            fallbackToneA: r.fallbackToneA || blkToneADeep,
            fallbackToneB: r.fallbackToneB || blkToneBDeep,
            interactive: false,
            compact: true,
            focusableStatic: Boolean(tipSpec),
          });
          attachTip(rowNode, tipSpec, "horizontal");
          li.appendChild(rowNode);
          ul.appendChild(li);
        }
        sec.appendChild(ul);
        blocksWrap.appendChild(sec);
      }
      structBody.appendChild(blocksWrap);
    }
    structInner.appendChild(structBody);

    const tabsSpec = [
      { id: "estructura", label: detail.structureTabLabel || "Estructura", node: structInner },
    ];
    if (detail.profileElement instanceof Node) {
      const profInner = document.createElement("div");
      profInner.className = "detail-tabpanel-inner is-profile";
      profInner.appendChild(detail.profileElement);
      tabsSpec.push({ id: "perfil", label: detail.profileTabLabel || "Detalle", node: profInner });
    }
    if (!tabsSpec.some((t) => t.id === activeDetailTabId)) activeDetailTabId = tabsSpec[0].id;

    const { tablist, panelsWrap } = buildUnderlineTabs({
      idPrefix: `re-tab-${seq}`,
      ariaLabel: "Secciones del detalle",
      tabs: tabsSpec,
      activeId: activeDetailTabId,
      onChange: (nextId) => {
        hideTip();
        activeDetailTabId = nextId;
        syncExternalState();
      },
    });
    panelsWrap.addEventListener("scroll", hideTip, { passive: true });
    if (tablist) detailPane.replaceChildren(head, tablist, panelsWrap);
    else detailPane.replaceChildren(head, panelsWrap);
    return true;
  }

  function openDetail(key, { focusBack = true, focusSwitch = false, preserveTab = false } = {}) {
    hideTip();
    if (!preserveTab) activeDetailTabId = "estructura";
    if (!renderDetailSheet(key)) return;
    activeKey = key;
    syncExternalState();
    workspace.classList.add("is-detail-open");
    overviewPane.setAttribute("inert", "");
    overviewPane.setAttribute("aria-hidden", "true");
    detailPane.removeAttribute("inert");
    detailPane.setAttribute("aria-hidden", "false");
    const panelsEl = detailPane.querySelector(".detail-tabpanels");
    if (panelsEl) panelsEl.scrollTop = 0;
    if (focusSwitch) {
      const swSel = detailPane.querySelector(".detail-quick-switch select");
      if (swSel) requestAnimationFrame(() => swSel.focus({ preventScroll: true }));
    } else if (focusBack) {
      const backBtn = detailPane.querySelector(".detail-back-btn");
      if (backBtn) requestAnimationFrame(() => backBtn.focus({ preventScroll: true }));
    }
  }

  function closeDetail() {
    hideTip();
    if (activeKey === null) return;
    const prevKey = lastTriggerKey ?? activeKey;
    activeKey = null;
    syncExternalState();
    workspace.classList.remove("is-detail-open");
    overviewPane.removeAttribute("inert");
    overviewPane.setAttribute("aria-hidden", "false");
    detailPane.setAttribute("inert", "");
    detailPane.setAttribute("aria-hidden", "true");
    if (prevKey !== null) {
      const targetBtn = Array.from(listEl.querySelectorAll(".rmx-row")).find(
        (n) => n.dataset.key === String(prevKey)
      );
      if (targetBtn) {
        requestAnimationFrame(() => {
          suppressFocusTip = true;
          targetBtn.focus({ preventScroll: true });
          suppressFocusTip = false;
        });
      }
    }
  }

  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeKey !== null && !activeTipEl) {
      e.preventDefault();
      closeDetail();
    }
  });
  root.addEventListener("pointerleave", hideTip);
  listScroll.addEventListener("scroll", hideTip, { passive: true });

  renderMatrix();
  if (state?.activeKey != null && typeof buildDetail === "function") {
    if (byKey.has(state.activeKey)) {
      openDetail(state.activeKey, { focusBack: false, preserveTab: true });
    } else {
      state.activeKey = null;
    }
  }
  return root;
}
