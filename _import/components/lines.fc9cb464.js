/**
 * Unified single and multi-series native SVG card line chart (`lineChart`).
 */

import { emptyStateCard } from "./cards.852daa28.js";
import { createBlockCard, el, svgEl } from "./dom.a018970d.js";
import { compactNumber, formatValue, niceAxisTicks } from "./stats.7f12c366.js";
import {
  createChartTooltip,
  createPlotScales,
  pointerToSeriesIndex,
  renderHorizontalGrid,
  renderLegend,
} from "./svg-core.9e4eb3a2.js";
import {
  PRIMARY_COLOR,
  categoricalPalette,
  readableInkColor,
  resolveNote,
  resolveTone,
} from "./theme.aa3fd86f.js";
import {
  renderLineSegments,
  renderPointDots,
  renderXAxisTick,
  resolveLineLabelOffsets,
} from "./lines-shared.3567b6c7.js";

export function lineChart({
  data = null,
  title = null,
  subtitle = null,
  note = null,
  totalLabel = null,
  xKey = "edition",
  yKey = "value",
  seriesKey = "audience",
  seriesDomain = null,
  yLo = null,
  yHi = null,
  referenceY = null,
  yLabel = null,
  yDomain = null,
  zero = false,
  valueFormat = "dec2",
  valueSuffix = "",
  showLabels = false,
  paletteOffset = 0,
  seriesColors = null,
  height: customHeight = null,
  emptyMessage = null,
} = {}) {
  const rows = (data || []).filter(
    (r) => r && r[xKey] !== undefined && r[yKey] !== null && r[yKey] !== undefined && Number.isFinite(Number(r[yKey]))
  );
  if (!rows.length) {
    return emptyStateCard({
      title: title || "Sin datos",
      subtitle: subtitle || "",
      message: emptyMessage || "No se encontraron registros para los filtros seleccionados.",
    });
  }

  const xDomain = Array.from(new Set(rows.map((r) => String(r[xKey]))));
  const seriesOrder = seriesDomain || Array.from(new Set(rows.map((r) => String(r[seriesKey] ?? "Serie"))));
  const palette = categoricalPalette(Math.max(1, seriesOrder.length), { offset: paletteOffset });
  const colorMap = new Map(
    seriesOrder.map((s, i) => {
      const custom = Array.isArray(seriesColors)
        ? seriesColors[i]
        : (seriesColors && typeof seriesColors === "object" ? seriesColors[String(s)] : null);
      const resolved = custom ? resolveTone(custom, "blue").stroke : palette[i];
      return [String(s), resolved];
    })
  );
  const footerNote = resolveNote({ note, rows, totalLabel });

  const { card, footer } = createBlockCard({ title, subtitle, note: footerNote });
  const chartBox = el("div", "card-chart");
  card.appendChild(chartBox);
  if (footer) card.appendChild(footer);

  if (seriesOrder.length > 1) {
    const leg = renderLegend(
      seriesOrder.map((s) => ({ label: s, color: colorMap.get(String(s)) })),
      { kind: "line", className: "card-chart-legend" }
    );
    if (leg) chartBox.appendChild(leg);
  }

  const vals = rows.map((r) => Number(r[yKey]));
  if (yLo) for (const r of rows) if (r[yLo] != null && Number.isFinite(Number(r[yLo]))) vals.push(Number(r[yLo]));
  if (yHi) for (const r of rows) if (r[yHi] != null && Number.isFinite(Number(r[yHi]))) vals.push(Number(r[yHi]));
  if (referenceY !== null && referenceY !== undefined) vals.push(Number(referenceY));

  const rawMin = yDomain ? Number(yDomain[0]) : (zero ? Math.min(0, ...vals) : Math.min(...vals));
  const rawMax = yDomain ? Number(yDomain[1]) : Math.max(...vals);
  const nice = yDomain
    ? niceAxisTicks(rawMin, rawMax, 5)
    : niceAxisTicks(rawMin, rawMax + Math.max(0.01, (rawMax - rawMin) * 0.08), 5);
  const yMin = yDomain ? Number(yDomain[0]) : nice.min;
  const yMax = yDomain ? Number(yDomain[1]) : nice.max;
  const yTicks = yDomain ? nice.ticks.filter((t) => t >= yMin - 1e-6 && t <= yMax + 1e-6) : nice.ticks;

  const W = 640;
  const H = customHeight ? Math.max(150, customHeight) : 210;
  const padL = 54;
  const padR = showLabels ? 24 : 18;
  const topY = showLabels ? 26 : 18;
  const botY = H - 30;
  const scales = createPlotScales({ w: W, h: H, padL, padR, topY, botY, n: xDomain.length, yMin, yMax });
  const { plotW, plotH, xAt, yAt } = scales;
  const xIdxMap = new Map(xDomain.map((x, i) => [x, i]));

  const svg = svgEl("svg", {
    class: "card-chart-svg",
    viewBox: `0 0 ${W} ${H}`,
    role: "img",
    "aria-label": title || "Gráfico de líneas",
  });

  renderHorizontalGrid({
    svg,
    padL,
    padR,
    w: W,
    yTicks,
    yAt,
    formatTick: (v) => (valueFormat === "pct" ? `${Math.round(v * 10) / 10}%` : compactNumber(v)),
    yLabel,
    topY,
    botY,
  });

  // Reference baseline (e.g., index 2019 = 100)
  if (referenceY !== null && referenceY !== undefined) {
    const ry = yAt(Number(referenceY));
    if (ry >= topY - 2 && ry <= botY + 2) {
      svg.appendChild(svgEl("line", {
        x1: String(padL), y1: ry.toFixed(1), x2: String(W - padR), y2: ry.toFixed(1),
        stroke: "var(--chart-axis)", "stroke-dasharray": "4,3", "stroke-width": "1.2",
      }));
    }
  }

  // X axis labels (sparse when dense, always show last)
  const maxXTicks = Math.max(4, Math.floor(plotW / 54));
  const xStep = Math.max(1, Math.ceil(xDomain.length / maxXTicks));
  xDomain.forEach((lbl, i) => {
    const isLast = i === xDomain.length - 1;
    if (i % xStep !== 0 && !isLast) return;
    if (!isLast && xDomain.length - 1 - i < Math.ceil(xStep * 0.55) && xStep > 1) return;
    renderXAxisTick(svg, { x: xAt(i), botY, label: lbl, isHighlight: isLast, fontSize: 11, tickLen: 4, labelDy: 17 });
  });

  // Confidence bands (if provided) + lines + dots
  const rowsBySeries = new Map(seriesOrder.map((s) => [String(s), []]));
  for (const r of rows) {
    const sk = String(r[seriesKey] ?? "Serie");
    if (rowsBySeries.has(sk)) rowsBySeries.get(sk).push(r);
  }
  const showDots = xDomain.length <= 16;

  for (const ser of seriesOrder) {
    const color = colorMap.get(String(ser)) || PRIMARY_COLOR;
    const sRows = (rowsBySeries.get(String(ser)) || [])
      .map((r) => ({ r, idx: xIdxMap.get(String(r[xKey])), v: Number(r[yKey]) }))
      .filter((it) => it.idx !== undefined)
      .sort((a, b) => a.idx - b.idx);
    if (!sRows.length) continue;

    if (yLo && yHi) {
      const bandPts = sRows.filter((it) => it.r[yLo] != null && it.r[yHi] != null);
      if (bandPts.length > 1) {
        const upper = bandPts.map((it) => `${xAt(it.idx).toFixed(1)},${yAt(it.r[yHi]).toFixed(1)}`).join(" L ");
        const lower = [...bandPts].reverse().map((it) => `${xAt(it.idx).toFixed(1)},${yAt(it.r[yLo]).toFixed(1)}`).join(" L ");
        svg.appendChild(svgEl("path", { d: `M ${upper} L ${lower} Z`, fill: color, "fill-opacity": "0.14" }));
      }
    }

    const pts = sRows.map((it) => [xAt(it.idx), yAt(it.v)]);
    renderLineSegments(svg, [pts], { stroke: color, strokeWidth: 2.3 });
    if (showDots) renderPointDots(svg, pts, { r: 3.2, fill: color, stroke: "var(--canvas)", strokeWidth: 1 });
  }

  // Optional direct value annotations with collision avoidance
  if (showLabels) {
    const posMap = resolveLineLabelOffsets(rows, { xKey, yKey, yMin, yMax, plotHeight: plotH });
    for (const r of rows) {
      const idx = xIdxMap.get(String(r[xKey]));
      if (idx === undefined) continue;
      const ser = String(r[seriesKey] ?? "Serie");
      const baseColor = colorMap.get(ser) || PRIMARY_COLOR;
      const { dy, dx, textAnchor } = posMap.get(r) || { dy: -11, dx: 0, textAnchor: "middle" };
      const t = svgEl("text", {
        x: (xAt(idx) + dx).toFixed(1),
        y: (yAt(Number(r[yKey])) + dy).toFixed(1),
        "text-anchor": textAnchor,
        "font-size": "11",
        "font-weight": "700",
        fill: readableInkColor(baseColor),
        stroke: "var(--canvas)",
        "stroke-width": "3",
        "paint-order": "stroke",
      });
      t.textContent = `${formatValue(r[yKey], valueFormat)}${valueSuffix}`;
      svg.appendChild(t);
    }
  }

  // Hover crosshair + unified tooltip
  const cross = svgEl("line", { x1: "0", y1: String(topY), x2: "0", y2: String(botY), stroke: "var(--sc-black)", "stroke-dasharray": "3,3", "stroke-width": "1.1", opacity: "0", style: "pointer-events:none" });
  const activeG = svgEl("g", { style: "pointer-events:none" });
  const hit = svgEl("rect", { x: String(padL), y: String(topY), width: String(plotW), height: String(plotH), fill: "transparent" });
  svg.append(cross, activeG, hit);
  chartBox.appendChild(svg);

  const tooltip = createChartTooltip(chartBox);
  const byXMap = new Map();
  for (const r of rows) {
    const xk = String(r[xKey]);
    if (!byXMap.has(xk)) byXMap.set(xk, new Map());
    byXMap.get(xk).set(String(r[seriesKey] ?? "Serie"), Number(r[yKey]));
  }

  const showAt = (idx) => {
    if (idx === null || idx < 0 || idx >= xDomain.length) {
      cross.setAttribute("opacity", "0");
      activeG.replaceChildren();
      tooltip.hide();
      return;
    }
    const xLbl = xDomain[idx];
    const cx = xAt(idx);
    cross.setAttribute("x1", cx.toFixed(1));
    cross.setAttribute("x2", cx.toFixed(1));
    cross.setAttribute("opacity", "1");
    activeG.replaceChildren();
    const valsHere = byXMap.get(xLbl) || new Map();
    const ttRows = [];
    for (const ser of seriesOrder) {
      if (!valsHere.has(String(ser))) continue;
      const v = valsHere.get(String(ser));
      const c = colorMap.get(String(ser)) || PRIMARY_COLOR;
      activeG.appendChild(svgEl("circle", { cx: cx.toFixed(1), cy: yAt(v).toFixed(1), r: "4.6", fill: c, stroke: "var(--canvas)", "stroke-width": "1.6" }));
      ttRows.push({ color: c, label: `${ser}:`, value: `${formatValue(v, valueFormat)}${valueSuffix}` });
    }
    tooltip.show({ head: xLbl, rows: ttRows, svg, svgWidth: W, xSvg: cx });
  };

  svg.addEventListener("pointermove", (ev) => showAt(pointerToSeriesIndex(svg, scales, ev)));
  svg.addEventListener("pointerleave", () => showAt(null));

  return card;
}
