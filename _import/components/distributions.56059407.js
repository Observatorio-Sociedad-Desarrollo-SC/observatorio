/**
 * Native SVG distribution and hierarchical charts (`histogramChart`, `timelineChart`, `pieChart`, `treemapChart`).
 */

import { emptyStateCard } from "./cards.42a7d3e6.js";
import { createBlockCard, el, svgEl } from "./dom.515bfffe.js";
import { fmtInt, formatValue, niceAxisTicks } from "./stats.26cf804d.js";
import {
  createChartTooltip,
  createLinearScale,
  createTimeScale,
  renderHorizontalGrid,
  renderLegend,
  renderVerticalGrid,
} from "./svg-core.7fbae578.js";
import {
  PRIMARY_COLOR,
  SANTACRUZ_PALETTE,
  categoricalPalette,
  escapeHtml,
  isItemActive,
  resolveNote,
  wrapAxisLabel,
} from "./theme.5f229fee.js";

/* ── 2. Distribution Histogram ───────────────────────────────────────────────────────────── */

export function histogramChart({
  data = null,
  title = null,
  subtitle = null,
  totalLabel = "registros",
  xKey = "value",
  xLabel = null,
  yLabel = "Registros",
  bins = 20,
  domainMaxKey = null,
  valueFormat = "eur",
  activeItems = null,
  emptyMessage = null,
} = {}) {
  const rows = data || [];
  if (!rows.length) {
    return emptyStateCard({
      title: title || "Histograma",
      subtitle: subtitle || "",
      message: emptyMessage || "No se encontraron registros para los filtros seleccionados.",
    });
  }

  const binCount = Math.max(1, Math.round(Number(bins) || 20));
  const rawVals = rows.map((r) => Number(r[xKey])).filter(Number.isFinite);
  const domainMax = domainMaxKey
    ? Math.max(0, ...rows.map((r) => Number(r[domainMaxKey] || 0)))
    : Math.max(1, ...rawVals);
  const step = domainMax / binCount;
  const pctStep = 100 / binCount;

  const buckets = Array.from({ length: binCount }, (_, i) => ({
    x1: i * step,
    x2: i === binCount - 1 ? domainMax : (i + 1) * step,
    pct1: Math.round(i * pctStep * 10) / 10,
    pct2: Math.round((i + 1) * pctStep * 10) / 10,
    total: 0,
    active: 0,
  }));

  for (const r of rows) {
    const val = Number(r[xKey]);
    if (!Number.isFinite(val)) continue;
    const idx = Math.min(binCount - 1, Math.max(0, Math.floor((val / Math.max(1e-9, domainMax)) * binCount)));
    buckets[idx].total += 1;
    if (!activeItems || isItemActive(r, activeItems)) buckets[idx].active += 1;
  }

  const hasDimmed = Boolean(activeItems) && buckets.some((b) => b.active < b.total);
  const activeCount = buckets.reduce((s, b) => s + b.active, 0);
  const noteText = activeItems
    ? `Total: ${fmtInt(activeCount)} de ${fmtInt(rows.length)} ${totalLabel}.`
    : `Total: ${fmtInt(rows.length)} ${totalLabel}.`;

  const { card, footer } = createBlockCard({ title, subtitle, note: noteText });
  const chartBox = el("div", "card-chart");
  card.appendChild(chartBox);
  if (footer) card.appendChild(footer);

  const tooltip = createChartTooltip(chartBox);

  const W = 680;
  const H = 225;
  const padL = 48;
  const padR = 24;
  const topY = 18;
  const botY = H - (xLabel ? 42 : 26);

  const maxBucket = Math.max(1, ...buckets.map((b) => Math.max(b.total, b.active)));
  const { max: yMax, ticks: yTicks } = niceAxisTicks(0, maxBucket * 1.08, 4);
  const xScale = createLinearScale(0, domainMax, padL, W - padR);
  const yScale = createLinearScale(0, yMax, botY, topY);

  const svg = svgEl("svg", {
    class: "card-chart-svg",
    viewBox: `0 0 ${W} ${H}`,
    role: "img",
    "aria-label": title || "Histograma",
  });

  renderHorizontalGrid({ svg, padL, padR, w: W, yTicks, yAt: yScale, formatTick: fmtInt, yLabel, topY, botY });

  const xTickStep = Math.max(1, Math.ceil(binCount / 8));
  const xTicks = [];
  for (let i = 0; i <= binCount; i += xTickStep) xTicks.push(i === binCount ? domainMax : i * step);
  if (xTicks[xTicks.length - 1] !== domainMax) xTicks.push(domainMax);

  renderVerticalGrid({
    svg,
    topY,
    botY,
    xTicks,
    xAt: xScale,
    formatTick: (v) => fmtInt(Math.round(v)),
    xLabel,
    padL,
    w: W,
    padR,
  });

  for (const b of buckets) {
    const x0 = xScale(b.x1) + 1;
    const x1 = xScale(b.x2) - 1;
    const bw = Math.max(1, x1 - x0);

    if (hasDimmed && b.total > 0) {
      const ty = yScale(b.total);
      svg.appendChild(svgEl("rect", {
        x: x0.toFixed(1), y: ty.toFixed(1), width: bw.toFixed(1), height: Math.max(0, botY - ty).toFixed(1),
        rx: "2.5", fill: PRIMARY_COLOR, "fill-opacity": "0.22",
      }));
    }
    if (b.active > 0) {
      const ay = yScale(b.active);
      const rect = svgEl("rect", {
        x: x0.toFixed(1), y: ay.toFixed(1), width: bw.toFixed(1), height: Math.max(0, botY - ay).toFixed(1),
        rx: "2.5", fill: PRIMARY_COLOR,
      });
      const onEnter = (ev) => {
        tooltip.show({
          head: `${formatValue(b.x1, valueFormat)} – ${formatValue(b.x2, valueFormat)}`,
          rows: [
            { label: "Tramo del límite:", value: `${formatValue(b.pct1, "num")}–${formatValue(b.pct2, "num")}%` },
            {
              color: PRIMARY_COLOR,
              label: `${yLabel}:`,
              value: hasDimmed ? `${fmtInt(b.active)} de ${fmtInt(b.total)}` : fmtInt(b.active),
            },
          ],
          clientX: ev.clientX,
          clientY: ev.clientY,
        });
      };
      rect.addEventListener("pointerenter", onEnter);
      rect.addEventListener("pointermove", onEnter);
      rect.addEventListener("pointerleave", () => tooltip.hide());
      svg.appendChild(rect);
    }
  }

  chartBox.appendChild(svg);
  return card;
}

/* ── 3. UTC Gantt Timeline Chart ─────────────────────────────────────────────────────────── */

function buildUtcTimeTicks(minMs, maxMs, target = 6) {
  const spanDays = (maxMs - minMs) / 86_400_000;
  const ticks = [];
  const start = new Date(minMs);
  if (spanDays < 65) {
    const stepDays = spanDays > 35 ? 14 : 7;
    const cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
    while (cur.getTime() <= maxMs) {
      if (cur.getTime() >= minMs) ticks.push(cur.getTime());
      cur.setUTCDate(cur.getUTCDate() + stepDays);
    }
    return { ticks, showDays: true };
  }
  const monthStep = spanDays > 720 ? 3 : spanDays > 360 ? 2 : 1;
  const cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  while (cur.getTime() <= maxMs + 86_400_000) {
    if (cur.getTime() >= minMs) ticks.push(cur.getTime());
    cur.setUTCMonth(cur.getUTCMonth() + monthStep);
  }
  if (ticks.length > target + 2) {
    const skip = Math.ceil(ticks.length / target);
    return { ticks: ticks.filter((_, i) => i % skip === 0), showDays: false };
  }
  return { ticks, showDays: false };
}

export function timelineChart({
  data = null,
  title = null,
  subtitle = null,
  note = null,
  totalLabel = null,
  labelKey = "name",
  startKey = "start_date",
  endKey = "end_date",
  statusKey = "status",
  activeStatus = "Activa",
  inactiveStatus = "Finalizada",
  compact = false,
  activeItems = null,
  emptyMessage = null,
} = {}) {
  const rows = (data || []).filter((r) => r && Number.isFinite(Date.parse(r[startKey])) && Number.isFinite(Date.parse(r[endKey])));
  if (!rows.length) {
    return emptyStateCard({
      title: title || "Calendario",
      subtitle: subtitle || "",
      message: emptyMessage || "No se encontraron registros para los filtros seleccionados.",
    });
  }

  const footerNote = resolveNote({ note, rows, totalLabel });
  const { card, footer } = createBlockCard({ title, subtitle, note: footerNote });
  const chartBox = el("div", "card-chart");
  card.appendChild(chartBox);
  if (footer) card.appendChild(footer);

  const leg = renderLegend([
    { label: activeStatus, color: SANTACRUZ_PALETTE.kelly },
    { label: inactiveStatus, color: SANTACRUZ_PALETTE.gray },
  ], { kind: "swatch", className: "card-chart-legend" });
  if (leg) chartBox.appendChild(leg);

  const tooltip = createChartTooltip(chartBox);

  const starts = rows.map((r) => Date.parse(r[startKey]));
  const ends = rows.map((r) => Date.parse(r[endKey]));
  const minMs = Math.min(...starts);
  const maxMs = Math.max(...ends);
  const padMs = Math.max(86_400_000, (maxMs - minMs) * 0.03);

  const W = compact ? 1240 : 960;
  const maxChars = compact ? 42 : 38;
  const maxLblLen = Math.max(10, ...rows.map((r) => Math.min(maxChars, String(r[labelKey] || "").length)));
  const padL = compact
    ? Math.min(255, Math.max(145, Math.round(maxLblLen * 5.6 + 18)))
    : Math.min(260, Math.max(125, Math.round(maxLblLen * 5.8 + 18)));
  const padR = compact ? 18 : 24;
  const topY = compact ? 6 : 12;
  const rowH = compact
    ? Math.max(19, Math.min(22, 152 / Math.max(1, rows.length)))
    : Math.max(28, Math.min(38, 230 / Math.max(1, rows.length)));
  const botY = topY + rows.length * rowH;
  const H = botY + (compact ? 22 : 28);

  const xScale = createTimeScale(minMs - padMs, maxMs + padMs, padL, W - padR);
  const { ticks, showDays } = buildUtcTimeTicks(minMs - padMs, maxMs + padMs, 6);

  const svg = svgEl("svg", {
    class: "card-chart-svg",
    viewBox: `0 0 ${W} ${H}`,
    role: "img",
    "aria-label": title || "Cronograma",
  });

  renderVerticalGrid({
    svg,
    topY,
    botY,
    xTicks: ticks,
    xAt: xScale,
    formatTick: (ms) =>
      new Date(ms).toLocaleDateString(
        "es-ES",
        showDays ? { day: "numeric", month: "short", timeZone: "UTC" } : { month: "short", year: "numeric", timeZone: "UTC" }
      ),
    padL,
    w: W,
    padR,
  });

  const fmtDate = (iso) => {
    const ms = Date.parse(iso);
    return Number.isFinite(ms) ? new Date(ms).toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }) : String(iso);
  };

  rows.forEach((r, idx) => {
    const cy = topY + idx * rowH + rowH / 2;
    const bh = Math.max(10, rowH * 0.56);
    const by = cy - bh / 2;
    const label = String(r[labelKey] ?? "");
    const lines = wrapAxisLabel(label, maxChars).split("\n").slice(0, 2);

    const labelX = compact ? 2 : padL - 8;
    const tEl = svgEl("text", {
      x: String(labelX),
      y: (cy + (lines.length === 1 ? 4 : -2)).toFixed(1),
      "text-anchor": compact ? "start" : "end",
      "font-size": "11.2",
      "font-weight": "500",
      fill: "var(--ink)",
    });
    lines.forEach((ln, li) => {
      const sp = svgEl("tspan", { x: String(labelX), dy: li === 0 ? "0" : "1.16em" });
      sp.textContent = ln;
      tEl.appendChild(sp);
    });
    svg.appendChild(tEl);

    const x1 = xScale(Date.parse(r[startKey]));
    const x2 = xScale(Date.parse(r[endKey]));
    const bw = Math.max(4, x2 - x1);
    const isAct = String(r[statusKey]) === activeStatus;
    const fill = isAct ? SANTACRUZ_PALETTE.kelly : SANTACRUZ_PALETTE.gray;
    const opacity = activeItems ? (isItemActive(r, activeItems) ? "1" : "0.25") : "1";

    const rect = svgEl("rect", {
      x: x1.toFixed(1), y: by.toFixed(1), width: bw.toFixed(1), height: bh.toFixed(1),
      rx: "3", fill, "fill-opacity": opacity,
    });
    const onEnter = (ev) => {
      tooltip.show({
        head: label,
        rows: [
          { color: fill, label: "Estado:", value: String(r[statusKey] || "—") },
          { label: "Periodo:", value: `${fmtDate(r[startKey])} – ${fmtDate(r[endKey])}`, isSub: true },
        ],
        accent: fill,
        clientX: ev.clientX,
        clientY: ev.clientY,
      });
    };
    rect.addEventListener("pointerenter", onEnter);
    rect.addEventListener("pointermove", onEnter);
    rect.addEventListener("pointerleave", () => tooltip.hide());
    svg.appendChild(rect);
  });

  chartBox.appendChild(svg);
  return card;
}

/* ── 4. Native SVG Donut Chart ───────────────────────────────────────────────────────────── */

function describeDonutArc(outerR, innerR, startAngle, endAngle) {
  const span = Math.min(Math.PI * 2 - 1e-4, Math.max(0, endAngle - startAngle));
  const e = startAngle + span;
  const large = span > Math.PI ? 1 : 0;
  const p = (r, a) => `${(Math.cos(a) * r).toFixed(2)},${(Math.sin(a) * r).toFixed(2)}`;
  return `M ${p(outerR, startAngle)} A ${outerR},${outerR} 0 ${large},1 ${p(outerR, e)} L ${p(innerR, e)} A ${innerR},${innerR} 0 ${large},0 ${p(innerR, startAngle)} Z`;
}

export function pieChart({
  data = null,
  title = null,
  subtitle = null,
  note = null,
  totalLabel = null,
  compact = false,
  legend = "right",
  showCounts = true,
  emptyMessage = null,
} = {}) {
  const rows = data || [];
  const validRows = rows.filter((r) => Number(r.count ?? r.weight ?? 0) > 0);
  const total = validRows.reduce((s, r) => s + Number(r.count ?? r.weight ?? 0), 0);
  if (!validRows.length || total <= 0) {
    return emptyStateCard({
      title: title || "Sin datos",
      subtitle: subtitle || "",
      message: emptyMessage || "No se encontraron registros para los filtros seleccionados.",
    });
  }

  const size = compact ? 124 : 164;
  const radius = size / 2;
  const outerR = radius - 2;
  const innerR = radius * 0.56;
  const padAngle = validRows.length > 1 ? 0.018 : 0;
  const palette = categoricalPalette(validRows.length);

  const footerNote = resolveNote({
    note,
    rows: validRows,
    totalLabel,
    countKey: validRows[0]?.sample_count !== undefined ? "sample_count" : "count",
  });
  const { card, footer } = createBlockCard({ title, subtitle, note: footerNote });
  const layoutCls = legend === "bottom" ? "pie-layout is-bottom" : "pie-layout is-side";
  const layout = el("div", layoutCls);
  layout.style.position = "relative";

  const svg = svgEl("svg", {
    class: "pie-svg",
    role: "img",
    "aria-label": title || "Gráfico circular",
    width: String(size),
    height: String(size),
    viewBox: `0 0 ${size} ${size}`,
  });
  const g = svgEl("g", { transform: `translate(${radius},${radius})` });
  svg.appendChild(g);

  const legendList = el("ul", "pie-legend", { role: "list" });
  const tooltip = createChartTooltip(layout);

  let angle = -Math.PI / 2;
  validRows.forEach((r, i) => {
    const val = Number(r.count ?? r.weight ?? 0);
    const sliceSpan = (val / total) * Math.PI * 2;
    const a0 = angle + padAngle / 2;
    const a1 = angle + sliceSpan - padAngle / 2;
    angle += sliceSpan;

    const pctVal = r.pct !== undefined ? Number(r.pct) : (val * 100) / total;
    const color = palette[i];
    const rawCount = r.sample_count ?? r.count;
    const meta = r.secondary_text
      ? `(${r.secondary_text})`
      : showCounts && r.sample_count !== undefined
        ? `(${formatValue(r.sample_count, "int")})`
        : showCounts && r.count !== undefined
          ? `(${formatValue(r.count, "int")})`
          : "";

    if (a1 > a0) {
      const path = svgEl("path", {
        d: describeDonutArc(outerR, innerR, a0, a1),
        fill: color,
        stroke: SANTACRUZ_PALETTE.surface,
        "stroke-width": "1.5",
      });
      const onEnter = (ev) => {
        tooltip.show({
          head: String(r.label ?? ""),
          rows: [
            { color, label: "Peso:", value: formatValue(pctVal, "pct") },
            ...(r.secondary_text ? [{ label: "Detalle:", value: String(r.secondary_text), isSub: true }] : (showCounts && rawCount !== undefined ? [{ label: "Recuento:", value: fmtInt(rawCount), isSub: true }] : [])),
          ],
          accent: color,
          clientX: ev.clientX,
          clientY: ev.clientY,
        });
      };
      path.addEventListener("pointerenter", onEnter);
      path.addEventListener("pointermove", onEnter);
      path.addEventListener("pointerleave", () => tooltip.hide());
      g.appendChild(path);
    }

    const li = el("li", "pie-legend-item");
    li.innerHTML = `
      <i class="pie-swatch" style="background:${color}" aria-hidden="true"></i>
      <span>${escapeHtml(r.label ?? "")}</span>
      <span class="pie-leader" aria-hidden="true"></span>
      <span class="pie-val">${escapeHtml(formatValue(pctVal, "pct"))}${meta ? `<small>${escapeHtml(meta)}</small>` : ""}</span>
    `;
    legendList.appendChild(li);
  });

  layout.append(svg, legendList);
  card.appendChild(layout);
  if (footer) card.appendChild(footer);
  return card;
}

/* ── 5. Pure-JS Squarified Treemap ───────────────────────────────────────────────────────── */

function squarifyLayout(items, x, y, w, h) {
  const valid = items.filter((it) => it.value > 0).sort((a, b) => b.value - a.value);
  const total = valid.reduce((s, it) => s + it.value, 0);
  if (!valid.length || total <= 0 || w <= 0 || h <= 0) return [];

  const area = w * h;
  const scaled = valid.map((it) => ({ ...it, area: (it.value / total) * area }));
  const result = [];

  const worstRatio = (row, side) => {
    if (!row.length || side <= 0) return Infinity;
    const sum = row.reduce((s, r) => s + r.area, 0);
    const maxA = Math.max(...row.map((r) => r.area));
    const minA = Math.min(...row.map((r) => r.area));
    const s2 = side * side;
    return Math.max((s2 * maxA) / (sum * sum), (sum * sum) / (s2 * Math.max(1e-9, minA)));
  };

  let curX = x;
  let curY = y;
  let curW = w;
  let curH = h;
  let row = [];
  let idx = 0;

  const flushRow = () => {
    if (!row.length) return;
    const rowSum = row.reduce((s, r) => s + r.area, 0);
    if (curW >= curH) {
      const stripW = rowSum / Math.max(1e-9, curH);
      let ry = curY;
      for (const r of row) {
        const rh = r.area / Math.max(1e-9, stripW);
        result.push({ ...r, x0: curX, y0: ry, x1: curX + stripW, y1: ry + rh });
        ry += rh;
      }
      curX += stripW;
      curW = Math.max(0, curW - stripW);
    } else {
      const stripH = rowSum / Math.max(1e-9, curW);
      let rx = curX;
      for (const r of row) {
        const rw = r.area / Math.max(1e-9, stripH);
        result.push({ ...r, x0: rx, y0: curY, x1: rx + rw, y1: curY + stripH });
        rx += rw;
      }
      curY += stripH;
      curH = Math.max(0, curH - stripH);
    }
    row = [];
  };

  while (idx < scaled.length) {
    const candidate = scaled[idx];
    const side = Math.min(curW, curH);
    if (!row.length || worstRatio([...row, candidate], side) <= worstRatio(row, side)) {
      row.push(candidate);
      idx += 1;
    } else {
      flushRow();
    }
  }
  flushRow();
  return result;
}

let treemapUid = 0;

export function treemapChart({
  data = null,
  title = null,
  subtitle = null,
  note = null,
  totalLabel = null,
  hierarchyKey = "hierarchy_label",
  separator = "::",
  weightKey = "weight",
  countKey = "count",
  showCounts = true,
  state = null,
  emptyMessage = null,
} = {}) {
  const rows = data || [];
  const parsed = rows
    .map((r) => {
      const weight = Number(r[weightKey] ?? r[countKey] ?? 0);
      const count = Number(r[countKey] ?? weight);
      const rawLabel = String(r[hierarchyKey] ?? r.label ?? "");
      const idx = separator ? rawLabel.indexOf(separator) : -1;
      const group = idx >= 0 ? rawLabel.slice(0, idx).trim() : String(r.group ?? "General");
      const name = idx >= 0 ? rawLabel.slice(idx + separator.length).trim() : rawLabel.trim();
      return { group: group || "General", name: name || rawLabel, weight, count };
    })
    .filter((d) => d.weight > 0);

  if (!parsed.length) {
    return emptyStateCard({
      title: title || "Sin datos",
      subtitle: subtitle || "",
      message: emptyMessage || "No se encontraron registros para los filtros seleccionados.",
    });
  }

  const totalWeight = parsed.reduce((s, d) => s + d.weight, 0);
  const groupMap = new Map();
  for (const item of parsed) {
    if (!groupMap.has(item.group)) groupMap.set(item.group, { name: item.group, value: 0, items: [] });
    const g = groupMap.get(item.group);
    g.value += item.weight;
    g.items.push({ ...item, value: item.weight });
  }
  const groups = Array.from(groupMap.values());
  const groupPalette = categoricalPalette(groups.length);
  const colorMap = new Map(groups.map((g, i) => [g.name, groupPalette[i]]));

  let activeGroup = state?.activeGroup && groupMap.has(state.activeGroup) && groups.length > 1
    ? state.activeGroup
    : null;
  if (state && typeof state === "object") state.activeGroup = activeGroup;
  const uid = ++treemapUid;
  const footerNote = resolveNote({ note, rows, totalLabel, countKey });
  const { card, footer } = createBlockCard({ title, subtitle, note: footerNote });

  const wrap = el("div", "treemap-wrap");
  const crumbEl = groups.length > 1 ? el("div", "treemap-crumb", { role: "navigation", "aria-label": "Nivel del mapa jerárquico" }) : null;
  if (crumbEl) { crumbEl.hidden = true; wrap.appendChild(crumbEl); }
  const stageEl = el("div", "treemap-stage");
  wrap.appendChild(stageEl);
  card.appendChild(wrap);
  if (footer) card.appendChild(footer);

  const tooltip = createChartTooltip(stageEl, { wrap: true });

  const setActiveGroup = (grp) => {
    const next = grp && groups.length > 1 ? grp : null;
    if (next === activeGroup) return;
    activeGroup = next;
    if (state && typeof state === "object") state.activeGroup = activeGroup;
    tooltip.hide();
    renderCrumb();
    draw();
  };

  const renderCrumb = () => {
    if (!crumbEl) return;
    if (!activeGroup) {
      crumbEl.hidden = true;
      crumbEl.replaceChildren();
      return;
    }
    const gObj = groupMap.get(activeGroup);
    const gPct = gObj ? formatValue((gObj.value * 100) / totalWeight, "pct") : "";
    const color = colorMap.get(activeGroup) || PRIMARY_COLOR;
    crumbEl.hidden = false;
    crumbEl.innerHTML = `
      <button type="button" class="treemap-crumb-back">← Todos</button>
      <span class="treemap-crumb-sep" aria-hidden="true">/</span>
      <span class="treemap-crumb-current"><i style="background:${color}" aria-hidden="true"></i>${escapeHtml(activeGroup)}${gPct ? ` · ${escapeHtml(gPct)}` : ""}</span>`;
    crumbEl.querySelector(".treemap-crumb-back")?.addEventListener("click", () => setActiveGroup(null));
  };

  card.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeGroup) {
      e.preventDefault();
      setActiveGroup(null);
    }
  });

  const draw = () => {
    const W = 600;
    const H = 260;
    const visibleGroups = activeGroup ? groups.filter((g) => g.name === activeGroup) : groups;
    const showingMulti = visibleGroups.length > 1;

    const svg = svgEl("svg", {
      class: "treemap-svg",
      role: "img",
      "aria-label": title || "Mapa jerárquico",
      viewBox: `0 0 ${W} ${H}`,
      width: String(W),
      height: String(H),
    });
    const defs = svgEl("defs");
    svg.appendChild(defs);

    const groupNodes = showingMulti
      ? squarifyLayout(visibleGroups, 2, 2, W - 4, H - 4)
      : visibleGroups.map((g) => ({ ...g, x0: 2, y0: 2, x1: W - 2, y1: H - 2 }));

    groupNodes.forEach((grpNode, gIdx) => {
      const gx0 = grpNode.x0 + 1;
      const gy0 = grpNode.y0 + 1;
      const gw = Math.max(0, grpNode.x1 - grpNode.x0 - 2);
      const gh = Math.max(0, grpNode.y1 - grpNode.y0 - 2);
      const color = colorMap.get(grpNode.name) || PRIMARY_COLOR;
      const gPct = formatValue((grpNode.value * 100) / totalWeight, "pct");
      const gCount = grpNode.items.reduce((s, it) => s + Number(it.count || 0), 0);

      const container = showingMulti ? svgEl("g", { class: "treemap-group", role: "button", tabindex: "0", "aria-label": `Ampliar ${grpNode.name} (${gPct})` }) : svg;
      if (showingMulti) {
        container.style.setProperty("--group-color", color);
        container.addEventListener("click", () => setActiveGroup(grpNode.name));
        container.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setActiveGroup(grpNode.name); }
        });
        const bg = svgEl("rect", { class: "treemap-group-bg", x: gx0.toFixed(1), y: gy0.toFixed(1), width: gw.toFixed(1), height: gh.toFixed(1), rx: "4" });
        container.appendChild(bg);
        if (gw >= 72 && gh >= 18) {
          const gClipId = `tm-grp-${uid}-${gIdx}`;
          const gClip = svgEl("clipPath", { id: gClipId });
          gClip.appendChild(svgEl("rect", { x: (gx0 + 4).toFixed(1), y: (gy0 + 2).toFixed(1), width: Math.max(0, gw - 8).toFixed(1), height: Math.min(18, Math.max(0, gh - 4)).toFixed(1) }));
          defs.appendChild(gClip);
          const gt = svgEl("text", { x: (gx0 + 6).toFixed(1), y: (gy0 + 13.5).toFixed(1), "clip-path": `url(#${gClipId})`, class: "treemap-group-label" });
          gt.textContent = `${grpNode.name} · ${gPct}`;
          container.appendChild(gt);
        }
        const showGTip = (ev) => {
          tooltip.show({
            head: grpNode.name,
            rows: [
              { color, label: "Peso:", value: gPct },
              ...(showCounts ? [{ label: "Recuento:", value: fmtInt(gCount), isSub: true }] : []),
            ],
            hint: "Clic para ampliar",
            accent: color,
            clientX: ev.clientX,
            clientY: ev.clientY,
          });
        };
        container.addEventListener("pointerenter", showGTip);
        container.addEventListener("pointermove", showGTip);
        container.addEventListener("pointerleave", () => tooltip.hide());
        svg.appendChild(container);
      }

      const innerTop = showingMulti ? gy0 + 19 : gy0;
      const innerH = Math.max(0, gy0 + gh - innerTop - 1);
      const leaves = squarifyLayout(grpNode.items, gx0 + 1, innerTop, Math.max(0, gw - 2), innerH);

      leaves.forEach((leaf, lIdx) => {
        const lx = leaf.x0 + 1;
        const ly = leaf.y0 + 1;
        const lw = Math.max(0, leaf.x1 - leaf.x0 - 2);
        const lh = Math.max(0, leaf.y1 - leaf.y0 - 2);
        if (lw <= 0 || lh <= 0) return;

        const clipId = `tm-${uid}-${gIdx}-${lIdx}`;
        const clip = svgEl("clipPath", { id: clipId });
        clip.appendChild(svgEl("rect", { x: (lx + 3).toFixed(1), y: (ly + 2).toFixed(1), width: Math.max(0, lw - 6).toFixed(1), height: Math.max(0, lh - 4).toFixed(1) }));
        defs.appendChild(clip);

        const gLeaf = svgEl("g", { class: showingMulti ? "treemap-leaf is-expandable" : "treemap-leaf" });
        const pctStr = formatValue((leaf.weight * 100) / totalWeight, "pct");
        const rect = svgEl("rect", { x: lx.toFixed(1), y: ly.toFixed(1), width: lw.toFixed(1), height: lh.toFixed(1), rx: "3" });
        rect.style.setProperty("--leaf-color", color);
        gLeaf.appendChild(rect);

        if (lw >= 48 && lh >= 22) {
          const lbl = svgEl("text", { x: (lx + 6).toFixed(1), y: (ly + 15).toFixed(1), "clip-path": `url(#${clipId})`, class: "treemap-leaf-label" });
          lbl.textContent = leaf.name;
          gLeaf.appendChild(lbl);
          if (lw >= 56 && lh >= 38) {
            const valTxt = svgEl("text", { x: (lx + 6).toFixed(1), y: (ly + 29).toFixed(1), "clip-path": `url(#${clipId})`, class: "treemap-leaf-val" });
            valTxt.textContent = pctStr;
            gLeaf.appendChild(valTxt);
          }
        }

        const showTip = (ev) => {
          ev.stopPropagation();
          tooltip.show({
            head: leaf.name,
            rows: [
              { color, label: `${leaf.group}:`, value: pctStr },
              ...(showCounts ? [{ label: "Recuento:", value: fmtInt(leaf.count), isSub: true }] : []),
            ],
            hint: showingMulti ? `Clic para ampliar ${leaf.group}` : "",
            accent: color,
            clientX: ev.clientX,
            clientY: ev.clientY,
          });
        };
        gLeaf.addEventListener("pointerenter", showTip);
        gLeaf.addEventListener("pointermove", showTip);
        if (!showingMulti) gLeaf.addEventListener("pointerleave", () => tooltip.hide());
        container.appendChild(gLeaf);
      });
    });

    const oldSvg = stageEl.querySelector("svg.treemap-svg");
    if (oldSvg) oldSvg.remove();
    stageEl.prepend(svg);
  };

  renderCrumb();
  draw();
  return card;
}
