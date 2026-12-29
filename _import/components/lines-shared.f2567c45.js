/**
 * Internal shared SVG line-segment, point, axis-tick, and label-offset helpers.
 */

import { svgEl } from "./dom.515bfffe.js";

export function renderLineSegments(svg, segs, { stroke, strokeWidth = 2.2, dasharray } = {}) {
  for (const seg of segs) {
    if (seg.length > 1) {
      const d = seg.map((p, idx) => `${idx === 0 ? "M " : "L "}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
      const attrs = {
        d,
        fill: "none",
        stroke,
        "stroke-width": String(strokeWidth),
        "stroke-linecap": "round",
        "stroke-linejoin": "round",
      };
      if (dasharray) attrs["stroke-dasharray"] = dasharray;
      svg.appendChild(svgEl("path", attrs));
    } else if (seg.length === 1) {
      svg.appendChild(svgEl("circle", { cx: seg[0][0].toFixed(1), cy: seg[0][1].toFixed(1), r: "2.8", fill: stroke }));
    }
  }
}

export function renderPointDots(svg, pts, { r = 2.8, fill, stroke = null, strokeWidth = 1 } = {}) {
  const attrsBase = { r: String(r), fill };
  if (stroke) {
    attrsBase.stroke = stroke;
    attrsBase["stroke-width"] = String(strokeWidth);
  }
  for (const pt of pts) {
    svg.appendChild(svgEl("circle", { ...attrsBase, cx: pt[0].toFixed(1), cy: pt[1].toFixed(1) }));
  }
}

export function renderXAxisTick(svg, { x, botY, label, isHighlight = false, fontSize = 12, tickLen = 4.5, labelDy = 18.5 } = {}) {
  const vx = x.toFixed(1);
  svg.appendChild(svgEl("line", { x1: vx, y1: String(botY), x2: vx, y2: String(botY + tickLen), stroke: "var(--chart-axis)", "stroke-width": "1" }));
  const t = svgEl("text", {
    x: vx,
    y: String(botY + labelDy),
    "text-anchor": "middle",
    "font-size": String(fontSize),
    "font-weight": isHighlight ? "700" : "500",
    fill: isHighlight ? "var(--sc-black)" : "var(--sc-muted)",
  });
  t.textContent = String(label);
  svg.appendChild(t);
}

export function resolveLineLabelOffsets(rows, { xKey, yKey, yMin, yMax, plotHeight = 140 } = {}) {
  const ySpan = Math.max(1e-6, yMax - yMin);
  const byX = new Map();
  for (const row of rows) {
    const k = String(row[xKey] ?? "");
    if (!byX.has(k)) byX.set(k, []);
    byX.get(k).push(row);
  }
  const posMap = new Map();
  for (const colRows of byX.values()) {
    const sorted = [...colRows].sort((a, b) => Number(b[yKey]) - Number(a[yKey]));
    const pys = sorted.map((r) => ((yMax - Number(r[yKey])) / ySpan) * plotHeight);
    let prevPy = -Infinity;
    let prevLabelY = -Infinity;
    for (let i = 0; i < sorted.length; i++) {
      const row = sorted[i];
      const py = pys[i];
      const nextPy = i + 1 < pys.length ? pys[i + 1] : Infinity;
      const candAbove = py - 11;
      let dy = -11;
      let dx = 0;
      let textAnchor = "middle";
      let labelY = candAbove;
      if (i > 0 && (candAbove - prevPy < 14 || candAbove - prevLabelY < 17)) {
        const candBelow = Math.max(py + 15, prevLabelY + 16);
        if (nextPy - candBelow >= 9) {
          dy = Math.round(candBelow - py);
          labelY = candBelow;
        } else {
          dy = 5;
          dx = 10;
          textAnchor = "start";
          labelY = py + 5;
        }
      }
      posMap.set(row, { dy, dx, textAnchor });
      prevPy = py;
      prevLabelY = labelY;
    }
  }
  return posMap;
}
