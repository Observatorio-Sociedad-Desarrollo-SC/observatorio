/**
 * Internal shared native SVG charting core.
 * Provides unified scales, axes, gridlines, legends, corporate `.chart-tooltip`,
 * crosshair/pointer drag handlers, and the compare-dates popover control.
 */

import { el, svgEl } from "./dom.515bfffe.js";
import { PRIMARY_COLOR, wrapAxisLabel } from "./theme.b3aea094.js";

/* ── Scales & Geometry ───────────────────────────────────────────────────────────────────── */

export function createLinearScale(domainMin, domainMax, rangeMin, rangeMax) {
  const span = domainMax - domainMin;
  const safeSpan = Math.abs(span) < 1e-12 ? 1 : span;
  const rSpan = rangeMax - rangeMin;
  const fn = (v) => rangeMin + ((Number(v) - domainMin) / safeSpan) * rSpan;
  fn.invert = (p) => domainMin + ((Number(p) - rangeMin) / (rSpan || 1)) * safeSpan;
  fn.domain = [domainMin, domainMax];
  fn.range = [rangeMin, rangeMax];
  return fn;
}

export function createBandScale(domain, rangeMin, rangeMax, { paddingInner = 0.24, paddingOuter = 0.16 } = {}) {
  const list = Array.isArray(domain) ? domain : [];
  const n = list.length;
  const totalSpan = Math.max(0, rangeMax - rangeMin);
  if (n === 0) {
    const fn = () => rangeMin;
    fn.bandwidth = 0;
    fn.step = 0;
    fn.center = () => rangeMin;
    return fn;
  }
  const denom = Math.max(1e-6, n - paddingInner + paddingOuter * 2);
  const step = totalSpan / denom;
  const bandwidth = Math.max(1, step * (1 - paddingInner));
  const start = rangeMin + step * paddingOuter;
  const idxMap = new Map(list.map((d, i) => [String(d), i]));
  const fn = (val) => {
    const idx = idxMap.get(String(val));
    return idx === undefined ? start : start + idx * step;
  };
  fn.bandwidth = bandwidth;
  fn.step = step;
  fn.center = (val) => fn(val) + bandwidth / 2;
  fn.atIndex = (i) => start + i * step;
  fn.centerAtIndex = (i) => start + i * step + bandwidth / 2;
  return fn;
}

export function createTimeScale(minMs, maxMs, rangeMin, rangeMax) {
  const span = Math.max(1, maxMs - minMs);
  const rSpan = rangeMax - rangeMin;
  return (ms) => rangeMin + ((ms - minMs) / span) * rSpan;
}

export function createPlotScales({ w, h, padL, padR, topY, botY, n, yMin = 0, yMax }) {
  const plotW = w - padL - padR;
  const plotH = botY - topY;
  const ySpan = Math.max(1e-9, yMax - yMin);
  return {
    w,
    h,
    padL,
    padR,
    topY,
    botY,
    plotW,
    plotH,
    n,
    yMin,
    yMax,
    xAt: (idx) => (n <= 1 ? padL + plotW / 2 : padL + (idx / (n - 1)) * plotW),
    yAt: (val) => botY - ((Number(val) - yMin) / ySpan) * plotH,
  };
}

/* ── Gridlines, Axes & Legends ───────────────────────────────────────────────────────────── */

export function renderHorizontalGrid({
  svg,
  padL,
  padR,
  w,
  yTicks = [],
  yAt,
  formatTick = (v) => String(v),
  fontSize = 11.5,
  yLabel = null,
  topY = 16,
  botY = 200,
} = {}) {
  for (const gv of yTicks) {
    const gy = yAt(gv);
    const isZero = Math.abs(Number(gv)) < 1e-9;
    svg.appendChild(svgEl("line", {
      x1: padL.toFixed(1),
      y1: gy.toFixed(1),
      x2: (w - padR).toFixed(1),
      y2: gy.toFixed(1),
      stroke: isZero ? "var(--chart-axis)" : "var(--chart-grid)",
      "stroke-width": isZero ? "1.1" : "0.75",
    }));
    const lbl = svgEl("text", {
      x: (padL - 8).toFixed(1),
      y: (gy + 4).toFixed(1),
      "text-anchor": "end",
      "font-size": String(fontSize),
      fill: "var(--sc-muted)",
    });
    lbl.textContent = formatTick(gv);
    svg.appendChild(lbl);
  }
  if (yLabel) {
    const yTitle = svgEl("text", {
      x: String(padL),
      y: String(Math.max(11, topY - 6)),
      "text-anchor": "start",
      "font-size": "10.5",
      "font-weight": "600",
      fill: "var(--sc-muted)",
    });
    yTitle.textContent = yLabel;
    svg.appendChild(yTitle);
  }
  return botY;
}

export function renderVerticalGrid({
  svg,
  topY,
  botY,
  xTicks = [],
  xAt,
  formatTick = (v) => String(v),
  fontSize = 11.2,
  xLabel = null,
  padL = 56,
  w = 640,
  padR = 20,
} = {}) {
  for (const gv of xTicks) {
    const gx = xAt(gv);
    const isZero = Math.abs(Number(gv)) < 1e-9;
    svg.appendChild(svgEl("line", {
      x1: gx.toFixed(1),
      y1: topY.toFixed(1),
      x2: gx.toFixed(1),
      y2: botY.toFixed(1),
      stroke: isZero ? "var(--chart-axis)" : "var(--chart-grid)",
      "stroke-width": isZero ? "1.1" : "0.75",
    }));
    const lbl = svgEl("text", {
      x: gx.toFixed(1),
      y: (botY + 16).toFixed(1),
      "text-anchor": "middle",
      "font-size": String(fontSize),
      fill: "var(--sc-muted)",
    });
    lbl.textContent = formatTick(gv);
    svg.appendChild(lbl);
  }
  if (xLabel) {
    const xTitle = svgEl("text", {
      x: ((padL + w - padR) / 2).toFixed(1),
      y: (botY + 34).toFixed(1),
      "text-anchor": "middle",
      "font-size": "11",
      "font-weight": "600",
      fill: "var(--sc-muted)",
    });
    xTitle.textContent = xLabel;
    svg.appendChild(xTitle);
  }
}

export function renderBandXAxis({
  svg,
  labels = [],
  xCenterAt,
  botY,
  slotW = 60,
  wrapLabels = false,
  fontSize = 11.2,
  maxLines = 3,
} = {}) {
  const n = labels.length;
  const maxChars = Math.max(6, Math.floor((slotW - 6) / 6.3));
  let peakLines = 1;

  for (let i = 0; i < n; i++) {
    const raw = String(labels[i] ?? "");
    const textLines = (wrapLabels || raw.length > maxChars)
      ? wrapAxisLabel(raw, maxChars).split("\n").slice(0, maxLines)
      : [raw];
    if (textLines.length > peakLines) peakLines = textLines.length;
    const cx = xCenterAt(i);
    const tEl = svgEl("text", {
      x: cx.toFixed(1),
      y: (botY + 15).toFixed(1),
      "text-anchor": "middle",
      "font-size": String(fontSize),
      fill: "var(--sc-muted)",
    });
    textLines.forEach((ln, idx) => {
      const sp = svgEl("tspan", {
        x: cx.toFixed(1),
        dy: idx === 0 ? "0" : "1.18em",
      });
      sp.textContent = ln;
      tEl.appendChild(sp);
    });
    svg.appendChild(tEl);
  }
  return peakLines;
}

export function estimateWrappedXMargin(labels, plotW, { wrapLabels = false, minBottom = 28, lineH = 13.5, maxLines = 3 } = {}) {
  const n = Math.max(1, labels.length);
  const slotW = plotW / n;
  const maxChars = Math.max(6, Math.floor((slotW - 6) / 6.3));
  let peakLines = 1;
  for (const raw of labels) {
    const s = String(raw ?? "");
    if (wrapLabels || s.length > maxChars) {
      const cnt = Math.min(maxLines, wrapAxisLabel(s, maxChars).split("\n").length);
      if (cnt > peakLines) peakLines = cnt;
    }
  }
  return Math.max(minBottom, Math.round(peakLines * lineH + 14));
}

export function renderLegend(items = [], { kind = "swatch", centered = false, className = "" } = {}) {
  if (!items || items.length === 0) return null;
  const cls = ["chart-legend", centered ? "chart-legend--centered" : "", className].filter(Boolean).join(" ");
  const leg = el("div", cls, { role: "list", "aria-label": "Leyenda" });
  for (const item of items) {
    const wrap = el("span", "legend-item", { role: "listitem" });
    if (kind === "line") {
      const sw = el("span", item.swatchClass ? `line-swatch ${item.swatchClass}` : (item.dashed ? "line-swatch is-dashed" : "line-swatch"), { "aria-hidden": "true" });
      if (!item.swatchClass && item.color) sw.style.color = item.color;
      wrap.appendChild(sw);
    } else {
      const sw = el("span", item.swatchClass ? `swatch ${item.swatchClass}` : "swatch", { "aria-hidden": "true" });
      if (!item.swatchClass && item.color) sw.style.background = item.color;
      wrap.appendChild(sw);
    }
    const st = document.createElement("strong");
    st.textContent = String(item.label ?? "");
    wrap.appendChild(st);
    leg.appendChild(wrap);
  }
  return leg;
}

/* ── Unified Tooltip ─────────────────────────────────────────────────────────────────────── */

export function buildTooltipRow(dotColor, labelTxt, valTxt, subTxt = "", isSubRow = false, opts = {}) {
  const { section = false, deltaClass: deltaCls = "" } = opts || {};
  const isPrimary = Boolean(dotColor) && !isSubRow;
  const cls = [
    "tt-row",
    isPrimary ? "tt-primary" : "",
    isSubRow ? "tt-sub" : "",
    section ? "tt-section" : "",
  ].filter(Boolean).join(" ");
  const row = el("div", cls);
  const lbl = el("span", "tt-label");
  if (dotColor) {
    const dot = el("span", "tt-dot");
    dot.style.background = dotColor;
    lbl.appendChild(dot);
  }
  const cleanLabel = String(labelTxt ?? "").replace(/:\s*$/, "");
  lbl.appendChild(document.createTextNode(cleanLabel));
  const val = el("span", "tt-val");
  if (deltaCls) {
    const dSpan = el("span", `tt-delta ${deltaCls}`);
    dSpan.textContent = String(valTxt ?? "");
    val.appendChild(dSpan);
  } else {
    val.appendChild(document.createTextNode(String(valTxt ?? "")));
  }
  if (subTxt) {
    val.appendChild(document.createTextNode(" "));
    const sp = el("span", "tt-subval");
    sp.textContent = String(subTxt);
    val.appendChild(sp);
  }
  row.append(lbl, val);
  return row;
}

export function positionChartTooltip(stage, svg, tooltip, anchorSvgX, svgWidth, anchorSvgY = null) {
  tooltip.style.insetInlineStart = "0px";
  tooltip.style.insetBlockStart = "0px";
  const stageRect = stage.getBoundingClientRect();
  const ttRect = tooltip.getBoundingClientRect();
  if (stageRect.width <= 0) return;
  const pad = 6;
  const ctm = svg && typeof svg.getScreenCTM === "function" ? svg.getScreenCTM() : null;
  const relX = (ctm && ctm.a)
    ? (ctm.e + anchorSvgX * ctm.a - stageRect.left)
    : (anchorSvgX / (svgWidth || 1)) * stageRect.width;
  let leftPx = relX + 14;
  if (leftPx + ttRect.width > stageRect.width - pad) {
    leftPx = relX - ttRect.width - 14;
  }
  const maxLeft = Math.max(pad, stageRect.width - ttRect.width - pad);
  leftPx = Math.max(pad, Math.min(maxLeft, leftPx));
  tooltip.style.insetInlineStart = `${Math.round(leftPx)}px`;
  if (anchorSvgY !== null && ctm && ctm.d) {
    const relY = ctm.f + anchorSvgY * ctm.d - stageRect.top;
    const maxTop = Math.max(pad, stageRect.height - ttRect.height - pad);
    const topPx = Math.max(pad, Math.min(maxTop, relY - ttRect.height / 2));
    tooltip.style.insetBlockStart = `${Math.round(topPx)}px`;
  }
}

export function positionAnchoredTooltip(stage, tooltip, anchorEl, { placement = "auto", preferBelow = false, gap = 8, pad = 6 } = {}) {
  tooltip.style.insetInlineStart = "0px";
  tooltip.style.insetBlockStart = "0px";
  const stageRect = stage.getBoundingClientRect();
  const anchorRect = anchorEl.getBoundingClientRect();
  const ttRect = tooltip.getBoundingClientRect();
  if (stageRect.width <= 0) return;

  const maxLeft = Math.max(pad, stageRect.width - ttRect.width - pad);
  const maxTop = Math.max(pad, stageRect.height - ttRect.height - pad);
  const clampLeft = (v) => Math.max(pad, Math.min(maxLeft, v));
  const clampTop = (v) => Math.max(pad, Math.min(maxTop, v));

  const placeRight = anchorRect.right + gap + ttRect.width <= stageRect.right - pad;
  const placeLeft = anchorRect.left - gap - ttRect.width >= stageRect.left + pad;

  const useHorizontal =
    placement === "right" ||
    placement === "left" ||
    placement === "horizontal" ||
    (placement === "auto" && (placeRight || placeLeft));

  if (useHorizontal) {
    let leftPx;
    if (placement === "left" && placeLeft) {
      leftPx = anchorRect.left - stageRect.left - ttRect.width - gap;
    } else if (placement === "right" && placeRight) {
      leftPx = anchorRect.right - stageRect.left + gap;
    } else if (placeRight) {
      leftPx = anchorRect.right - stageRect.left + gap;
    } else if (placeLeft) {
      leftPx = anchorRect.left - stageRect.left - ttRect.width - gap;
    } else {
      leftPx = anchorRect.left + anchorRect.width / 2 - stageRect.left - ttRect.width / 2;
    }
    const idealTop = anchorRect.top + anchorRect.height / 2 - stageRect.top - ttRect.height / 2;
    tooltip.style.insetInlineStart = `${Math.round(clampLeft(leftPx))}px`;
    tooltip.style.insetBlockStart = `${Math.round(clampTop(idealTop))}px`;
    return;
  }

  const centerLeft = anchorRect.left + anchorRect.width / 2 - stageRect.left - ttRect.width / 2;
  const canBelow = anchorRect.bottom + gap + ttRect.height <= stageRect.bottom - pad;
  const canAbove = anchorRect.top - gap - ttRect.height >= stageRect.top + pad;
  let topPx;
  if (preferBelow && canBelow) {
    topPx = anchorRect.bottom - stageRect.top + gap;
  } else if (canAbove) {
    topPx = anchorRect.top - stageRect.top - ttRect.height - gap;
  } else if (canBelow) {
    topPx = anchorRect.bottom - stageRect.top + gap;
  } else {
    topPx = anchorRect.bottom - stageRect.top + gap;
  }
  tooltip.style.insetInlineStart = `${Math.round(clampLeft(centerLeft))}px`;
  tooltip.style.insetBlockStart = `${Math.round(clampTop(topPx))}px`;
}

export function createChartTooltip(stageEl, { accentColor = null, toneClass = "", wrap = false } = {}) {
  const cls = ["chart-tooltip", toneClass, wrap ? "is-wrap" : ""].filter(Boolean).join(" ");
  const tip = el("div", cls, { role: "status", "aria-live": "off" });
  tip.hidden = true;
  if (accentColor) tip.style.borderInlineStartColor = accentColor;
  stageEl.appendChild(tip);

  return {
    element: tip,
    hide() {
      tip.hidden = true;
      tip.classList.remove("pinned");
    },
    show({
      head = "",
      tag = "",
      badge = "",
      rows = [],
      hint = "",
      anchorEl = null,
      placement = "auto",
      preferBelow = false,
      svg = null,
      svgWidth = 640,
      xSvg = 0,
      ySvg = null,
      clientX = null,
      clientY = null,
      accent = null,
      pinned = false,
    } = {}) {
      tip.replaceChildren();
      if (accent) tip.style.borderInlineStartColor = accent;
      if (head) {
        const hd = el("div", "tt-head");
        const hdTxt = document.createElement("span");
        hdTxt.textContent = String(head);
        hd.appendChild(hdTxt);
        if (tag) {
          const t = el("span", "tt-head-tag");
          t.textContent = String(tag);
          hd.appendChild(t);
        }
        if (badge) {
          const b = el("span", "tt-pin-badge");
          b.textContent = String(badge);
          hd.appendChild(b);
        }
        tip.appendChild(hd);
      }
      for (const r of rows) {
        if (!r) continue;
        tip.appendChild(
          r instanceof Node
            ? r
            : buildTooltipRow(r.color ?? null, r.label ?? "", r.value ?? "", r.sub ?? "", Boolean(r.isSub), {
                section: Boolean(r.section),
                deltaClass: r.deltaClass || "",
              })
        );
      }
      if (hint) {
        const h = el("div", "tt-hint");
        h.textContent = String(hint);
        tip.appendChild(h);
      }
      tip.hidden = false;
      tip.classList.toggle("pinned", Boolean(pinned));

      if (anchorEl instanceof Element) {
        positionAnchoredTooltip(stageEl, tip, anchorEl, { placement, preferBelow });
      } else if (clientX !== null && clientY !== null) {
        tip.style.insetInlineStart = "0px";
        tip.style.insetBlockStart = "0px";
        const box = stageEl.getBoundingClientRect();
        const ttBox = tip.getBoundingClientRect();
        const pad = 6;
        let leftPx = clientX - box.left + 14;
        if (leftPx + ttBox.width > box.width - pad) leftPx = clientX - box.left - ttBox.width - 14;
        let topPx = clientY - box.top + 12;
        if (topPx + ttBox.height > box.height - pad) topPx = clientY - box.top - ttBox.height - 10;
        const maxLeft = Math.max(pad, box.width - ttBox.width - pad);
        const maxTop = Math.max(pad, box.height - ttBox.height - pad);
        tip.style.insetInlineStart = `${Math.round(Math.max(pad, Math.min(maxLeft, leftPx)))}px`;
        tip.style.insetBlockStart = `${Math.round(Math.max(pad, Math.min(maxTop, topPx)))}px`;
      } else {
        positionChartTooltip(stageEl, svg, tip, xSvg, svgWidth, ySvg);
      }
    },
  };
}

export function resolveToneColor(node, tone) {
  const t = String(tone || "blue");
  let varName = "--tone-blue-deep";
  if (t.startsWith("green")) varName = "--tone-green-deep";
  else if (t.startsWith("teal")) varName = "--tone-teal-deep";
  else if (t === "gray") varName = "--sc-muted";
  const val = node ? getComputedStyle(node).getPropertyValue(varName).trim() : "";
  return val || PRIMARY_COLOR;
}

export function bindTooltipEvents(node, onShow, onHide) {
  node.addEventListener("pointerenter", onShow);
  node.addEventListener("pointerleave", onHide);
  node.addEventListener("focus", onShow);
  node.addEventListener("blur", onHide);
  node.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape") onHide();
  });
}

/* ── Pointer & Drag Interaction ──────────────────────────────────────────────────────────── */

export function pointerToSeriesIndex(svg, scales, ev, { tolerance = 0.02, clampOutside = false } = {}) {
  if (!svg || !scales || !scales.n) return null;
  const rect = svg.getBoundingClientRect();
  if (!rect.width) return null;
  const clientX = ev.touches && ev.touches.length ? ev.touches[0].clientX : ev.clientX;
  const ctm = typeof svg.getScreenCTM === "function" ? svg.getScreenCTM() : null;
  const svgX = (ctm && ctm.a)
    ? (clientX - ctm.e) / ctm.a
    : ((clientX - rect.left) / rect.width) * scales.w;
  if (scales.n === 1) return 0;
  const ratio = (svgX - scales.padL) / scales.plotW;
  if (!clampOutside && (ratio < -tolerance || ratio > 1 + tolerance)) return null;
  const clamped = Math.max(0, Math.min(1, ratio));
  return Math.round(clamped * (scales.n - 1));
}

export function bindChartPointerHandlers(target, { getRange, getIndex, onRange, onHover, onLeave }) {
  let dragHandle = null;

  target.addEventListener("pointerdown", (ev) => {
    if (ev.button !== 0) return;
    const hEl = ev.target?.closest ? ev.target.closest("[data-handle]") : null;
    if (!hEl || !getRange()) return;
    dragHandle = hEl.getAttribute("data-handle");
    try { target.setPointerCapture?.(ev.pointerId); } catch {}
    ev.preventDefault();
  });

  target.addEventListener("pointermove", (ev) => {
    const range = getRange();
    const isDragging = Boolean(dragHandle && range);
    if (isDragging) {
      const idx = getIndex(ev, true);
      if (idx === null) return;
      const other = dragHandle === "a" ? range[1] : range[0];
      if (idx !== other) {
        const a = Math.min(idx, other);
        const b = Math.max(idx, other);
        if (dragHandle === "a" && idx > other) dragHandle = "b";
        else if (dragHandle === "b" && idx < other) dragHandle = "a";
        onRange(a, b);
      }
      return;
    }
    if (range) return;
    const idx = getIndex(ev, false);
    if (idx === null) {
      onLeave();
      return;
    }
    onHover(idx);
  });

  const endDrag = () => { dragHandle = null; };
  target.addEventListener("pointerup", endDrag);
  target.addEventListener("pointercancel", endDrag);
  target.addEventListener("pointerleave", () => {
    if (!dragHandle && !getRange()) onLeave();
  });
}

/* ── Shared Compare-Dates Popover Control ────────────────────────────────────────────────── */

const PICKER_MONTH_SLOTS = [
  ["01", "Ene"], ["02", "Feb"], ["03", "Mar"],
  ["04", "Abr"], ["05", "May"], ["06", "Jun"],
  ["07", "Jul"], ["08", "Ago"], ["09", "Sep"],
  ["10", "Oct"], ["11", "Nov"], ["12", "Dic"],
];
const PICKER_QUARTER_SLOTS = [
  ["T1", "1.er trim.", "Ene–Mar"],
  ["T2", "2.º trim.", "Abr–Jun"],
  ["T3", "3.er trim.", "Jul–Sep"],
  ["T4", "4.º trim.", "Oct–Dic"],
];
const PICKER_SEMESTER_SLOTS = [
  ["S1", "1.er sem.", "Ene–Jun"],
  ["S2", "2.º sem.", "Jul–Dic"],
];

let comparePickerSeq = 0;

function parseCompareEntries(labels, codes) {
  const entries = labels.map((rawLbl, index) => {
    const label = String(rawLbl ?? "");
    const code = String(codes?.[index] ?? label).trim();
    const mMonth = code.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
    if (mMonth) return { index, code, label, year: mMonth[1], kind: "month", slot: mMonth[2] };
    const mQ = code.match(/^(\d{4})-(T[1-4])$/i);
    if (mQ) return { index, code, label, year: mQ[1], kind: "quarter", slot: mQ[2].toUpperCase() };
    const mS = code.match(/^(\d{4})-(S[1-2])$/i);
    if (mS) return { index, code, label, year: mS[1], kind: "semester", slot: mS[2].toUpperCase() };
    const mOther = code.match(/^(\d{4})-(.+)$/);
    if (mOther) return { index, code, label, year: mOther[1], kind: "other", slot: mOther[2] };
    const mYr = code.match(/^(\d{4})$/) || label.match(/^(\d{4})$/);
    if (mYr) return { index, code, label, year: mYr[1], kind: "year", slot: "" };
    return { index, code, label, year: "", kind: "flat", slot: "" };
  });

  const isMultiLevel = entries.some((e) => e.year && e.kind !== "year" && e.kind !== "flat");
  const byYear = new Map();
  if (isMultiLevel) {
    for (const e of entries) {
      const yr = e.year || "Otros";
      if (!byYear.has(yr)) byYear.set(yr, []);
      byYear.get(yr).push(e);
    }
  }
  const yearsDesc = [...byYear.keys()].sort((x, y) => y.localeCompare(x, "es"));
  return { entries, isMultiLevel, byYear, yearsDesc };
}

export function renderCompareDateControl(host, {
  labels = [],
  codes = null,
  startIdx = null,
  endIdx = null,
  fromAriaLabel = "Periodo inicial",
  toAriaLabel = "Periodo final",
  onActivate,
  onChangeRange,
  onClear,
} = {}) {
  if (!host) return;
  const n = labels.length;
  host.replaceChildren();
  if (n < 2) return;

  const hasRange = startIdx !== null && endIdx !== null && startIdx !== endIdx;
  if (!hasRange) {
    const btn = el("button", "compare-ctrl-btn", { type: "button" });
    btn.textContent = "⇄ Comparar fechas";
    btn.addEventListener("click", () => onActivate?.());
    host.appendChild(btn);
    return;
  }

  const a = Math.max(0, Math.min(n - 1, Math.min(startIdx, endIdx)));
  const b = Math.max(0, Math.min(n - 1, Math.max(startIdx, endIdx)));
  const parsed = parseCompareEntries(labels, codes);
  const supportsPopover = typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");

  const pill = el("div", "compare-ctrl-pill");

  const buildPicker = (curVal, otherVal, ariaLbl, slotRole, onPick) => {
    comparePickerSeq += 1;
    const popId = `compare-picker-${slotRole}-${comparePickerSeq}`;
    const curEntry = parsed.entries[curVal];
    const otherEntry = parsed.entries[otherVal];

    const trigger = el("button", "compare-ctrl-trigger", {
      type: "button",
      "aria-label": `${ariaLbl}: ${curEntry?.label || ""}`,
      "data-compare-slot": slotRole,
      popovertarget: popId,
    });
    trigger.textContent = curEntry?.label || "";

    const pop = el("div", parsed.isMultiLevel ? "compare-picker-popover" : "compare-picker-popover is-single", {
      id: popId,
      popover: "auto",
      role: "group",
      "aria-label": ariaLbl,
    });

    const head = el("div", "compare-picker-head");
    const titleEl = el("span", "compare-picker-title");
    titleEl.textContent = ariaLbl;
    const curBadge = el("span", "compare-picker-current");
    curBadge.textContent = curEntry?.label || "";
    head.append(titleEl, curBadge);
    pop.appendChild(head);

    const closePop = () => {
      if (supportsPopover) {
        try { if (pop.matches(":popover-open")) pop.hidePopover(); } catch {}
      } else {
        pop.classList.remove(":popover-open");
        trigger.classList.remove("is-open");
      }
    };

    const pickIndex = (idx) => {
      if (idx === otherVal) return;
      closePop();
      onPick(idx);
    };

    const makeSlotButton = ({ match = null, label = "", subLabel = "" }) => {
      const btn = el("button", "compare-picker-slot-btn", { type: "button" });
      if (subLabel) {
        const mainSpan = document.createElement("span");
        mainSpan.textContent = label;
        const subSpan = el("span", "compare-picker-slot-sub");
        subSpan.textContent = subLabel;
        btn.append(mainSpan, subSpan);
      } else {
        btn.textContent = label;
      }
      if (!match) {
        btn.disabled = true;
        btn.classList.add("is-empty");
      } else if (match.index === otherVal) {
        btn.disabled = true;
        btn.classList.add("is-other");
        btn.title = "Ya seleccionada como otra fecha";
      } else {
        if (match.index === curVal) {
          btn.classList.add("is-selected");
          btn.setAttribute("aria-current", "true");
        }
        btn.setAttribute("data-idx", String(match.index));
        btn.addEventListener("click", () => pickIndex(match.index));
      }
      return btn;
    };

    const bodySlot = el("div");
    pop.appendChild(bodySlot);

    const mountBody = () => {
      if (parsed.isMultiLevel) {
        let activeYear = curEntry?.year || parsed.yearsDesc[0] || "";
        const split = el("div", "compare-picker-split");
        const yearsCol = el("div", "compare-picker-years", { role: "group", "aria-label": "Año" });
        const slotsPane = el("div", "compare-picker-slots-pane");
        split.append(yearsCol, slotsPane);
        bodySlot.replaceChildren(split);

        const renderSlots = () => {
          const yearEntries = parsed.byYear.get(activeYear) || [];
          const bySlot = new Map(yearEntries.map((e) => [e.slot, e]));
          const firstKind = yearEntries[0]?.kind || "month";

          slotsPane.replaceChildren();
          const paneLbl = el("div", "compare-picker-slots-label");
          const kindLabel = { month: "Mes", quarter: "Trimestre", semester: "Semestre" }[firstKind] || "Periodo";
          paneLbl.textContent = `${activeYear} · ${kindLabel}`;
          slotsPane.appendChild(paneLbl);

          const grid = el("div", "compare-picker-grid");
          if (firstKind === "month") {
            grid.style.setProperty("--picker-cols", "3");
            for (const [mm, shortLbl] of PICKER_MONTH_SLOTS) {
              grid.appendChild(makeSlotButton({ match: bySlot.get(mm), label: shortLbl }));
            }
          } else if (firstKind === "quarter" || firstKind === "semester") {
            grid.style.setProperty("--picker-cols", "2");
            const template = firstKind === "quarter" ? PICKER_QUARTER_SLOTS : PICKER_SEMESTER_SLOTS;
            for (const [slotKey, shortLbl, subLbl] of template) {
              grid.appendChild(makeSlotButton({ match: bySlot.get(slotKey), label: shortLbl, subLabel: subLbl }));
            }
          } else {
            grid.style.setProperty("--picker-cols", "2");
            for (const match of yearEntries) {
              grid.appendChild(makeSlotButton({ match, label: match.slot || match.label }));
            }
          }
          slotsPane.appendChild(grid);
        };

        const yearBtns = [];
        for (const yr of parsed.yearsDesc) {
          const yBtn = el("button", "compare-picker-year-btn", {
            type: "button",
            "aria-pressed": yr === activeYear ? "true" : "false",
            "data-year": yr,
          });
          const yTxt = document.createElement("span");
          yTxt.textContent = yr;
          yBtn.appendChild(yTxt);
          if (yr === curEntry?.year) {
            yBtn.appendChild(el("span", "compare-picker-year-dot", { "aria-hidden": "true" }));
          } else if (yr === otherEntry?.year) {
            yBtn.appendChild(el("span", "compare-picker-year-dot is-other", { "aria-hidden": "true" }));
          }
          yBtn.addEventListener("click", () => {
            if (activeYear === yr) return;
            activeYear = yr;
            for (const bNode of yearBtns) {
              bNode.setAttribute("aria-pressed", bNode.getAttribute("data-year") === activeYear ? "true" : "false");
            }
            renderSlots();
          });
          yearBtns.push(yBtn);
          yearsCol.appendChild(yBtn);
        }

        renderSlots();
      } else {
        const body = el("div", "compare-picker-single-body");
        const grid = el("div", "compare-picker-grid");
        grid.style.setProperty("--picker-cols", parsed.entries.length <= 6 ? "2" : "3");
        for (const entry of [...parsed.entries].reverse()) {
          grid.appendChild(makeSlotButton({ match: entry, label: entry.label }));
        }
        body.appendChild(grid);
        bodySlot.replaceChildren(body);
      }
    };

    const onOpen = () => {
      mountBody();
      trigger.classList.add("is-open");
    };

    const scrollActiveYear = () => {
      pop.querySelector('.compare-picker-year-btn[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
    };

    if (supportsPopover) {
      pop.addEventListener("beforetoggle", (ev) => { if (ev.newState === "open") onOpen(); });
      pop.addEventListener("toggle", (ev) => {
        if (ev.newState === "open") requestAnimationFrame(scrollActiveYear);
        else trigger.classList.remove("is-open");
      });
    } else {
      trigger.addEventListener("click", () => {
        const opening = !pop.classList.contains(":popover-open");
        pill.querySelectorAll(".compare-picker-popover").forEach((otherPop) => {
          if (otherPop !== pop) otherPop.classList.remove(":popover-open");
        });
        pill.querySelectorAll(".compare-ctrl-trigger").forEach((otherTr) => {
          if (otherTr !== trigger) otherTr.classList.remove("is-open");
        });
        if (opening) onOpen();
        pop.classList.toggle(":popover-open", opening);
        if (opening) requestAnimationFrame(scrollActiveYear);
        else trigger.classList.remove("is-open");
      });
    }

    return [trigger, pop];
  };

  const [trigA, popA] = buildPicker(a, b, fromAriaLabel, "from", (v) => {
    onChangeRange?.(Math.min(v, b), Math.max(v, b));
  });
  const arrow = el("span", "compare-ctrl-arrow", { "aria-hidden": "true" });
  arrow.textContent = "→";
  const [trigB, popB] = buildPicker(b, a, toAriaLabel, "to", (v) => {
    onChangeRange?.(Math.min(a, v), Math.max(a, v));
  });
  const closeBtn = el("button", "compare-ctrl-close", {
    type: "button",
    "aria-label": "Salir de comparativa de fechas",
    title: "Salir de comparativa",
  });
  closeBtn.innerHTML = `<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 3l6 6M9 3L3 9"/></svg>`;
  closeBtn.addEventListener("click", () => onClear?.());

  pill.append(trigA, popA, arrow, trigB, popB, closeBtn);
  host.appendChild(pill);
}

/**
 * Shared SVG range-handles renderer for compare-dates mode.
 */
export function renderCompareHandles(container, xA, xB, botY, labelA, labelB) {
  container.replaceChildren();
  for (const [key, hx, lbl] of [["a", xA, labelA], ["b", xB, labelB]]) {
    const g = svgEl("g", { class: "evo-handle-grip", "data-handle": key, "aria-label": `Arrastrar límite ${lbl}` });
    g.appendChild(svgEl("rect", {
      x: (hx - 9).toFixed(1),
      y: (botY - 8).toFixed(1),
      width: "18",
      height: "16",
      rx: "4.5",
      fill: "var(--sc-blue)",
      stroke: "var(--canvas)",
      "stroke-width": "1.5",
    }));
    g.appendChild(svgEl("line", { x1: (hx - 2.3).toFixed(1), y1: (botY - 3.5).toFixed(1), x2: (hx - 2.3).toFixed(1), y2: (botY + 3.5).toFixed(1), stroke: "var(--canvas)", "stroke-width": "1.3" }));
    g.appendChild(svgEl("line", { x1: (hx + 2.3).toFixed(1), y1: (botY - 3.5).toFixed(1), x2: (hx + 2.3).toFixed(1), y2: (botY + 3.5).toFixed(1), stroke: "var(--canvas)", "stroke-width": "1.3" }));
    container.appendChild(g);
  }
}

export function buildObsView({ reading = [], readingLabel = "Claves analíticas", layout = "evenly", includeLiveRegion = false } = {}) {
  const host = el("div", "obs-view", { "data-deck-reflow": "1" });
  host.__deckMeta = { reading, readingLabel, layout };
  let anunciador = null;
  if (includeLiveRegion) {
    anunciador = el("div", "visually-hidden", { "aria-live": "polite", "aria-atomic": "true" });
    host.appendChild(anunciador);
  }
  return { host, anunciador };
}
