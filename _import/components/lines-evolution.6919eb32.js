/**
 * Multi-series interactive historical evolution view with scale/range/compare controls (`createMultiSeriesEvolutionView`).
 */

import { el, svgEl } from "./dom.515bfffe.js";
import {
  deltaClass,
  fmtDec,
  fmtInt,
  fmtPct,
  fmtPeriodFull,
  fmtPeriodShort,
  formatSeriesDelta,
  formatSeriesValue,
  niceAxisTicks,
} from "./stats.26cf804d.js";
import {
  bindChartPointerHandlers,
  createChartTooltip,
  createPlotScales,
  pointerToSeriesIndex,
  renderCompareDateControl,
  renderCompareHandles,
  renderHorizontalGrid,
} from "./svg-core.7fbae578.js";
import { categoricalPalette, escapeHtml, readableInkColor } from "./theme.5f229fee.js";
import { renderLineSegments, renderPointDots, renderXAxisTick } from "./lines-shared.f2567c45.js";
import { createRegionTreeControl } from "./territorial-views.cb6b3e88.js";
import { filterBar, selectControl } from "./ui.0c03e468.js";

function renderMultiSeriesSvgChart({
  labels,
  series,
  unit = "",
  higherBetter = undefined,
  scaleMode = "raw",
  height = 315,
  onRangeChange = null,
  compareCtrlHost = null,
} = {}) {
  const stage = el("div", "chart-stage");
  const isBase100 = scaleMode === "base100";
  const rawPlotted = (series || []).filter((s) => s.values.some((v) => v !== null && v !== undefined && Number.isFinite(Number(v))));
  if (!rawPlotted.length || !labels?.length) {
    stage.innerHTML = `<p class="block-sub">No hay datos suficientes para la combinación seleccionada.</p>`;
    return stage;
  }

  const plotted = isBase100
    ? rawPlotted.map((s) => {
        const baseIdx = s.values.findIndex((v) => v !== null && v !== undefined && Number.isFinite(Number(v)) && Number(v) !== 0);
        const baseVal = baseIdx >= 0 ? Number(s.values[baseIdx]) : null;
        return {
          ...s,
          rawValues: s.values,
          baseVal,
          baseLabel: baseIdx >= 0 ? labels[baseIdx] : "",
          values: s.values.map((v) =>
            v !== null && v !== undefined && Number.isFinite(Number(v)) && baseVal
              ? (Number(v) / baseVal) * 100
              : null
          ),
        };
      })
    : rawPlotted.map((s) => ({ ...s, rawValues: s.values }));

  const isPeriodCode = /^\d{4}(?:-(?:\d{2}|[TS]\d))?$/.test(String(labels[0] || ""));
  const fmtLblShort = (lbl) => (isPeriodCode && labels.length > 18 ? fmtPeriodShort(lbl) : String(lbl));
  const fmtLblFull = (lbl) => (isPeriodCode ? fmtPeriodFull(lbl, true) : `Año ${lbl}`);

  const rawVals = plotted.flatMap((s) => s.values).filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v))).map(Number);
  const showRef100 = isBase100 || unit === "pts";
  if (showRef100) rawVals.push(100);
  const rawMin = Math.min(...rawVals);
  const rawMax = Math.max(...rawVals);
  const span = Math.max(0.1, rawMax - rawMin);
  const isCountUnit = unit === "pers." || unit === "cont." || unit === "hab" || unit === "hab/km²" || unit === "int";
  let yMin;
  let yMax;
  let yTicks;
  if (showRef100 || labels.length > 18 || isCountUnit) {
    const loPad = rawMin >= 0 ? Math.max(0, rawMin - span * 0.04) : rawMin - span * 0.04;
    const nice = niceAxisTicks(loPad, rawMax + span * 0.04, 5);
    yMin = nice.min;
    yMax = nice.max;
    yTicks = nice.ticks;
  } else {
    yMin = rawMin >= 0 ? Math.max(0, rawMin - span * 0.08) : rawMin - span * 0.08;
    yMax = rawMax + span * 0.08;
    yTicks = Array.from({ length: 5 }, (_, i) => yMin + ((yMax - yMin) * i) / 4);
  }

  const W = height > 260 ? 1140 : 960;
  const H = height;
  const scales = createPlotScales({ w: W, h: H, padL: 66, padR: 38, topY: 18, botY: H - 30, n: labels.length, yMin, yMax });
  const { padL, padR, topY, botY, plotW, plotH, n, xAt, yAt } = scales;

  const fmtAxis = (v) => {
    if (isBase100 || unit === "pts") return fmtDec(v, Math.abs(v) < 10 ? 1 : 0);
    if (unit === "€" || unit === "€1") return `${fmtInt(v)} €`;
    if (unit === "M€") return `${fmtDec(v, Math.abs(v) < 10 ? 1 : 0)} M€`;
    if (unit === "%") return fmtPct(v);
    if (unit === "días") return `${fmtDec(v, 1)} d.`;
    if (isCountUnit || Math.abs(v) >= 1000) return fmtInt(v);
    if (Math.abs(v) < 1e-9) return "0";
    return fmtDec(v, Math.abs(v) < 100 ? 1 : 0);
  };
  const fmtVal = (v) => (isBase100 ? `${fmtDec(v, 1)} pts` : formatSeriesValue(v, unit, { includeHabUnit: true }));
  const fmtRawVal = (v) => formatSeriesValue(v, unit, { includeHabUnit: true });

  const svg = svgEl("svg", {
    class: height > 260 ? "chart-svg chart-svg--multi" : "chart-svg chart-svg--multi-compact",
    viewBox: `0 0 ${W} ${H}`,
    tabindex: "0",
    role: "img",
    "aria-label": "Evolución histórica interactiva",
  });

  const rangeBand = svgEl("rect", {
    class: "terr-range-band",
    x: "0", y: String(topY), width: "0", height: String(plotH),
    fill: "var(--sc-blue)", "fill-opacity": "0.09", opacity: "0",
    style: "pointer-events:none",
  });
  svg.appendChild(rangeBand);

  renderHorizontalGrid({ svg, padL, padR, w: W, yTicks, yAt, formatTick: fmtAxis, fontSize: 12.2, topY, botY });

  if (showRef100) {
    const by100 = yAt(100);
    if (by100 >= topY && by100 <= botY) {
      svg.appendChild(svgEl("line", {
        x1: String(padL), y1: by100.toFixed(1), x2: String(W - padR), y2: by100.toFixed(1),
        stroke: "var(--chart-axis)", "stroke-width": "1.2", "stroke-dasharray": "4,3",
      }));
      const has100Tick = yTicks.some((t) => Math.abs(Number(t) - 100) < 0.01);
      const nearTick = yTicks.some((t) => Math.abs(yAt(t) - by100) < 13);
      if (!has100Tick && !nearTick) {
        const lbl100 = svgEl("text", {
          x: (padL - 8).toFixed(1),
          y: (by100 + 4).toFixed(1),
          "text-anchor": "end",
          "font-size": "11.2",
          "font-weight": "700",
          fill: "var(--sc-black)",
        });
        lbl100.textContent = "100";
        svg.appendChild(lbl100);
      }
    }
  }

  // Smart x-axis grid & tick spacing for both short annual and long monthly series
  if (n <= 18) {
    labels.forEach((lbl, i) => {
      const vx = xAt(i);
      const isLast = i === n - 1;
      svg.appendChild(svgEl("line", { x1: vx.toFixed(1), y1: String(topY), x2: vx.toFixed(1), y2: String(botY), stroke: "var(--chart-grid-v)", "stroke-width": isLast ? "0.9" : "0.85" }));
      renderXAxisTick(svg, { x: vx, botY, label: lbl, isHighlight: isLast, fontSize: 12 });
    });
  } else {
    const maxTicks = Math.max(5, Math.floor(plotW / 86));
    const hasSubPeriod = labels.some((l) => String(l).includes("-"));
    let lastTickX = -Infinity;
    labels.forEach((lbl, i) => {
      const sLbl = String(lbl);
      const parts = sLbl.split("-");
      const yr = parts[0];
      const tag = parts[1] || "";
      const isYearStart = !tag || tag === "01" || tag === "T1" || tag === "S1";
      const isEdge = i === 0 || i === n - 1;
      const vx = xAt(i);

      if (hasSubPeriod && n > 48) {
        if (isYearStart || isEdge) {
          svg.appendChild(svgEl("line", {
            x1: vx.toFixed(1), y1: String(topY), x2: vx.toFixed(1), y2: String(botY),
            stroke: isYearStart ? "var(--chart-grid-v)" : "var(--chart-grid-v-soft)",
            "stroke-width": isYearStart ? "0.85" : "0.6",
          }));
          const minGap = plotW / maxTicks;
          const isLast = i === n - 1;
          const drawLbl =
            (isLast && vx - lastTickX >= 38) ||
            (isYearStart && !isLast && vx - lastTickX >= minGap * 0.78 && (xAt(n - 1) - vx >= 42)) ||
            (i === 0 && !isYearStart);
          if (drawLbl) {
            renderXAxisTick(svg, {
              x: vx,
              botY,
              label: isLast ? fmtLblShort(sLbl) : yr,
              isHighlight: isLast,
              fontSize: 11.4,
            });
            lastTickX = vx;
          }
        }
      } else {
        const step = Math.max(1, Math.ceil(n / maxTicks));
        const show = i % step === 0 || i === n - 1;
        if (show) {
          svg.appendChild(svgEl("line", {
            x1: vx.toFixed(1), y1: String(topY), x2: vx.toFixed(1), y2: String(botY),
            stroke: isYearStart || isEdge ? "var(--chart-grid-v)" : "var(--chart-grid-v-soft)",
            "stroke-width": isYearStart || isEdge ? "0.85" : "0.6",
          }));
          if (i === n - 1 || (vx - lastTickX >= (plotW / maxTicks) * 0.65 && xAt(n - 1) - vx >= 40)) {
            renderXAxisTick(svg, { x: vx, botY, label: fmtLblShort(sLbl), isHighlight: i === n - 1, fontSize: 11.2 });
            lastTickX = vx;
          }
        }
      }
    });
  }

  const showLineDots = n <= 48;
  for (const s of plotted) {
    const segs = [];
    let cur = [];
    s.values.forEach((v, i) => {
      if (v === null || v === undefined || !Number.isFinite(Number(v))) {
        if (cur.length) { segs.push(cur); cur = []; }
      } else {
        cur.push([xAt(i), yAt(v)]);
      }
    });
    if (cur.length) segs.push(cur);
    renderLineSegments(svg, segs, { stroke: s.color, strokeWidth: s.strokeWidth || 2.2, dasharray: s.dashed ? "5 3" : undefined });
    if (showLineDots) {
      const dotR = n <= 14 ? "2.8" : "1.9";
      for (const seg of segs) renderPointDots(svg, seg, { r: dotR, fill: s.color });
    } else if (segs.length) {
      const lastSeg = segs[segs.length - 1];
      const lastPt = lastSeg[lastSeg.length - 1];
      if (lastPt) renderPointDots(svg, [lastPt], { r: "3.2", fill: s.color, stroke: "var(--canvas)", strokeWidth: 1.2 });
    }
  }

  const cross = svgEl("line", { class: "terr-crosshair", x1: "0", y1: String(topY), x2: "0", y2: String(botY), stroke: "var(--sc-black)", "stroke-dasharray": "3,3", "stroke-width": "1.2", opacity: "0" });
  const crossB = svgEl("line", { class: "terr-crosshair-b", x1: "0", y1: String(topY), x2: "0", y2: String(botY), stroke: "var(--sc-blue)", "stroke-dasharray": "3,3", "stroke-width": "1.2", opacity: "0" });
  const activeDots = svgEl("g", { class: "terr-active-dots", style: "pointer-events:none" });
  const hit = svgEl("rect", { class: "terr-hit", x: String(padL), y: String(topY), width: String(plotW), height: String(plotH), fill: "transparent" });
  const handlesG = svgEl("g", { class: "terr-handles" });
  svg.append(cross, crossB, activeDots, hit, handlesG);
  stage.appendChild(svg);

  const tooltip = createChartTooltip(stage);
  let anchorIdx = null;
  let endIdx = null;

  const renderDotsAt = (indices) => {
    activeDots.replaceChildren();
    for (const idx of indices) {
      const cx = xAt(idx).toFixed(1);
      for (const s of plotted) {
        const v = s.values[idx];
        if (v === null || v === undefined || !Number.isFinite(Number(v))) continue;
        activeDots.appendChild(svgEl("circle", {
          cx, cy: yAt(v).toFixed(1), r: "4.8",
          fill: s.color, stroke: "var(--canvas)", "stroke-width": "1.7",
        }));
      }
    }
  };

  const hideAll = () => {
    rangeBand.setAttribute("opacity", "0");
    cross.setAttribute("opacity", "0");
    crossB.setAttribute("opacity", "0");
    activeDots.replaceChildren();
    handlesG.replaceChildren();
    tooltip.hide();
  };

  const showSingle = (idx) => {
    if (idx === null || idx < 0 || idx >= n) { hideAll(); return; }
    const cx = xAt(idx);
    rangeBand.setAttribute("opacity", "0");
    cross.setAttribute("x1", cx.toFixed(1));
    cross.setAttribute("x2", cx.toFixed(1));
    cross.setAttribute("opacity", "1");
    crossB.setAttribute("opacity", "0");
    handlesG.replaceChildren();
    renderDotsAt([idx]);

    tooltip.show({
      head: fmtLblFull(labels[idx]),
      rows: plotted.map((s) => ({
        color: s.color,
        label: s.label,
        value: isBase100
          ? `${fmtVal(s.values[idx])} (${fmtRawVal(s.rawValues[idx])})`
          : fmtVal(s.values[idx]),
      })),
      svg,
      svgWidth: W,
      xSvg: cx,
    });
  };

  const showRange = (idx1, idx2) => {
    const a = Math.min(idx1, idx2);
    const b = Math.max(idx1, idx2);
    if (a === b) { showSingle(a); return; }
    const xA = xAt(a);
    const xB = xAt(b);
    rangeBand.setAttribute("x", xA.toFixed(1));
    rangeBand.setAttribute("width", Math.max(1, xB - xA).toFixed(1));
    rangeBand.setAttribute("opacity", "1");
    cross.setAttribute("x1", xA.toFixed(1));
    cross.setAttribute("x2", xA.toFixed(1));
    cross.setAttribute("opacity", "1");
    crossB.setAttribute("x1", xB.toFixed(1));
    crossB.setAttribute("x2", xB.toFixed(1));
    crossB.setAttribute("opacity", "1");
    renderDotsAt([a, b]);
    renderCompareHandles(handlesG, xA, xB, botY, fmtLblShort(labels[a]), fmtLblShort(labels[b]));

    const rows = plotted.map((s) => {
      const vA = s.rawValues[a];
      const vB = s.rawValues[b];
      const { text: dText, diff } = formatSeriesDelta(vA, vB, unit);
      const dCls = diff !== null && typeof higherBetter === "boolean" ? deltaClass(diff, higherBetter) : "";
      const row = el("div", "tt-row");
      const pairStr = isBase100
        ? `${fmtDec(s.values[a], 1)} → ${fmtDec(s.values[b], 1)} pts`
        : `${fmtRawVal(vA)} → ${fmtRawVal(vB)}`;
      row.innerHTML = `
        <span class="tt-label"><span class="tt-dot" style="background:${s.color}"></span>${escapeHtml(s.label)}</span>
        <span class="tt-val"><span class="tt-pair">${escapeHtml(pairStr)}</span> <strong class="tt-delta${dCls ? ` ${dCls}` : ""}">${escapeHtml(dText)}</strong></span>
      `;
      return row;
    });
    tooltip.show({
      head: `${fmtLblFull(labels[a])} → ${fmtLblFull(labels[b])}`,
      badge: "Comparativa",
      rows,
      svg,
      svgWidth: W,
      xSvg: xB,
      pinned: true,
    });
  };

  const renderCompareCtrl = () => {
    renderCompareDateControl(compareCtrlHost, {
      labels: labels.map((l) => (isPeriodCode ? fmtPeriodFull(l, false) : String(l))),
      codes: isPeriodCode ? labels : null,
      startIdx: anchorIdx,
      endIdx,
      fromAriaLabel: isPeriodCode ? "Periodo inicial" : "Año inicial",
      toAriaLabel: isPeriodCode ? "Periodo final" : "Año final",
      onActivate: () => {
        anchorIdx = 0;
        endIdx = n - 1;
        showRange(anchorIdx, endIdx);
        notifyRange([anchorIdx, endIdx]);
      },
      onChangeRange: (fromIdx, toIdx) => {
        anchorIdx = fromIdx;
        endIdx = toIdx;
        showRange(anchorIdx, endIdx);
        notifyRange([anchorIdx, endIdx]);
      },
      onClear: () => {
        anchorIdx = null;
        endIdx = null;
        hideAll();
        notifyRange(null);
      },
    });
  };

  const notifyRange = (pair) => {
    renderCompareCtrl();
    if (typeof onRangeChange === "function") onRangeChange(pair);
  };

  bindChartPointerHandlers(svg, {
    getRange: () => (anchorIdx !== null && endIdx !== null ? [anchorIdx, endIdx] : null),
    getIndex: (ev, isDragging) => (!isDragging && ev.target !== hit ? null : pointerToSeriesIndex(svg, scales, ev, { clampOutside: true })),
    onRange: (a, b) => {
      anchorIdx = a;
      endIdx = b;
      showRange(a, b);
      notifyRange([a, b]);
    },
    onHover: (idx) => showSingle(idx),
    onLeave: () => { if (!tooltip.element.hidden) hideAll(); },
  });

  if (typeof document !== "undefined") {
    const onDocKeyDown = (ev) => {
      if (ev.key !== "Escape") return;
      if (!stage.isConnected) { document.removeEventListener("keydown", onDocKeyDown); return; }
      if (anchorIdx !== null || endIdx !== null) {
        anchorIdx = null;
        endIdx = null;
        hideAll();
        notifyRange(null);
      }
    };
    document.addEventListener("keydown", onDocKeyDown);
  }

  renderCompareCtrl();
  return stage;
}

export function createMultiSeriesEvolutionView({
  modes = {},
  initialMode = null,
  maxSeries = 6,
  emptyTitle = "Ninguna región seleccionada.",
  emptyHint = "Abre Regiones en la barra superior para elegir territorios.",
  missingValueNote = "Sin dato",
  rangePresets = null,
  defaultRange = "max",
  scaleMode = "raw",
  showTitleMeta = true,
  reading = [],
  readingLabel = "Claves analíticas",
  onStateChange = null,
} = {}) {
  const modeKeys = Object.keys(modes);
  const startMode = initialMode && modes[initialMode] ? initialMode : modeKeys[0];
  const palette = categoricalPalette(maxSeries);
  const colorSlotsByMode = Object.fromEntries(modeKeys.map((k) => [k, new Map()]));
  const indicatorByMode = Object.fromEntries(modeKeys.map((k) => [k, modes[k].initialIndicator || modes[k].metrics?.[0]?.id || ""]));
  const selectedByMode = Object.fromEntries(modeKeys.map((k) => [k, [...(modes[k].defaultSelected || [])]]));
  let currentRange = defaultRange || "max";
  let currentScaleMode = scaleMode === "base100" ? "base100" : "raw";

  function syncColorSlots(mode, activeIds) {
    const slots = colorSlotsByMode[mode];
    if (!slots) return;
    if (!activeIds.length) { slots.clear(); return; }
    const activeSet = new Set(activeIds);
    for (const key of [...slots.keys()]) if (!activeSet.has(key)) slots.delete(key);
    const used = new Set(slots.values());
    for (const id of activeIds) {
      if (slots.has(id)) continue;
      let free = 0;
      while (used.has(free) && free < maxSeries - 1) free += 1;
      slots.set(id, free);
      used.add(free);
    }
  }
  for (const k of modeKeys) syncColorSlots(k, selectedByMode[k]);

  let currentMode = startMode;
  const currentModeCfg = () => modes[currentMode];
  const currentIndicatorId = () => indicatorByMode[currentMode];
  const currentMetricSpec = () => {
    const list = currentModeCfg()?.metrics || [];
    return list.find((m) => m.id === currentIndicatorId()) || list[0];
  };
  const currentSelected = () => selectedByMode[currentMode] || [];
  const setCurrentSelected = (ids) => {
    const uniq = [];
    for (const id of ids) {
      if (id && !uniq.includes(id)) uniq.push(id);
      if (uniq.length >= maxSeries) break;
    }
    selectedByMode[currentMode] = uniq;
    syncColorSlots(currentMode, uniq);
  };
  const colorForId = (id) => palette[(colorSlotsByMode[currentMode]?.get(id) ?? 0) % palette.length];

  const root = el("div", "terr-root");
  root.__deckMeta = { reading, readingLabel, layout: "evenly" };
  const stage = el("div", "terr-evo-stage");
  const evoBody = el("div", "terr-evo-body");
  const chartWrap = el("div", "terr-chart-wrap");
  const summaryStrip = el("div", "terr-evo-strip", { "aria-label": "Resumen por región" });
  evoBody.append(chartWrap, summaryStrip);
  stage.append(evoBody);
  root.appendChild(stage);

  const emitState = () => {
    if (typeof onStateChange === "function") {
      onStateChange({
        mode: currentMode,
        indicator: currentIndicatorId(),
        selected: [...currentSelected()],
        range: currentRange,
        scaleMode: currentScaleMode,
      });
    }
  };

  function sliceByRange(labels, series, perYear) {
    if (!rangePresets || !labels.length || currentRange === "max") {
      return { labels, series };
    }
    const ppy = Math.max(1, Number(perYear) || 12);
    if (ppy === 1 && currentRange === "1y") {
      const keep = Math.min(labels.length, 6);
      return { labels: labels.slice(-keep), series: series.map((s) => ({ ...s, values: s.values.slice(-keep) })) };
    }
    const count = currentRange === "1y" ? ppy + 1 : currentRange === "5y" ? ppy * 5 + 1 : labels.length;
    if (count >= labels.length) return { labels, series };
    return {
      labels: labels.slice(-count),
      series: series.map((s) => ({ ...s, values: s.values.slice(-count) })),
    };
  }

  function render() {
    const cfg = currentModeCfg();
    const spec = currentMetricSpec();
    if (!cfg || !spec) return;
    if (typeof cfg.sanitizeSelection === "function") {
      setCurrentSelected(cfg.sanitizeSelection(currentSelected(), spec.id));
    }
    const activeIds = currentSelected();
    const rawData = cfg.getData(spec.id, activeIds) || { labels: [], series: [], sourceShort: "", note: "", fallbackPeriod: "" };
    const fullSeries = (rawData.series || []).map((s) => ({ ...s, color: colorForId(s.id) }));
    const fullLabels = rawData.labels || [];
    const perYear = rawData.periodsPerYear ?? cfg.periodsPerYear ?? 1;
    const effScaleMode = rawData.scaleMode
      ? (rawData.scaleMode === "base100" ? "base100" : "raw")
      : (cfg.allowBase100 === false ? "raw" : currentScaleMode);
    const { labels, series } = sliceByRange(fullLabels, fullSeries, perYear);
    const unit = spec.unit || "";

    chartWrap.replaceChildren();
    const head = el("div", "terr-chart-head");
    const titleEl = el("h3", "terr-block-title");
    const isPeriodLbl = labels.length > 0 && /^\d{4}(?:-(?:\d{2}|[TS]\d))?$/.test(String(labels[0]));
    const metaParts = [];
    if (rawData.sourceShort) metaParts.push(rawData.sourceShort);
    if (effScaleMode === "base100") metaParts.push("base 100");
    const metaStr = metaParts.length ? `(${metaParts.join(" · ")})` : "";
    if (showTitleMeta && metaStr) {
      titleEl.innerHTML = `${escapeHtml(spec.label)} <span>${escapeHtml(metaStr)}</span>`;
    } else {
      titleEl.textContent = spec.label;
    }

    const headTools = el("div", "terr-chart-tools");
    if (Array.isArray(rangePresets) && rangePresets.length > 0 && fullLabels.length > 2) {
      const rTabs = el("div", "range-tabs", { role: "toolbar", "aria-label": "Ventana temporal" });
      for (const [rKey, rLbl] of rangePresets) {
        if (perYear === 1 && rKey === "1y") continue;
        const pressed = currentRange === rKey || (perYear === 1 && currentRange === "1y" && rKey === "5y");
        const rBtn = el("button", "range-btn", { type: "button", "data-range": rKey, "aria-pressed": pressed ? "true" : "false" });
        rBtn.textContent = rLbl;
        rBtn.addEventListener("click", () => {
          currentRange = rKey;
          render();
        });
        rTabs.appendChild(rBtn);
      }
      headTools.appendChild(rTabs);
    }

    const compareCtrlHost = el("div", "compare-ctrl");
    headTools.appendChild(compareCtrlHost);
    head.append(titleEl, headTools);

    if (activeIds.length === 0) {
      const emptyBox = el("div", "terr-evo-empty");
      emptyBox.innerHTML = `<p><strong>${escapeHtml(emptyTitle)}</strong></p><p>${escapeHtml(emptyHint)}</p>`;
      chartWrap.append(head, emptyBox);
      summaryStrip.replaceChildren();
      emitState();
      return;
    }

    const fmtStatLbl = (l) => (isPeriodLbl ? fmtPeriodShort(l) : String(l));
    const fmtStatTag = (txt) => (showTitleMeta ? `(${txt})` : `· ${txt}`);
    const renderSummaryStrip = (rangePair = null) => {
      summaryStrip.innerHTML = series.map((s) => {
        if (rangePair) {
          const [a, b] = rangePair;
          const vA = s.values[a];
          const vB = s.values[b];
          const { text: dText, diff } = formatSeriesDelta(vA, vB, unit);
          const dCls = diff !== null && typeof spec.higherBetter === "boolean" ? deltaClass(diff, spec.higherBetter) : "";
          return `
            <article class="terr-evo-stat">
              <h4 class="terr-evo-stat-label"><span class="terr-line-swatch${s.dashed ? " is-dashed" : ""}" style="color:${s.color}" aria-hidden="true"></span>${escapeHtml(s.label)} <span>${escapeHtml(fmtStatTag(`${fmtStatLbl(labels[a])} → ${fmtStatLbl(labels[b])}`))}</span></h4>
              <div class="terr-evo-stat-val" style="color:${readableInkColor(s.color)}">${escapeHtml(formatSeriesValue(vB, unit))}</div>
              <p class="terr-evo-stat-sub"><strong${dCls ? ` class="${dCls}"` : ""}>${escapeHtml(dText)}</strong> frente a ${escapeHtml(fmtStatLbl(labels[a]))}</p>
            </article>
          `;
        }
        const pairs = s.values.map((v, i) => [labels[i], v]).filter(([, v]) => v !== null && v !== undefined && Number.isFinite(Number(v)));
        if (!pairs.length) {
          return `
            <article class="terr-evo-stat">
              <h4 class="terr-evo-stat-label"><span class="terr-line-swatch${s.dashed ? " is-dashed" : ""}" style="color:${s.color}" aria-hidden="true"></span>${escapeHtml(s.label)}</h4>
              <div class="terr-evo-stat-val" style="color:${readableInkColor(s.color)}">—</div>
              <p class="terr-evo-stat-sub">${escapeHtml(missingValueNote)}</p>
            </article>
          `;
        }
        const last = pairs[pairs.length - 1];
        const first = pairs[0];
        const baseSub = effScaleMode === "base100" && first[1]
          ? `<p class="terr-evo-stat-sub">Índice <strong>${escapeHtml(fmtDec((Number(last[1]) / Number(first[1])) * 100, 1))}</strong> (inicio = 100)</p>`
          : "";
        return `
          <article class="terr-evo-stat">
            <h4 class="terr-evo-stat-label"><span class="terr-line-swatch${s.dashed ? " is-dashed" : ""}" style="color:${s.color}" aria-hidden="true"></span>${escapeHtml(s.label)}</h4>
            <div class="terr-evo-stat-val" style="color:${readableInkColor(s.color)}">${escapeHtml(formatSeriesValue(last[1], unit))}</div>
            ${baseSub}
          </article>
        `;
      }).join("");
    };

    const chartNode = renderMultiSeriesSvgChart({
      labels,
      series,
      unit,
      higherBetter: spec.higherBetter,
      scaleMode: effScaleMode,
      height: 315,
      onRangeChange: renderSummaryStrip,
      compareCtrlHost,
    });

    if (rawData.note) {
      const sub = el("p", "terr-block-sub");
      sub.textContent = rawData.note;
      chartWrap.append(head, sub, chartNode);
    } else {
      chartWrap.append(head, chartNode);
    }

    renderSummaryStrip(null);
    emitState();
  }

  render();

  return {
    element: root,
    getState: () => ({
      mode: currentMode,
      indicator: currentIndicatorId(),
      selected: [...currentSelected()],
      range: currentRange,
      scaleMode: currentScaleMode,
    }),
    refresh: () => render(),
    setFilters({ mode, indicator, addTerritory, removeTerritory, selected, clear, range, scaleMode: nextScale } = {}) {
      if (mode && modes[mode]) currentMode = mode;
      if (indicator !== undefined) indicatorByMode[currentMode] = indicator;
      if (range !== undefined) currentRange = range;
      if (nextScale === "raw" || nextScale === "base100") currentScaleMode = nextScale;
      if (clear) setCurrentSelected([]);
      else if (Array.isArray(selected)) setCurrentSelected(selected);
      if (addTerritory) {
        const cur = currentSelected();
        if (!cur.includes(addTerritory) && cur.length < maxSeries) setCurrentSelected([...cur, addTerritory]);
      }
      if (removeTerritory) setCurrentSelected(currentSelected().filter((x) => x !== removeTerritory));
      render();
    },
  };
}

/**
 * High-level DRY evolution panel wiring frequency/mode, indicator, optional scale, and series tree
 * controls onto `createMultiSeriesEvolutionView` in one declarative call.
 * Supports either `catalog` (grouped indicator definitions + optional frequency selector)
 * or `modes` (multi-hierarchy mode configs with custom `buildTree`).
 */
export function createEvolutionPanel({
  catalog = null,
  freqOptions = null,
  defaultFreq = "mensual",
  freqLabel = "Frecuencia",
  trimLeadingNulls = false,
  modes = null,
  initialMode = null,
  modeOptions = null,
  modeLabel = "Ámbito",
  indicatorLabel = "Indicador",
  seriesLabel = "Series",
  seriesPlaceholder = "Buscar serie…",
  scaleLabel = "Escala",
  showScale = false,
  maxSeries = 6,
  emptyTitle = "Ninguna serie seleccionada.",
  emptyHint = "Abre Series en la barra superior para elegir qué líneas mostrar.",
  missingValueNote = "Sin dato en este periodo",
  rangePresets = [["1y", "1 año"], ["5y", "5 años"], ["max", "Máx."]],
  defaultRange = "max",
  scaleMode = "raw",
  showTitleMeta = false,
  reading = [],
  readingLabel = "Claves analíticas",
  buildTree = null,
} = {}) {
  const PPY_MAP = { mensual: 12, trimestral: 4, semestral: 2, anual: 1 };
  let evoCtrl = null;
  let treeCtrl = null;
  let freqSelect = null;
  let modeSelect = null;
  let indSelect = null;
  let scaleSelect = null;

  if (Array.isArray(catalog) && catalog.length > 0) {
    const byId = new Map(catalog.map((item) => [item.id, item]));
    const firstDef = catalog[0];
    let currentFreq = defaultFreq;

    const groupedMap = new Map();
    for (const item of catalog) {
      const grp = item.group || "Indicadores";
      if (!groupedMap.has(grp)) groupedMap.set(grp, []);
      groupedMap.get(grp).push({ value: item.id, label: item.label });
    }
    const groups = groupedMap.size > 1
      ? [...groupedMap.entries()].map(([label, options]) => ({ label, options }))
      : null;

    if (Array.isArray(freqOptions) && freqOptions.length > 1) {
      freqSelect = selectControl({ label: freqLabel, options: freqOptions, value: currentFreq });
      freqSelect.addEventListener("input", () => {
        currentFreq = freqSelect.value;
        evoCtrl?.refresh();
      });
    }

    indSelect = selectControl({
      label: indicatorLabel,
      ...(groups ? { groups } : { options: catalog.map((c) => ({ value: c.id, label: c.label })) }),
      value: firstDef.id,
    });
    indSelect.addEventListener("input", () => {
      const ind = indSelect.value;
      const def = byId.get(ind) || firstDef;
      evoCtrl?.setFilters({ indicator: ind, selected: [...(def.defaults || [])] });
    });

    if (showScale) {
      scaleSelect = selectControl({
        label: scaleLabel,
        options: [
          { value: "raw", label: "Valores originales" },
          { value: "base100", label: "Base 100" },
        ],
        value: scaleMode === "base100" ? "base100" : "raw",
      });
      scaleSelect.addEventListener("input", () => evoCtrl?.setFilters({ scaleMode: scaleSelect.value }));
    }

    treeCtrl = createRegionTreeControl({
      label: seriesLabel,
      placeholder: seriesPlaceholder,
      maxSelected: maxSeries,
      onToggle: (id, checked) => evoCtrl?.setFilters(checked ? { addTerritory: id } : { removeTerritory: id }),
      onClear: () => evoCtrl?.setFilters({ clear: true }),
    });

    const syncControls = (st = evoCtrl?.getState()) => {
      if (!st) return;
      const def = byId.get(st.indicator) || firstDef;
      if (indSelect.value !== st.indicator) indSelect.value = st.indicator;
      if (scaleSelect) {
        scaleSelect.hidden = def.allowBase100 === false;
        if (scaleSelect.value !== st.scaleMode) scaleSelect.value = st.scaleMode;
      }
      treeCtrl.sync({
        mode: st.indicator,
        tree: {
          refs: (def.refs || []).map(({ id, label }) => ({ id, label })),
          refsSectionTitle: def.refsTitle || "Series",
          branches: [],
        },
        selected: st.selected,
      });
    };

    evoCtrl = createMultiSeriesEvolutionView({
      initialMode: "all",
      maxSeries,
      rangePresets,
      defaultRange,
      scaleMode,
      showTitleMeta,
      emptyTitle,
      emptyHint,
      missingValueNote,
      reading,
      readingLabel,
      modes: {
        all: {
          metrics: catalog.map(({ id, label, unit, higherBetter }) => ({ id, label, unit, higherBetter })),
          initialIndicator: firstDef.id,
          defaultSelected: [...(firstDef.defaults || [])],
          sanitizeSelection: (selected, indId) => {
            const def = byId.get(indId) || firstDef;
            const valid = new Set((def.refs || []).map((r) => r.id));
            return selected.filter((id) => valid.has(id));
          },
          getData: (indId, activeIds) => {
            const def = byId.get(indId) || firstDef;
            const raw = typeof def.getBlock === "function" ? (def.getBlock(currentFreq) || {}) : {};
            const rawLabels = raw.labels || [];
            const dict = raw.dict || {};
            const refMap = new Map((def.refs || []).map((r) => [r.id, r]));
            const rawSeries = activeIds.map((id) => {
              const ref = refMap.get(id) || { label: id };
              return {
                id,
                label: ref.label,
                strokeWidth: ref.strokeWidth || 2.2,
                values: dict[id] || [],
              };
            });
            let startIdx = 0;
            if (trimLeadingNulls) {
              while (
                startIdx < rawLabels.length &&
                rawSeries.length > 0 &&
                rawSeries.every((s) => s.values[startIdx] === null || s.values[startIdx] === undefined)
              ) {
                startIdx += 1;
              }
            }
            return {
              labels: startIdx > 0 ? rawLabels.slice(startIdx) : rawLabels,
              series: startIdx > 0 ? rawSeries.map((s) => ({ ...s, values: s.values.slice(startIdx) })) : rawSeries,
              scaleMode: showScale ? undefined : "raw",
              periodsPerYear: PPY_MAP[currentFreq] || 12,
              sourceShort: def.sourceShort || "",
              note: typeof def.note === "function" ? def.note() : (def.note || ""),
            };
          },
        },
      },
      onStateChange: syncControls,
    });

    syncControls(evoCtrl.getState());
    const filterBarEl = filterBar({
      left: [freqSelect, indSelect, scaleSelect, treeCtrl.element].filter(Boolean),
    });
    return { element: evoCtrl.element, filterBarEl, controller: evoCtrl, syncControls };
  }

  const modeMap = modes || {};
  const modeKeys = Object.keys(modeMap);
  const startMode = initialMode && modeMap[initialMode] ? initialMode : modeKeys[0];
  const metricOptsFor = (mode) => (modeMap[mode]?.metrics || []).map((m) => ({ value: m.id, label: m.label }));

  const syncControls = (st = evoCtrl?.getState()) => {
    if (!st) return;
    if (modeSelect && modeSelect.value !== st.mode) modeSelect.value = st.mode;
    if (indSelect) {
      const opts = metricOptsFor(st.mode);
      if (modeOptions) indSelect.setOptions(opts, st.indicator, opts[0]?.value);
      else if (indSelect.value !== st.indicator) indSelect.value = st.indicator;
    }
    if (scaleSelect) {
      const cfg = modeMap[st.mode];
      const spec = (cfg?.metrics || []).find((m) => m.id === st.indicator);
      const allowBase100 = cfg?.allowBase100 !== false && spec?.allowBase100 !== false;
      scaleSelect.hidden = !allowBase100;
      if (scaleSelect.value !== st.scaleMode) scaleSelect.value = st.scaleMode;
    }
    if (treeCtrl && typeof buildTree === "function") {
      treeCtrl.sync({
        mode: st.mode,
        tree: buildTree(st.mode, st.indicator, st),
        selected: st.selected,
      });
    }
  };

  if (Array.isArray(modeOptions) && modeOptions.length > 1) {
    modeSelect = selectControl({ label: modeLabel, options: modeOptions, value: startMode });
    modeSelect.addEventListener("input", () => evoCtrl?.setFilters({ mode: modeSelect.value }));
  }

  const initMetrics = metricOptsFor(startMode);
  indSelect = selectControl({
    label: indicatorLabel,
    options: initMetrics,
    value: modeMap[startMode]?.initialIndicator || initMetrics[0]?.value || "",
  });
  indSelect.addEventListener("input", () => evoCtrl?.setFilters({ indicator: indSelect.value }));

  if (showScale) {
    scaleSelect = selectControl({
      label: scaleLabel,
      options: [
        { value: "raw", label: "Valores originales" },
        { value: "base100", label: "Base 100" },
      ],
      value: scaleMode === "base100" ? "base100" : "raw",
    });
    scaleSelect.addEventListener("input", () => evoCtrl?.setFilters({ scaleMode: scaleSelect.value }));
  }

  treeCtrl = createRegionTreeControl({
    label: seriesLabel,
    placeholder: seriesPlaceholder,
    maxSelected: maxSeries,
    onToggle: (id, checked) => evoCtrl?.setFilters(checked ? { addTerritory: id } : { removeTerritory: id }),
    onClear: () => evoCtrl?.setFilters({ clear: true }),
  });

  evoCtrl = createMultiSeriesEvolutionView({
    modes: modeMap,
    initialMode: startMode,
    maxSeries,
    emptyTitle,
    emptyHint,
    missingValueNote,
    rangePresets,
    defaultRange,
    scaleMode,
    showTitleMeta,
    reading,
    readingLabel,
    onStateChange: syncControls,
  });

  syncControls(evoCtrl.getState());
  const filterBarEl = filterBar({
    left: [modeSelect, indSelect, scaleSelect, treeCtrl.element].filter(Boolean),
  });
  return { element: evoCtrl.element, filterBarEl, controller: evoCtrl, syncControls };
}
