/**
 * Native SVG demographic pyramids (`renderPyramidSvgHtml`, `attachPyramidTooltips`, `demographicPyramidBlock`, `pyramidChart`).
 */

import { emptyStateCard } from "./cards.852daa28.js";
import { appendSourceMeta, createBlockCard, el, svgEl } from "./dom.a018970d.js";
import {
  fmtInt,
  fmtPct,
  niceAxisTicks,
  niceStep,
} from "./stats.7f12c366.js";
import { createChartTooltip } from "./svg-core.9e4eb3a2.js";
import {
  SANTACRUZ_PALETTE,
  escapeHtml,
  isItemActive,
  readableInkColor,
  resolveNote,
} from "./theme.aa3fd86f.js";

const PYRAMID_MALE_COLOR = SANTACRUZ_PALETTE.blue;
const PYRAMID_FEMALE_COLOR = SANTACRUZ_PALETTE.teal;
const PYRAMID_MALE_INK = readableInkColor(PYRAMID_MALE_COLOR);
const PYRAMID_FEMALE_INK = readableInkColor(PYRAMID_FEMALE_COLOR);

/* ── 1. Demographic Pyramid (inline SVG HTML for summary/detail drawers + card `pyramidChart`) ── */

export function renderPyramidSvgHtml(pyr, {
  ageLabels = null,
  ariaLabel = "Pirámide de población",
  leftLabel = "Hombres",
  rightLabel = "Mujeres",
  unit = "count",
} = {}) {
  if (!pyr || !pyr.length) return `<p class="terr-block-sub">Pirámide no disponible para este ejercicio.</p>`;

  const normalized = pyr.map((item, idx) =>
    Array.isArray(item)
      ? { grupo: ageLabels?.[idx] || "", h: Number(item[0]) || 0, m: Number(item[1]) || 0 }
      : { grupo: item.grupo || ageLabels?.[idx] || "", h: Number(item.h) || 0, m: Number(item.m) || 0 }
  );

  const maxVal = Math.max(1, ...normalized.flatMap((p) => [p.h, p.m]));
  const step = niceStep(maxVal / 3);
  const axisMax = Math.ceil(maxVal / step) * step;
  const ticks = [];
  for (let v = step; v <= axisMax + step * 0.001; v += step) ticks.push(Number(v.toPrecision(10)));

  const W = 560;
  const rowH = normalized.length <= 8 ? 22 : 13.4;
  const padT = 22;
  const padB = 22;
  const midX = W / 2;
  const halfGap = 32;
  const halfW = midX - halfGap - 20;
  const plotH = normalized.length * rowH;
  const botY = padT + plotH;
  const H = botY + padB;

  const fmtTick = (v) => (unit === "pct" ? `${v}%` : fmtInt(v));

  const gridLines = ticks.map((v) => {
    const dx = (v / axisMax) * halfW;
    const xL = (midX - halfGap - dx).toFixed(1);
    const xR = (midX + halfGap + dx).toFixed(1);
    const lbl = fmtTick(v);
    return `
      <line x1="${xL}" y1="${padT}" x2="${xL}" y2="${botY}" stroke="var(--chart-grid-v-soft)" stroke-width="0.9" />
      <line x1="${xR}" y1="${padT}" x2="${xR}" y2="${botY}" stroke="var(--chart-grid-v-soft)" stroke-width="0.9" />
      <text x="${xL}" y="${(botY + 14.5).toFixed(1)}" text-anchor="middle" font-size="10.2" fill="var(--sc-muted)">${escapeHtml(lbl)}</text>
      <text x="${xR}" y="${(botY + 14.5).toFixed(1)}" text-anchor="middle" font-size="10.2" fill="var(--sc-muted)">${escapeHtml(lbl)}</text>
    `;
  }).join("");

  const totalH = normalized.reduce((a, b) => a + b.h, 0);
  const totalM = normalized.reduce((a, b) => a + b.m, 0);
  const totalAll = totalH + totalM;

  const rows = [...normalized].reverse().map((p, idx) => {
    const y = padT + idx * rowH;
    const wH = (Math.max(0, p.h) / axisMax) * halfW;
    const wM = (Math.max(0, p.m) / axisMax) * halfW;
    const bh = Math.max(4, rowH - 2.4);
    const ariaRow = `${p.grupo}: ${leftLabel} ${unit === "pct" ? fmtPct(p.h) : fmtInt(p.h)}, ${rightLabel} ${unit === "pct" ? fmtPct(p.m) : fmtInt(p.m)}`;
    return `
      <g class="pyr-row" tabindex="0" role="graphics-symbol" aria-label="${escapeHtml(ariaRow)}" data-pyr-group="${escapeHtml(p.grupo)}" data-pyr-h="${p.h}" data-pyr-m="${p.m}">
        <rect class="pyr-row-bg" x="0" y="${y.toFixed(1)}" width="${W}" height="${rowH.toFixed(1)}" rx="3" />
        <rect x="${(midX - halfGap - wH).toFixed(1)}" y="${(y + 1.1).toFixed(1)}" width="${wH.toFixed(1)}" height="${bh.toFixed(1)}" rx="2.5" fill="${PYRAMID_MALE_COLOR}" />
        <rect x="${(midX + halfGap).toFixed(1)}" y="${(y + 1.1).toFixed(1)}" width="${wM.toFixed(1)}" height="${bh.toFixed(1)}" rx="2.5" fill="${PYRAMID_FEMALE_COLOR}" />
        <text x="${midX}" y="${(y + rowH * 0.68).toFixed(1)}" text-anchor="middle" font-size="10.2" font-weight="500" fill="var(--sc-muted)">${escapeHtml(p.grupo)}</text>
      </g>
    `;
  }).join("");

  const headL = unit === "pct" ? `${leftLabel} (${fmtPct(totalH)})` : `${leftLabel} (${fmtInt(totalH)})`;
  const headR = unit === "pct" ? `${rightLabel} (${fmtPct(totalM)})` : `${rightLabel} (${fmtInt(totalM)})`;

  return `
    <div class="terr-svg-box terr-svg-box--pyramid">
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escapeHtml(ariaLabel)}" data-pyr-left="${escapeHtml(leftLabel)}" data-pyr-right="${escapeHtml(rightLabel)}" data-pyr-unit="${escapeHtml(unit)}" data-pyr-total="${totalAll}">
        <text x="${midX - halfGap - 4}" y="14" text-anchor="end" font-size="12" font-weight="700" fill="${PYRAMID_MALE_INK}">${escapeHtml(headL)}</text>
        <text x="${midX + halfGap + 4}" y="14" text-anchor="start" font-size="12" font-weight="700" fill="${PYRAMID_FEMALE_INK}">${escapeHtml(headR)}</text>
        ${gridLines}
        <line x1="${midX - halfGap}" y1="${padT}" x2="${midX - halfGap}" y2="${botY}" stroke="var(--chart-grid-v)" stroke-width="0.9" />
        <line x1="${midX + halfGap}" y1="${padT}" x2="${midX + halfGap}" y2="${botY}" stroke="var(--chart-grid-v)" stroke-width="0.9" />
        <line x1="${(midX - halfGap - halfW).toFixed(1)}" y1="${botY}" x2="${midX - halfGap}" y2="${botY}" stroke="var(--chart-axis)" stroke-width="1" />
        <line x1="${midX + halfGap}" y1="${botY}" x2="${(midX + halfGap + halfW).toFixed(1)}" y2="${botY}" stroke="var(--chart-axis)" stroke-width="1" />
        <text x="${midX - halfGap}" y="${(botY + 14.5).toFixed(1)}" text-anchor="middle" font-size="10.2" fill="var(--sc-muted)">0</text>
        <text x="${midX + halfGap}" y="${(botY + 14.5).toFixed(1)}" text-anchor="middle" font-size="10.2" fill="var(--sc-muted)">0</text>
        ${rows}
      </svg>
    </div>
  `;
}

export function attachPyramidTooltips(containerEl) {
  if (!containerEl || typeof containerEl.querySelectorAll !== "function") return;
  for (const box of containerEl.querySelectorAll(".terr-svg-box--pyramid")) {
    if (box.dataset.pyrTipBound === "1") continue;
    const svg = box.querySelector("svg[data-pyr-unit]");
    if (!svg) continue;
    box.dataset.pyrTipBound = "1";
    const tooltip = createChartTooltip(box);
    const leftLabel = svg.dataset.pyrLeft || "Hombres";
    const rightLabel = svg.dataset.pyrRight || "Mujeres";
    const unit = svg.dataset.pyrUnit || "count";
    const grandTotal = Number(svg.dataset.pyrTotal) || 0;
    const fmt = (v) => (unit === "pct" ? fmtPct(v, false) : fmtInt(v));

    let activeRow = null;
    const hide = () => {
      if (activeRow) {
        activeRow.classList.remove("is-hovered");
        activeRow = null;
      }
      tooltip.hide();
    };
    const showFor = (rowEl, ev = null) => {
      if (activeRow && activeRow !== rowEl) activeRow.classList.remove("is-hovered");
      activeRow = rowEl;
      rowEl.classList.add("is-hovered");
      const grupo = rowEl.dataset.pyrGroup || "";
      const h = Number(rowEl.dataset.pyrH) || 0;
      const m = Number(rowEl.dataset.pyrM) || 0;
      const tot = h + m;
      const pctH = tot > 0 ? (h * 100) / tot : 0;
      const pctM = tot > 0 ? (m * 100) / tot : 0;
      const shareTot = grandTotal > 0 ? (tot * 100) / grandTotal : 0;
      const headLabel = /^\d/.test(grupo) && !/a[ñn]os/i.test(grupo)
        ? `${grupo.replace(/-/g, "–")} años`
        : grupo;
      const rows = [
        { color: PYRAMID_MALE_COLOR, label: leftLabel, value: fmt(h), sub: unit === "pct" ? "" : `(${fmtPct(pctH, false)})` },
        { color: PYRAMID_FEMALE_COLOR, label: rightLabel, value: fmt(m), sub: unit === "pct" ? "" : `(${fmtPct(pctM, false)})` },
        { label: "Total del tramo", value: fmt(tot), section: true },
        ...(unit !== "pct" && grandTotal > 0 ? [{ label: "Peso sobre el total", value: fmtPct(shareTot, false), isSub: true }] : []),
      ];
      const posOpts = ev && typeof ev.clientX === "number"
        ? { clientX: ev.clientX, clientY: ev.clientY }
        : { anchorEl: rowEl, placement: "auto" };
      tooltip.show({ head: headLabel, rows, accent: PYRAMID_MALE_COLOR, ...posOpts });
    };

    for (const rowEl of svg.querySelectorAll(".pyr-row")) {
      rowEl.addEventListener("pointerenter", (ev) => showFor(rowEl, ev));
      rowEl.addEventListener("pointermove", (ev) => showFor(rowEl, ev));
      rowEl.addEventListener("pointerleave", hide);
      rowEl.addEventListener("focus", () => showFor(rowEl));
      rowEl.addEventListener("blur", hide);
      rowEl.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") hide();
      });
    }
    box.addEventListener("pointerleave", hide);
  }
}

/**
 * Borderless demographic pyramid block for composition inside `editorialRow` / `editorialGridView`.
 */
export function demographicPyramidBlock({
  title = "",
  source = "",
  subtitle = "",
  data = null,
  ageLabels = null,
  ariaLabel = "",
  headingTag = "h3",
} = {}) {
  const col = el("div", "terr-col terr-col--pyramid");
  const head = document.createElement("div");
  const h = el(headingTag === "h4" ? "h4" : "h3", "terr-block-title");
  h.textContent = String(title || "");
  appendSourceMeta(h, source);
  head.appendChild(h);
  if (subtitle) {
    const sub = el("p", "terr-block-sub");
    sub.textContent = String(subtitle);
    head.appendChild(sub);
  }
  col.appendChild(head);
  col.insertAdjacentHTML(
    "beforeend",
    renderPyramidSvgHtml(data, {
      ageLabels,
      ariaLabel: ariaLabel || title || "Pirámide de población",
    })
  );
  attachPyramidTooltips(col);
  return col;
}

/**
 * Interactive card demographic pyramid (centered axis).
 */
export function pyramidChart({
  data = null,
  title = null,
  subtitle = null,
  note = null,
  totalLabel = null,
  categoryKey = "category",
  groupKey = "gender",
  valueKey = "abs_pct",
  categoryDomain = null,
  groupDomain = ["Hombre", "Mujer"],
  leftLabel = "Hombres",
  rightLabel = "Mujeres",
  unit = "pct",
  activeItems = null,
  emptyMessage = null,
} = {}) {
  const rows = data || [];
  if (!rows.length) {
    return emptyStateCard({
      title: title || "Pirámide",
      subtitle: subtitle || "",
      message: emptyMessage || "No se encontraron registros para los filtros seleccionados.",
    });
  }

  const [leftGroup, rightGroup] = groupDomain;
  const cats = categoryDomain || Array.from(new Set(rows.map((r) => String(r[categoryKey]))));
  const rowMap = new Map();
  for (const r of rows) {
    rowMap.set(`${r[categoryKey]}\0${r[groupKey]}`, r);
  }
  const footerNote = resolveNote({ note, rows, totalLabel });

  const maxVal = Math.max(
    1,
    ...rows.map((r) => Math.abs(Number(r[valueKey] ?? r.abs_pct ?? r.signed_pct ?? 0)))
  );
  const { max: axisMax, ticks } = niceAxisTicks(0, maxVal * 1.16, 3);
  const posTicks = ticks.filter((t) => t > 0);

  const { card, footer } = createBlockCard({ title, subtitle, note: footerNote });
  const chartBox = el("div", "card-chart");
  card.appendChild(chartBox);
  if (footer) card.appendChild(footer);

  const tooltip = createChartTooltip(chartBox);

  const W = 560;
  const rowH = Math.max(24, Math.min(36, 170 / Math.max(1, cats.length)));
  const padT = 24;
  const padB = 26;
  const midX = W / 2;
  const halfGap = 34;
  const halfW = midX - halfGap - 40;
  const plotH = cats.length * rowH;
  const botY = padT + plotH;
  const H = botY + padB;

  const fmtTick = (v) => (unit === "pct" ? `${Math.round(v * 10) / 10}%` : fmtInt(v));

  const svg = svgEl("svg", {
    class: "card-chart-svg",
    viewBox: `0 0 ${W} ${H}`,
    role: "img",
    "aria-label": title || "Pirámide demográfica",
  });

  // Headers
  const hdrL = svgEl("text", { x: String(midX - halfGap - 4), y: "15", "text-anchor": "end", "font-size": "12", "font-weight": "700", fill: PYRAMID_MALE_INK });
  hdrL.textContent = leftLabel;
  const hdrR = svgEl("text", { x: String(midX + halfGap + 4), y: "15", "text-anchor": "start", "font-size": "12", "font-weight": "700", fill: PYRAMID_FEMALE_INK });
  hdrR.textContent = rightLabel;
  svg.append(hdrL, hdrR);

  // Vertical symmetric gridlines
  for (const v of posTicks) {
    const dx = (v / axisMax) * halfW;
    for (const gx of [midX - halfGap - dx, midX + halfGap + dx]) {
      svg.appendChild(svgEl("line", { x1: gx.toFixed(1), y1: String(padT), x2: gx.toFixed(1), y2: String(botY), stroke: "var(--chart-grid-v-soft)", "stroke-width": "0.9" }));
      const tl = svgEl("text", { x: gx.toFixed(1), y: String(botY + 15), "text-anchor": "middle", "font-size": "10.5", fill: "var(--sc-muted)" });
      tl.textContent = fmtTick(v);
      svg.appendChild(tl);
    }
  }
  svg.appendChild(svgEl("line", { x1: String(midX - halfGap), y1: String(padT), x2: String(midX - halfGap), y2: String(botY), stroke: "var(--chart-grid-v)", "stroke-width": "0.9" }));
  svg.appendChild(svgEl("line", { x1: String(midX + halfGap), y1: String(padT), x2: String(midX + halfGap), y2: String(botY), stroke: "var(--chart-grid-v)", "stroke-width": "0.9" }));
  svg.appendChild(svgEl("line", { x1: (midX - halfGap - halfW).toFixed(1), y1: String(botY), x2: String(midX - halfGap), y2: String(botY), stroke: "var(--chart-axis)", "stroke-width": "1" }));
  svg.appendChild(svgEl("line", { x1: String(midX + halfGap), y1: String(botY), x2: (midX + halfGap + halfW).toFixed(1), y2: String(botY), stroke: "var(--chart-axis)", "stroke-width": "1" }));
  for (const zx of [midX - halfGap, midX + halfGap]) {
    const zLbl = svgEl("text", { x: String(zx), y: String(botY + 15), "text-anchor": "middle", "font-size": "10.5", fill: "var(--sc-muted)" });
    zLbl.textContent = "0";
    svg.appendChild(zLbl);
  }

  // Bars & direct value labels
  cats.forEach((cat, idx) => {
    const y = padT + idx * rowH;
    const bh = Math.max(8, rowH - 5);
    const by = y + (rowH - bh) / 2;

    const cLbl = svgEl("text", { x: String(midX), y: (y + rowH / 2 + 4).toFixed(1), "text-anchor": "middle", "font-size": "11", "font-weight": "600", fill: "var(--sc-muted)" });
    cLbl.textContent = cat;
    svg.appendChild(cLbl);

    for (const [grp, isLeft, color, ink] of [
      [leftGroup, true, PYRAMID_MALE_COLOR, PYRAMID_MALE_INK],
      [rightGroup, false, PYRAMID_FEMALE_COLOR, PYRAMID_FEMALE_INK],
    ]) {
      const r = rowMap.get(`${cat}\0${grp}`);
      const val = r ? Math.abs(Number(r[valueKey] ?? r.abs_pct ?? r.signed_pct ?? 0)) : 0;
      const bw = Math.max(0, (val / axisMax) * halfW);
      const bx = isLeft ? midX - halfGap - bw : midX + halfGap;
      const opacity = activeItems && r ? (isItemActive(r, activeItems) ? "1" : "0.24") : "1";

      const rect = svgEl("rect", {
        x: bx.toFixed(1), y: by.toFixed(1), width: bw.toFixed(1), height: bh.toFixed(1),
        rx: "3", fill: color, "fill-opacity": opacity,
      });
      if (r) {
        const onEnter = (ev) => {
          const rowsTt = [{ color, label: `${grp}:`, value: unit === "pct" ? fmtPct(val) : fmtInt(val) }];
          if (r.count !== undefined && unit === "pct") rowsTt.push({ label: "Respuestas:", value: fmtInt(r.count), isSub: true });
          tooltip.show({ head: cat, rows: rowsTt, accent: color, clientX: ev.clientX, clientY: ev.clientY });
        };
        rect.addEventListener("pointerenter", onEnter);
        rect.addEventListener("pointermove", onEnter);
        rect.addEventListener("pointerleave", () => tooltip.hide());
      }
      svg.appendChild(rect);

      if (r && val > 0) {
        const vt = svgEl("text", {
          x: (isLeft ? bx - 5 : bx + bw + 5).toFixed(1),
          y: (y + rowH / 2 + 4).toFixed(1),
          "text-anchor": isLeft ? "end" : "start",
          "font-size": "10.8",
          "font-weight": "600",
          fill: ink,
          "fill-opacity": opacity,
        });
        vt.textContent = unit === "pct" ? `${val.toLocaleString("es-ES", { maximumFractionDigits: 1 })}%` : fmtInt(val);
        svg.appendChild(vt);
      }
    }
  });

  chartBox.appendChild(svg);
  return card;
}
