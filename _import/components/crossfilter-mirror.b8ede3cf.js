/**
 * Linked N-dimension interactive cross-filter mirror board (`crossFilterMirrorView`).
 */

import {
  deltaClass,
  fmtDec,
  fmtDeltaAbsPct,
  fmtInt,
  fmtPct,
  fmtSignedInt,
} from "./stats.26cf804d.js";
import { bindTooltipEvents, createChartTooltip, resolveToneColor } from "./svg-core.7fbae578.js";
import { escapeHtml } from "./theme.5f229fee.js";
import { buildMirrorHeader, buildMirrorRow, renderLegendStripEl } from "./mirror-shared.7d6ad410.js";

let _cfmSeq = 0;

/**
 * Borderless N-dimension linked cross-filter mirror board.
 * Clicking any category toggles a filter on that dimension and recalculates all sibling dimensions
 * in real time from the compact multidimensional cube supplied by the caller.
 */
export function crossFilterMirrorView({
  dimensions = [],
  cells = [],
  hasYoy = false,
  cols = 2,
  layout = "grid",
  scaleMode = "composition",
  showBalance = false,
  balanceLabel = "Saldo neto",
  legend = [],
  leftHeader = "Serie A",
  centerHeader = "Categoría",
  rightHeader = "Serie B",
  leftLabel = "Serie A",
  leftSubLabel = "Subgrupo A",
  leftUnit = "A",
  leftTone = "green-deep",
  leftLightTone = "green-light",
  leftHigherBetter = false,
  rightLabel = "Serie B",
  rightSubLabel = "Subgrupo B",
  rightUnit = "B",
  rightTone = "blue-deep",
  rightLightTone = "blue-light",
  rightHigherBetter = true,
  hintText = "Pulsa cualquier categoría para cruzar variables",
  clearLabel = "Limpiar",
  removeDimLabel = "Quitar",
  ariaLabel = "Comparativa multidimensional interactiva",
  state = null,
  reading = [],
  readingLabel = "Claves analíticas",
} = {}) {
  const seq = ++_cfmSeq;
  const root = document.createElement("div");
  root.className = "terr-root cfm-root";
  root.style.setProperty("--mirror-tone-a", `var(--tone-${leftTone})`);
  root.style.setProperty("--mirror-tone-b", `var(--tone-${rightTone})`);
  root.__deckMeta = { reading, readingLabel, layout: "evenly" };
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", ariaLabel);
  if (!dimensions.length || !cells.length) {
    const empty = document.createElement("p");
    empty.className = "terr-block-sub";
    empty.textContent = "Sin datos desagregados disponibles para este periodo.";
    root.appendChild(empty);
    return root;
  }

  const numDims = dimensions.length;
  const filters = Array.from({ length: numDims }, (_, d) => {
    const saved = state?.filters?.[d];
    const maxCat = (dimensions[d]?.labels || []).length;
    return Number.isInteger(saved) && saved >= 0 && saved < maxCat ? saved : null;
  });
  const syncExternalState = () => {
    if (state && typeof state === "object") state.filters = [...filters];
  };

  const topbar = document.createElement("div");
  topbar.className = "cfm-topbar";
  const legendEl = renderLegendStripEl(legend);

  const statusEl = document.createElement("div");
  statusEl.className = "cfm-status";
  statusEl.setAttribute("aria-live", "polite");
  topbar.append(legendEl, statusEl);

  const grid = document.createElement("div");
  grid.className = layout === "asymmetric-3" && numDims === 3
    ? "cfm-grid viz-pair-grid is-asymmetric-3"
    : "cfm-grid viz-pair-grid";
  grid.style.setProperty("--cfm-cols", String(Math.max(1, cols)));

  root.append(topbar, grid);

  const tooltip = createChartTooltip(root);
  let activeRowEl = null;

  function hideTip() {
    if (activeRowEl) {
      activeRowEl.classList.remove("is-hovered");
      activeRowEl = null;
    }
    tooltip.hide();
  }

  function showTip(rowEl, dim, bucket) {
    if (activeRowEl && activeRowEl !== rowEl) activeRowEl.classList.remove("is-hovered");
    activeRowEl = rowEl;
    rowEl.classList.add("is-hovered");

    const leftColor = resolveToneColor(root, leftTone);
    const rightColor = resolveToneColor(root, rightTone);
    const showSub = dim?.segmented !== false;

    const rows = [
      {
        color: leftColor,
        label: leftLabel,
        value: fmtInt(bucket.left),
        sub: `(${fmtPct(bucket.leftPct, false)})`,
      },
    ];
    if (showSub && leftSubLabel) {
      rows.push({
        label: leftSubLabel,
        value: fmtInt(bucket.leftSub),
        sub: `(${fmtPct(bucket.leftSubPct, false)})`,
        isSub: true,
      });
    }
    if (hasYoy && bucket.prevLeft > 0) {
      const diffL = bucket.left - bucket.prevLeft;
      const pctL = (diffL * 100) / bucket.prevLeft;
      rows.push({
        label: "Var. interanual",
        value: fmtDeltaAbsPct(diffL, pctL),
        deltaClass: deltaClass(diffL, Boolean(leftHigherBetter)),
        isSub: true,
      });
    }
    rows.push({
      color: rightColor,
      label: rightLabel,
      value: fmtInt(bucket.right),
      sub: `(${fmtPct(bucket.rightPct, false)})`,
      section: true,
    });
    if (showSub && rightSubLabel) {
      rows.push({
        label: rightSubLabel,
        value: fmtInt(bucket.rightSub),
        sub: `(${fmtPct(bucket.rightSubPct, false)})`,
        isSub: true,
      });
    }
    if (hasYoy && bucket.prevRight > 0) {
      const diffR = bucket.right - bucket.prevRight;
      const pctR = (diffR * 100) / bucket.prevRight;
      rows.push({
        label: "Var. interanual",
        value: fmtDeltaAbsPct(diffR, pctR),
        deltaClass: deltaClass(diffR, rightHigherBetter !== false),
        isSub: true,
      });
    }
    if (showBalance) {
      const diffBal = bucket.left - bucket.right;
      const ratio = bucket.right > 0 ? bucket.left / bucket.right : null;
      rows.push({
        label: balanceLabel,
        value: fmtSignedInt(diffBal),
        sub: ratio !== null ? `(${fmtDec(ratio, 2)}×)` : "",
        section: true,
      });
    }

    const isFirstRow = Boolean(rowEl.parentElement && rowEl.parentElement.querySelector(".mirror-row") === rowEl);
    tooltip.show({
      head: bucket.label,
      rows,
      accent: leftColor,
      anchorEl: rowEl,
      placement: "vertical",
      preferBelow: isFirstRow,
    });
  }

  function aggregateCohort() {
    let left = 0;
    let right = 0;
    for (const c of cells) {
      let ok = true;
      for (let d = 0; d < numDims; d++) {
        if (filters[d] !== null && c.dims[d] !== filters[d]) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      left += Number(c.left) || 0;
      right += Number(c.right) || 0;
    }
    return { left, right };
  }

  const baseTotals = aggregateCohort();

  function aggregateDim(dimIdx) {
    const dim = dimensions[dimIdx];
    const buckets = (dim.labels || []).map((label, catIdx) => ({
      catIdx,
      label,
      left: 0,
      leftSub: 0,
      right: 0,
      rightSub: 0,
      prevLeft: 0,
      prevRight: 0,
    }));
    let totLeft = 0;
    let totRight = 0;
    for (const c of cells) {
      let ok = true;
      for (let d = 0; d < numDims; d++) {
        if (d === dimIdx) continue;
        if (filters[d] !== null && c.dims[d] !== filters[d]) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      const b = buckets[c.dims[dimIdx]];
      if (!b) continue;
      b.left += Number(c.left) || 0;
      b.leftSub += Number(c.leftSub) || 0;
      b.right += Number(c.right) || 0;
      b.rightSub += Number(c.rightSub) || 0;
      if (hasYoy) {
        b.prevLeft += Number(c.prevLeft) || 0;
        b.prevRight += Number(c.prevRight) || 0;
      }
      totLeft += Number(c.left) || 0;
      totRight += Number(c.right) || 0;
    }
    for (const b of buckets) {
      b.leftPct = totLeft > 0 ? (b.left * 100) / totLeft : 0;
      b.leftSubPct = b.left > 0 ? (b.leftSub * 100) / b.left : 0;
      b.rightPct = totRight > 0 ? (b.right * 100) / totRight : 0;
      b.rightSubPct = b.right > 0 ? (b.rightSub * 100) / b.right : 0;
    }
    return { buckets, totLeft, totRight };
  }

  function render(focusTarget = null) {
    hideTip();

    const activeDimIndices = [];
    for (let d = 0; d < numDims; d++) {
      if (filters[d] !== null) activeDimIndices.push(d);
    }

    statusEl.replaceChildren();
    if (!activeDimIndices.length) {
      if (hintText) {
        const hint = document.createElement("span");
        hint.className = "cfm-hint";
        hint.textContent = hintText;
        statusEl.appendChild(hint);
      }
    } else {
      const chipsWrap = document.createElement("div");
      chipsWrap.className = "cfm-chips";
      for (const dIdx of activeDimIndices) {
        const d = dimensions[dIdx];
        const catLbl = d.labels[filters[dIdx]] || "";
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "cfm-chip";
        chip.setAttribute("aria-label", `${removeDimLabel} filtro ${d.title}: ${catLbl}`);
        chip.innerHTML = `<span>${escapeHtml(d.shortLabel || d.title)}: <strong>${escapeHtml(catLbl)}</strong></span><span aria-hidden="true">×</span>`;
        chip.addEventListener("click", () => {
          filters[dIdx] = null;
          syncExternalState();
          render();
        });
        chipsWrap.appendChild(chip);
      }
      const cohort = aggregateCohort();
      const lShare = baseTotals.left > 0 ? (cohort.left * 100) / baseTotals.left : 0;
      const rShare = baseTotals.right > 0 ? (cohort.right * 100) / baseTotals.right : 0;
      const summary = document.createElement("span");
      summary.className = "cfm-cohort";
      if (showBalance) {
        const diffBal = cohort.left - cohort.right;
        const ratio = cohort.right > 0 ? ` · ${fmtDec(cohort.left / cohort.right, 2)}×` : "";
        summary.textContent = `${fmtInt(cohort.left)} ${leftUnit} vs ${fmtInt(cohort.right)} ${rightUnit} (${fmtSignedInt(diffBal)}${ratio})`;
      } else {
        summary.textContent = `${fmtInt(cohort.left)} ${leftUnit} (${fmtPct(lShare, false)}) · ${fmtInt(cohort.right)} ${rightUnit} (${fmtPct(rShare, false)})`;
      }

      const clearBtn = document.createElement("button");
      clearBtn.type = "button";
      clearBtn.className = "cfm-clear";
      clearBtn.textContent = clearLabel;
      clearBtn.addEventListener("click", () => {
        filters.fill(null);
        syncExternalState();
        render();
      });

      statusEl.append(chipsWrap, summary, clearBtn);
    }

    grid.replaceChildren();
    const isSharedScale = scaleMode === "shared";
    dimensions.forEach((dim, dIdx) => {
      const agg = aggregateDim(dIdx);
      const maxPct = Math.max(10, ...agg.buckets.flatMap((b) => [b.leftPct, b.rightPct])) * 1.05;
      const maxAbs = Math.max(1, ...agg.buckets.flatMap((b) => [b.left, b.right])) * 1.04;
      const selCat = filters[dIdx];
      const useSubSeg = dim.segmented !== false;
      const isCompact = Boolean(dim.compact) || agg.buckets.length >= 8;

      const block = document.createElement("section");
      block.className = "viz-block cfm-block";
      block.setAttribute("aria-labelledby", `cfm-h-${seq}-${dim.id}`);

      const head = document.createElement("div");
      head.className = "viz-block-head";
      const titleGroup = document.createElement("div");
      const h3 = document.createElement("h3");
      h3.className = "block-title";
      h3.id = `cfm-h-${seq}-${dim.id}`;
      h3.textContent = dim.title || "";
      titleGroup.appendChild(h3);
      if (dim.subtitle) {
        const sub = document.createElement("p");
        sub.className = "block-sub";
        sub.textContent = dim.subtitle;
        titleGroup.appendChild(sub);
      }
      head.appendChild(titleGroup);
      if (selCat !== null) {
        const rmBtn = document.createElement("button");
        rmBtn.type = "button";
        rmBtn.className = "cfm-block-clear";
        rmBtn.textContent = removeDimLabel;
        rmBtn.setAttribute("aria-label", `${removeDimLabel} filtro de ${dim.title}`);
        rmBtn.addEventListener("click", () => {
          filters[dIdx] = null;
          syncExternalState();
          render();
        });
        head.appendChild(rmBtn);
      }
      block.appendChild(head);

      block.appendChild(
        buildMirrorHeader({
          leftLabel: leftHeader,
          centerLabel: dim.centerHeader || centerHeader,
          rightLabel: rightHeader,
          compact: isCompact,
        })
      );

      const list = document.createElement("div");
      list.className = isCompact ? "mirror-list cfm-list is-compact" : "mirror-list cfm-list";

      for (const b of agg.buckets) {
        const lW = isSharedScale
          ? Math.max(0, Math.min(100, (b.left / maxAbs) * 100))
          : Math.max(0, Math.min(100, (b.leftPct / maxPct) * 100));
        const rW = isSharedScale
          ? Math.max(0, Math.min(100, (b.right / maxAbs) * 100))
          : Math.max(0, Math.min(100, (b.rightPct / maxPct) * 100));
        const isSel = selCat === b.catIdx;
        const isDimmed = selCat !== null && !isSel;
        const rowTone = Array.isArray(dim.rowTones) ? dim.rowTones[b.catIdx] : null;
        const balSub = showBalance
          ? `${fmtSignedInt(b.left - b.right)}${b.right > 0 ? ` · ${fmtDec(b.left / b.right, 2)}×` : ""}`
          : "";

        const rowBtn = buildMirrorRow({
          label: b.label,
          sublabel: balSub,
          aW: lW,
          bW: rW,
          aSubPct: useSubSeg && b.left > 0 ? b.leftSubPct : null,
          bSubPct: useSubSeg && b.right > 0 ? b.rightSubPct : null,
          aText: fmtInt(b.left),
          aSubText: isSharedScale ? "" : (agg.totLeft > 0 ? `(${fmtPct(b.leftPct, true)})` : ""),
          bText: fmtInt(b.right),
          bSubText: isSharedScale ? "" : (agg.totRight > 0 ? `(${fmtPct(b.rightPct, true)})` : ""),
          toneADeep: rowTone?.left || leftTone,
          toneALight: leftLightTone,
          toneBDeep: rowTone?.right || rightTone,
          toneBLight: rightLightTone,
          fallbackToneA: rowTone?.left || leftTone,
          fallbackToneB: rowTone?.right || rightTone,
          interactive: true,
          compact: isCompact,
          active: isSel,
          dimmed: isDimmed,
          ariaPressed: isSel,
          ariaLabel: `${b.label}. ${leftLabel}: ${fmtInt(b.left)} (${fmtPct(b.leftPct, false)}). ${rightLabel}: ${fmtInt(b.right)} (${fmtPct(b.rightPct, false)}).${balSub ? ` ${balanceLabel}: ${balSub}.` : ""}`,
          dataset: { dim: dIdx, cat: b.catIdx },
          onClick: () => {
            filters[dIdx] = filters[dIdx] === b.catIdx ? null : b.catIdx;
            syncExternalState();
            render({ dIdx, catIdx: b.catIdx });
          },
        });

        bindTooltipEvents(rowBtn, () => showTip(rowBtn, dim, b), hideTip);

        list.appendChild(rowBtn);
      }

      block.appendChild(list);
      grid.appendChild(block);
    });

    if (focusTarget) {
      const target = grid.querySelector(`.mirror-row[data-dim="${focusTarget.dIdx}"][data-cat="${focusTarget.catIdx}"]`);
      if (target) target.focus({ preventScroll: true });
    }
  }

  root.addEventListener("pointerleave", hideTip);
  render();
  return root;
}
