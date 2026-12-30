/**
 * Unified bar visualization system.
 * - Pure-DOM horizontal rankings (`rankedBarCard`, `rankedBarsStrip`, `renderRankBarsHtml`):
 *   one canonical bar geometry (`--bar-radius: 3px`, `--bar-height: 0.64em`, `--sc-track`),
 *   supporting simple, 2-segment proportional, monochrome/sentiment colors, and filter dimming.
 * - Pure-SVG categorical vertical/horizontal bar chart (`barChart`):
 *   unifies simple, stacked, and grouped bars behind one consistent API with zero baseline,
 *   direct value labels, wrapped axes, semantic sentiment scale, and unified `.chart-tooltip`.
 */

import { emptyStateCard } from "./cards.9a3727db.js";
import { createBlockCard, el, svgEl } from "./dom.515bfffe.js";
import { compactNumber, fmtInt, fmtPct, formatValue, niceAxisTicks } from "./stats.7f12c366.js";
import {
  bindTooltipEvents,
  createBandScale,
  createChartTooltip,
  createLinearScale,
  estimateWrappedXMargin,
  renderBandXAxis,
  renderHorizontalGrid,
  renderLegend,
  renderVerticalGrid,
  resolveToneColor,
} from "./svg-core.dc0efe3d.js";
import {
  PRIMARY_COLOR,
  SANTACRUZ_PALETTE,
  categoricalPalette,
  escapeHtml,
  isItemActive,
  percentColor,
  resolveNote,
  resolveTone,
  sentimentColor,
  wrapAxisLabel,
} from "./theme.b3aea094.js";

function barPct(val) {
  const num = Number(val);
  if (!Number.isFinite(num) || num <= 0) return "0%";
  return `${Math.max(0.4, Math.min(100, num)).toFixed(1)}%`;
}

function isFirstRankRow(rowEl) {
  return Boolean(rowEl.parentElement && rowEl.parentElement.querySelector(".rank-row") === rowEl);
}

function buildDefaultRowTooltip(row, groupMeta = null) {
  if (row.tooltip) return row.tooltip;
  const valStr = String(row.countText ?? "").trim();
  if (!valStr || valStr === "—") return null;
  const tone = row.isResto ? "gray" : (row.tone || row.seg1Tone || row.fallbackTone || "blue");
  const primaryLabel = row.metricLabel || groupMeta?.metricLabel || "Valor";
  const pctSub = row.pctText ? `(${row.pctText})` : "";
  const rows = [
    {
      dot: true,
      color: row.color || undefined,
      label: primaryLabel,
      value: valStr,
      sub: pctSub,
    },
  ];
  const hasSubText = !row.solidOnly && !row.isResto && Boolean(row.subText);
  if (hasSubText) {
    rows.push({
      label: row.subMetricLabel || groupMeta?.subMetricLabel || "Desglose",
      value: String(row.subTipVal || row.subText),
      isSub: true,
    });
  }
  if (row.detail) {
    rows.push({
      label: "Detalle",
      value: String(row.detail),
      isSub: true,
    });
  }
  return {
    head: String(row.name || ""),
    tone,
    color: row.color || null,
    rows,
  };
}

function buildBarRowNode(row, tooltipCtx = null, refOpts = null, groupMeta = null) {
  const resolvedTip = tooltipCtx ? buildDefaultRowTooltip(row, groupMeta) : null;
  const hasTip = Boolean(tooltipCtx && resolvedTip);
  const cls = ["rank-row", row.dimmed ? "is-dimmed" : "", hasTip ? "is-interactive" : ""].filter(Boolean).join(" ");
  const wrap = el("div", cls);
  const nm = el("div", "rank-name");
  nm.textContent = row.name || "";
  wrap.appendChild(nm);
  if (row.detail) {
    const dt = el("div", "rank-sub");
    dt.textContent = row.detail;
    wrap.appendChild(dt);
  }

  const line = el("div", "rank-bar-line");
  const track = el("div", "rank-bar-track", { "aria-hidden": "true" });

  const hasSegments =
    !row.isResto &&
    !row.solidOnly &&
    row.seg1Tone &&
    row.seg2Tone &&
    row.subPct !== null &&
    row.subPct !== undefined &&
    Number.isFinite(Number(row.subPct));

  if (hasSegments) {
    const segWrap = el("span", "pair-bar-wrap");
    segWrap.style.setProperty("--pct", barPct(row.pct));
    const s1Val = Math.max(0, Math.min(100, Number(row.subPct)));
    const s1 = el("span", `pair-seg tone-${row.seg1Tone}`);
    s1.style.setProperty("--seg", `${s1Val.toFixed(1)}%`);
    const s2 = el("span", `pair-seg tone-${row.seg2Tone}`);
    s2.style.setProperty("--seg", `${(100 - s1Val).toFixed(1)}%`);
    segWrap.append(s1, s2);
    track.appendChild(segWrap);
  } else {
    const fill = el("span", row.color ? "rank-bar-fill" : `rank-bar-fill rank-fill-${row.isResto ? "gray" : (row.tone || row.fallbackTone || "blue")}`);
    fill.style.setProperty("--pct", barPct(row.pct));
    if (row.color) fill.style.background = row.color;
    track.appendChild(fill);
  }
  const refLine = refOpts?.refLine;
  if (refLine && Number.isFinite(Number(refLine.pct))) {
    const trackWrap = el("div", "rank-track-wrap", { "aria-hidden": "true" });
    trackWrap.appendChild(track);
    const refPct = Math.max(0, Math.min(100, Number(refLine.pct)));
    const showLbl = Boolean(refOpts.isLastRow && refLine.label);
    const marker = el("span", showLbl ? "rank-refline has-label" : "rank-refline", { "aria-hidden": "true" });
    marker.style.setProperty("--ref", `${refPct.toFixed(1)}%`);
    if (showLbl) {
      const span = document.createElement("span");
      span.textContent = String(refLine.label);
      marker.appendChild(span);
    }
    trackWrap.appendChild(marker);
    line.appendChild(trackWrap);
  } else {
    line.appendChild(track);
  }

  const fig = el("div", "rank-figure");
  const hasSubText = !row.solidOnly && !row.isResto && Boolean(row.subText);
  const topContainer = hasSubText ? document.createElement("div") : fig;
  const st = document.createElement("strong");
  st.textContent = String(row.countText ?? "—");
  const sp = document.createElement("span");
  sp.textContent = row.pctText ? ` (${row.pctText})` : "";
  topContainer.append(st, sp);
  if (hasSubText) {
    fig.appendChild(topContainer);
    const subToneCls = row.subTone ? `rank-submetric--${row.subTone}` : "";
    const sub = el("div", `rank-submetric ${subToneCls}`.trim());
    sub.textContent = row.subText;
    fig.appendChild(sub);
  }

  line.appendChild(fig);
  wrap.appendChild(line);

  if (hasTip) {
    const tip = resolvedTip;
    const tipRows = Array.isArray(tip.rows) ? tip.rows.filter((r) => r && r.label && r.value !== undefined && r.value !== null && r.value !== "") : [];
    const ariaParts = [String(row.name || "")];
    if (row.countText !== undefined && row.countText !== null && row.countText !== "") {
      ariaParts.push(row.pctText ? `${row.countText} (${row.pctText})` : String(row.countText));
    }
    if (row.subText) ariaParts.push(String(row.subText));
    for (const r of tipRows) {
      ariaParts.push(`${r.label} ${r.value}${r.sub ? ` ${r.sub}` : ""}`);
    }
    wrap.tabIndex = 0;
    wrap.setAttribute("role", "group");
    wrap.setAttribute("aria-label", ariaParts.filter(Boolean).join(", "));

    tooltipCtx.rows.push(wrap);
    bindTooltipEvents(wrap, () => tooltipCtx.show(wrap, row, tip), () => tooltipCtx.hide());
  }

  return wrap;
}

function buildRankGroupNode(group, tooltipCtx = null) {
  if (group && group.element instanceof Node) return group.element;
  const subTone = typeof group.subordinated === "string" && ["green", "teal", "blue"].includes(group.subordinated)
    ? group.subordinated
    : group.subordinated
      ? "blue"
      : "";
  const hasRef = Boolean(group.refLine && Number.isFinite(Number(group.refLine.pct)));
  const grpCls = [
    "rank-group",
    subTone ? `rank-group--subordinated rank-group--subordinated-${subTone}` : "",
    hasRef ? "rank-group--has-refline" : "",
  ].filter(Boolean).join(" ");
  const grp = el("div", grpCls);
  const h3 = el("h3", "block-title");
  h3.textContent = group.title || "";
  grp.appendChild(h3);
  if (group.subtitle) {
    const sub = el("p", "block-sub");
    sub.textContent = group.subtitle;
    grp.appendChild(sub);
  }
  if (Array.isArray(group.legend) && group.legend.length) {
    const leg = el("div", "rank-group-legend");
    for (const item of group.legend) {
      const it = el("span", "legend-item");
      it.append(el("span", `swatch tone-${item.tone || "blue"}`, { "aria-hidden": "true" }));
      const st = document.createElement("strong");
      st.textContent = item.label || "";
      it.appendChild(st);
      leg.appendChild(it);
    }
    grp.appendChild(leg);
  }
  if (group.emptyNote) {
    const note = el("p", "provisional-note");
    note.textContent = group.emptyNote;
    grp.appendChild(note);
    return grp;
  }
  const list = el("div", "rank-list");
  const rows = group.rows || [];
  rows.forEach((row, idx) => {
    if (row.groupHeading) {
      const gh = el("div", "rank-subgroup-head");
      if (typeof row.groupHeading === "string") {
        const st = document.createElement("strong");
        st.textContent = row.groupHeading;
        gh.appendChild(st);
      } else {
        const st = document.createElement("strong");
        st.textContent = String(row.groupHeading.label || "");
        gh.appendChild(st);
        if (row.groupHeading.meta) {
          const mt = document.createElement("span");
          mt.textContent = String(row.groupHeading.meta);
          gh.appendChild(mt);
        }
      }
      list.appendChild(gh);
    }
    const refOpts = hasRef ? { refLine: group.refLine, isLastRow: idx === rows.length - 1 } : null;
    list.appendChild(buildBarRowNode(row, tooltipCtx, refOpts, group));
  });
  grp.appendChild(list);
  return grp;
}

function createRankedTooltipContext(stage) {
  const tooltip = createChartTooltip(stage);
  const interactiveRows = [];
  const clearAll = () => {
    for (const node of interactiveRows) node.classList.remove("is-active");
    tooltip.hide();
  };
  return {
    rows: interactiveRows,
    hide: clearAll,
    show(rowEl, row, explicitTip = null) {
      const tip = explicitTip || row.tooltip;
      if (!tip) return;
      for (const node of interactiveRows) node.classList.toggle("is-active", node === rowEl);

      const accent = tip.color || row.color || resolveToneColor(stage, tip.tone || row.tone || row.seg1Tone || row.fallbackTone || "blue");
      const resolvedRows = (tip.rows || [])
        .filter((r) => r && r.label && r.value !== undefined && r.value !== null && r.value !== "")
        .map((r) => ({
          color: r.color ?? (r.dot ? accent : null),
          label: String(r.label),
          value: String(r.value),
          sub: r.sub ? String(r.sub) : "",
          isSub: Boolean(r.isSub),
          section: Boolean(r.section),
          deltaClass: r.deltaClass || "",
        }));

      tooltip.show({
        head: String(tip.head || row.name || ""),
        rows: resolvedRows,
        accent,
        anchorEl: rowEl,
        placement: "vertical",
        preferBelow: isFirstRankRow(rowEl),
      });
    },
  };
}

/**
 * Compact multi-column strip of ranked horizontal bar groups sharing one tooltip instance.
 */
export function rankedBarsStrip({
  groups = [],
  cols = 3,
  compact = true,
  ariaLabel = "Desgloses comparativos",
} = {}) {
  const cls = compact ? "ranked-bars-strip ranked-bars-strip--compact" : "ranked-bars-strip";
  const strip = el("div", cls, { role: "region", "aria-label": ariaLabel });
  strip.style.setProperty("--rbs-cols", String(Math.max(1, cols)));

  const tooltipCtx = createRankedTooltipContext(strip);
  for (const grp of groups || []) {
    if (grp) strip.appendChild(buildRankGroupNode(grp, tooltipCtx));
  }
  return strip;
}

/**
 * Unified horizontal bar ranking card rendering the canonical `.rank-list` / `.rank-row` geometry.
 */
export function rankedBarCard({
  data = null,
  title = null,
  subtitle = null,
  note = null,
  labelKey = "label",
  valueKey = null,
  pctKey = null,
  valueFormat = "int",
  tone = "blue",
  colorMode = "monochrome",
  showCounts = true,
  scaleMode = "auto",
  activeItems = null,
  activeKey = "label",
  emptyMessage = null,
} = {}) {
  const rows = data || [];
  if (!rows.length) {
    return emptyStateCard({
      title: title || "Sin datos",
      subtitle: subtitle || "",
      message: emptyMessage || "No se encontraron registros para los filtros seleccionados.",
    });
  }

  const footerNote = resolveNote({ note, rows });
  const isValueMode = Boolean(valueKey);
  const total = rows.reduce((s, r) => s + Math.max(0, Number(isValueMode ? r[valueKey] : (r.count ?? r.weight ?? 0)) || 0), 0);
  const maxVal = Math.max(1e-9, ...rows.map((r) => Math.max(0, Number(isValueMode ? r[valueKey] : (r.pct ?? r.count ?? r.weight ?? 0)) || 0)));

  const { card, footer } = createBlockCard({ title, subtitle, note: footerNote });
  const tooltipCtx = createRankedTooltipContext(card);
  const list = el("div", "rank-list");

  for (const r of rows) {
    const label = r[labelKey] ?? r.name ?? r.hierarchy_label ?? "";
    const dimmed = activeItems !== null && !isItemActive(r, activeItems, activeKey);

    let barWidthPct = 0;
    let countText = "—";
    let pctText = "";
    let color = null;
    let tooltip = null;

    if (isValueMode) {
      const val = Number(r[valueKey] ?? 0);
      barWidthPct = scaleMode === "pct" ? Math.max(0, Math.min(100, val)) : (Math.max(0, val) / maxVal) * 100;
      countText = formatValue(val, valueFormat);
      if (pctKey && r[pctKey] !== undefined && r[pctKey] !== null) {
        pctText = formatValue(r[pctKey], "pct");
      }
      if (colorMode === "sentiment") {
        color = percentColor(pctKey && r[pctKey] !== undefined ? Number(r[pctKey]) : barWidthPct);
      }
      const primaryLabel = valueFormat === "eur" || valueFormat === "eur0" || valueFormat === "eur1"
        ? "Importe"
        : valueFormat === "pct"
          ? "Porcentaje"
          : "Valor";
      const ttRows = [
        { dot: true, color: color || undefined, label: primaryLabel, value: countText, sub: pctText ? `(${pctText})` : "" },
      ];
      if (!pctText && total > 0 && valueFormat !== "pct" && scaleMode !== "pct") {
        ttRows.push({ label: "Peso sobre total", value: fmtPct((Math.max(0, val) * 100) / total), isSub: true });
      }
      tooltip = { head: String(label), tone: r.es_resto ? "gray" : tone, color, rows: ttRows };
    } else {
      const p = r.pct !== undefined ? Number(r.pct) : (total > 0 ? (Number(r.count ?? r.weight ?? 0) * 100) / total : 0);
      barWidthPct = Math.max(0, Math.min(100, p));
      countText = formatValue(p, "pct");
      let subLabel = "";
      if (r.secondary_text) {
        pctText = String(r.secondary_text);
        subLabel = "Detalle";
      } else if (showCounts && r.sample_count !== undefined) {
        pctText = formatValue(r.sample_count, "int");
        subLabel = "Registros";
      } else if (showCounts && r.count !== undefined) {
        pctText = formatValue(r.count, "int");
        subLabel = "Registros";
      }
      if (colorMode === "sentiment" || colorMode === "percent") {
        color = percentColor(p);
      }
      const ttRows = [{ dot: true, color: color || undefined, label: "Porcentaje", value: countText }];
      if (pctText && subLabel) {
        ttRows.push({ label: subLabel, value: pctText, isSub: true });
      }
      tooltip = { head: String(label), tone: r.es_resto ? "gray" : tone, color, rows: ttRows };
    }

    list.appendChild(buildBarRowNode({
      name: label,
      pct: barWidthPct,
      tone,
      color,
      dimmed,
      isResto: Boolean(r.es_resto),
      countText,
      pctText,
      tooltip,
    }, tooltipCtx));
  }

  card.appendChild(list);
  if (footer) card.appendChild(footer);
  return card;
}

/**
 * Shared HTML horizontal rank-bar renderer for `summaryPyramidView` & `maps.js` drawers.
 */
export function renderRankBarsHtml(
  items,
  {
    suffix = "",
    totalForPct = null,
    scaleMax = null,
    emptyText = "Sin datos disponibles.",
    metricLabel = "",
    baseLabel = "",
    baseValue = "",
  } = {}
) {
  const valid = (items || []).filter((it) => it && it.value !== null && it.value !== undefined && Number.isFinite(Number(it.value)));
  if (!valid.length) return `<p class="block-sub">${escapeHtml(emptyText)}</p>`;
  const maxVal = scaleMax || Math.max(0.01, ...valid.map((x) => Number(x.value)));
  const fallbackMetric = metricLabel || (suffix === "%" ? "Porcentaje" : "Valor");
  return `
    <div class="rank-list">
      ${valid.map((it) => {
        const val = Number(it.value);
        const pctWidth = Math.max(0, Math.min(100, (val / maxVal) * 100));
        const valText = it.display
          ? it.display
          : suffix === "%"
            ? fmtPct(val)
            : totalForPct
              ? `${fmtInt(val)} <span>(${fmtPct((val * 100) / totalForPct)})</span>`
              : `${fmtInt(val)}${suffix}`;
        const tipVal = it.display
          ? String(it.display)
          : suffix === "%"
            ? fmtPct(val)
            : `${fmtInt(val)}${suffix}`;
        const tipSub = !it.display && suffix !== "%" && totalForPct
          ? `(${fmtPct((val * 100) / totalForPct)})`
          : "";
        const figureHtml = it.display || suffix === "%"
          ? `<strong>${escapeHtml(valText)}</strong>`
          : `<strong>${valText}</strong>`;

        if (it.tooltip === false) {
          return `
            <div class="rank-row">
              <div class="rank-name">${escapeHtml(it.label)}</div>
              <div class="rank-bar-line">
                <div class="rank-bar-track" aria-hidden="true"><span class="rank-bar-fill rank-fill-blue" style="--pct:${pctWidth.toFixed(1)}%"></span></div>
                <div class="rank-figure">${figureHtml}</div>
              </div>
            </div>
          `;
        }

        if (it.tooltip && Array.isArray(it.tooltip.rows)) {
          const cleanRows = it.tooltip.rows
            .filter((r) => r && r.label && r.value !== undefined && r.value !== null && r.value !== "")
            .map((r) => ({
              ...(r.dot ? { dot: true } : {}),
              ...(r.color ? { color: String(r.color) } : {}),
              label: String(r.label),
              value: String(r.value),
              ...(r.sub ? { sub: String(r.sub) } : {}),
              ...(r.isSub ? { isSub: true } : {}),
              ...(r.section ? { section: true } : {}),
              ...(r.deltaClass ? { deltaClass: String(r.deltaClass) } : {}),
            }));
          if (cleanRows.length) {
            const spec = {
              head: String(it.tooltip.head || it.label || ""),
              ...(it.tooltip.tag ? { tag: String(it.tooltip.tag) } : {}),
              tone: String(it.tooltip.tone || it.tone || "blue"),
              rows: cleanRows,
            };
            const ariaParts = [String(it.label || ""), ...cleanRows.map((r) => `${r.label} ${r.value}${r.sub ? ` ${r.sub}` : ""}`)];
            return `
              <div class="rank-row is-interactive" tabindex="0" role="group" aria-label="${escapeHtml(ariaParts.filter(Boolean).join(", "))}" data-tip-spec="${escapeHtml(JSON.stringify(spec))}">
                <div class="rank-name">${escapeHtml(it.label)}</div>
                <div class="rank-bar-line">
                  <div class="rank-bar-track" aria-hidden="true"><span class="rank-bar-fill rank-fill-blue" style="--pct:${pctWidth.toFixed(1)}%"></span></div>
                  <div class="rank-figure">${figureHtml}</div>
                </div>
              </div>
            `;
          }
        }

        const tipLabel = String(it.metricLabel || fallbackMetric);
        const extraLabel = it.subLabel
          ? String(it.subLabel)
          : baseLabel && baseValue
            ? String(baseLabel)
            : (!it.display && suffix !== "%" && totalForPct && baseLabel ? String(baseLabel) : "");
        const extraVal = it.subValue
          ? String(it.subValue)
          : baseLabel && baseValue
            ? String(baseValue)
            : (!it.display && suffix !== "%" && totalForPct && baseLabel ? fmtInt(totalForPct) : "");
        const ariaStr = `${it.label}: ${tipVal}${tipSub ? ` ${tipSub}` : ""}${extraLabel && extraVal ? `, ${extraLabel} ${extraVal}` : ""}`;
        return `
          <div class="rank-row is-interactive" tabindex="0" role="group" aria-label="${escapeHtml(ariaStr)}" data-tip-head="${escapeHtml(it.label)}" data-tip-label="${escapeHtml(tipLabel)}" data-tip-val="${escapeHtml(tipVal)}"${tipSub ? ` data-tip-sub="${escapeHtml(tipSub)}"` : ""}${extraLabel && extraVal ? ` data-tip-extra-label="${escapeHtml(extraLabel)}" data-tip-extra-val="${escapeHtml(extraVal)}"` : ""}${it.tone ? ` data-tip-tone="${escapeHtml(it.tone)}"` : ""}>
            <div class="rank-name">${escapeHtml(it.label)}</div>
            <div class="rank-bar-line">
              <div class="rank-bar-track" aria-hidden="true"><span class="rank-bar-fill rank-fill-blue" style="--pct:${pctWidth.toFixed(1)}%"></span></div>
              <div class="rank-figure">${figureHtml}</div>
            </div>
          </div>
        `;
      }).join("")}
    </div>
  `;
}

/**
 * Attaches a single shared unified `.chart-tooltip` to HTML rank-bar rows rendered via `renderRankBarsHtml`.
 */
export function attachRankBarTooltips(containerEl) {
  if (!containerEl || typeof containerEl.querySelectorAll !== "function") return;
  const rows = Array.from(containerEl.querySelectorAll(".rank-row[data-tip-spec], .rank-row[data-tip-head]")).filter(
    (rowEl) => rowEl.dataset.rankTipBound !== "1"
  );
  if (!rows.length) return;
  const tooltip = createChartTooltip(containerEl);
  const hide = () => {
    for (const node of rows) node.classList.remove("is-active");
    tooltip.hide();
  };
  for (const rowEl of rows) {
    rowEl.dataset.rankTipBound = "1";
    const show = () => {
      for (const node of rows) node.classList.toggle("is-active", node === rowEl);

      if (rowEl.dataset.tipSpec) {
        let spec = null;
        try { spec = JSON.parse(rowEl.dataset.tipSpec); } catch {}
        if (spec && Array.isArray(spec.rows) && spec.rows.length) {
          const accent = resolveToneColor(containerEl, spec.tone || "blue");
          const tipRows = spec.rows
            .filter((r) => r && r.label && r.value !== undefined && r.value !== null && r.value !== "")
            .map((r) => ({
              color: r.color ?? (r.dot ? accent : null),
              label: String(r.label),
              value: String(r.value),
              sub: r.sub ? String(r.sub) : "",
              isSub: Boolean(r.isSub),
              section: Boolean(r.section),
              deltaClass: r.deltaClass || "",
            }));
          tooltip.show({
            head: String(spec.head || ""),
            tag: String(spec.tag || ""),
            rows: tipRows,
            accent,
            anchorEl: rowEl,
            placement: "vertical",
            preferBelow: isFirstRankRow(rowEl),
          });
          return;
        }
      }

      const accent = resolveToneColor(containerEl, rowEl.dataset.tipTone || "blue");
      const tipRows = [
        {
          color: accent,
          label: rowEl.dataset.tipLabel || "Valor",
          value: rowEl.dataset.tipVal || "—",
          sub: rowEl.dataset.tipSub || "",
        },
      ];
      if (rowEl.dataset.tipExtraLabel && rowEl.dataset.tipExtraVal) {
        tipRows.push({
          label: rowEl.dataset.tipExtraLabel,
          value: rowEl.dataset.tipExtraVal,
          isSub: true,
        });
      }
      tooltip.show({
        head: rowEl.dataset.tipHead || "",
        rows: tipRows,
        accent,
        anchorEl: rowEl,
        placement: "vertical",
        preferBelow: isFirstRankRow(rowEl),
      });
    };
    bindTooltipEvents(rowEl, show, hide);
  }
}

/* ── Unified Native SVG Bar Chart (simple / stacked / grouped · vertical / horizontal) ───── */

function formatBarTick(v, valueFormat, valueSuffix) {
  if (valueFormat === "pct" || valueSuffix === "%") return `${Math.round(v * 10) / 10}%`;
  return compactNumber(v);
}

function renderGroupedHorizontalBars({
  rows,
  groupKey,
  slotKey,
  seriesKey,
  valueKey,
  slotDomain,
  seriesDomain,
  seriesTones = null,
  xLabel,
  valueFormat,
  height: customHeight,
  activeItems,
  card,
  chartBox,
  tooltip,
}) {
  const groups = Array.from(new Set(rows.map((r) => String(r[groupKey]))));
  const slots = slotDomain || Array.from(new Set(rows.map((r) => String(r[slotKey]))));
  const series = seriesDomain || Array.from(new Set(rows.map((r) => String(r[seriesKey]))));
  const palette = categoricalPalette(series.length);
  const colorMap = new Map(
    series.map((s, i) => {
      const tone = seriesTones && typeof seriesTones === "object" ? seriesTones[String(s)] : null;
      return [String(s), tone ? resolveTone(tone).stroke : palette[i]];
    })
  );

  // Sum stacked amounts per (group, slot) to find true axis maximum
  const stackTotals = new Map();
  let maxVal = 0;
  for (const r of rows) {
    const k = `${r[groupKey]}\0${r[slotKey]}`;
    const next = (stackTotals.get(k) || 0) + Math.max(0, Number(r[valueKey]) || 0);
    stackTotals.set(k, next);
    if (next > maxVal) maxVal = next;
  }

  const W = 920;
  const maxLblLen = Math.max(8, ...groups.map((g) => Math.min(40, g.length)));
  const padL = Math.min(260, Math.max(120, Math.round(maxLblLen * 6.3 + 18)));
  const padR = 24;
  const topY = 14;
  const rowH = Math.max(28, Math.min(42, slots.length * 14 + 12));
  const plotH = Math.max(120, customHeight ? customHeight - (xLabel ? 56 : 36) : groups.length * rowH + 12);
  const botY = topY + plotH;
  const H = botY + (xLabel ? 42 : 24);

  const leg = renderLegend(series.map((s) => ({ label: s, color: colorMap.get(String(s)) })), { kind: "swatch", className: "card-chart-legend" });
  if (leg) chartBox.prepend(leg);

  const { max: xMax, ticks: xTicks } = niceAxisTicks(0, maxVal * 1.05 || 100, 5);
  const xScale = createLinearScale(0, xMax, padL, W - padR);
  const gScale = createBandScale(groups, topY, botY, { paddingInner: 0.24, paddingOuter: 0.14 });
  const slotScale = createBandScale(slots, 0, gScale.bandwidth, { paddingInner: 0.18, paddingOuter: 0.04 });

  const svg = svgEl("svg", {
    class: "card-chart-svg",
    viewBox: `0 0 ${W} ${H}`,
    role: "img",
    "aria-label": card.querySelector(".block-title")?.textContent || "Gráfico de barras agrupadas",
  });

  renderVerticalGrid({
    svg,
    topY,
    botY,
    xTicks,
    xAt: xScale,
    formatTick: (v) =>
      valueFormat === "eur" || valueFormat === "eur0" || valueFormat === "eur1"
        ? `${compactNumber(v)}\u00A0€`
        : compactNumber(v),
    xLabel,
    padL,
    w: W,
    padR,
  });

  // Group labels on left axis
  for (const g of groups) {
    const cy = gScale(g) + gScale.bandwidth / 2;
    const lines = wrapAxisLabel(g, 38).split("\n").slice(0, 2);
    const tEl = svgEl("text", {
      x: String(padL - 8),
      y: (cy + (lines.length === 1 ? 4 : -2)).toFixed(1),
      "text-anchor": "end",
      "font-size": "11.2",
      "font-weight": "500",
      fill: "var(--ink)",
    });
    lines.forEach((ln, idx) => {
      const sp = svgEl("tspan", { x: String(padL - 8), dy: idx === 0 ? "0" : "1.18em" });
      sp.textContent = ln;
      tEl.appendChild(sp);
    });
    svg.appendChild(tEl);
  }

  // Group rows by (group, slot) and stack segments in series order
  const orderMap = new Map(series.map((s, i) => [String(s), i]));
  const bucketMap = new Map();
  for (const r of rows) {
    const key = `${r[groupKey]}\0${r[slotKey]}`;
    if (!bucketMap.has(key)) bucketMap.set(key, []);
    bucketMap.get(key).push(r);
  }

  for (const g of groups) {
    const gy = gScale(g);
    for (const sl of slots) {
      const list = (bucketMap.get(`${g}\0${sl}`) || []).sort(
        (a, b) => (orderMap.get(String(a[seriesKey])) ?? 99) - (orderMap.get(String(b[seriesKey])) ?? 99)
      );
      if (!list.length) continue;
      let acc = 0;
      const by = gy + slotScale(sl);
      const bh = Math.max(4, slotScale.bandwidth);
      for (const r of list) {
        const val = Math.max(0, Number(r[valueKey]) || 0);
        if (val <= 0) continue;
        const x0 = xScale(acc);
        const x1 = xScale(acc + val);
        const bw = Math.max(1, x1 - x0);
        const ser = String(r[seriesKey]);
        const fill = colorMap.get(ser) || PRIMARY_COLOR;
        const opacity = activeItems ? (isItemActive(r, activeItems) ? "1" : "0.22") : "1";
        const rect = svgEl("rect", {
          x: x0.toFixed(1),
          y: by.toFixed(1),
          width: bw.toFixed(1),
          height: bh.toFixed(1),
          rx: "3",
          fill,
          "fill-opacity": opacity,
          style: "cursor:default",
        });
        const onEnter = (ev) => {
          tooltip.show({
            head: `${g} · ${sl}`,
            rows: list.map((it) => ({
              color: colorMap.get(String(it[seriesKey])) || PRIMARY_COLOR,
              label: `${it[seriesKey]}:`,
              value: formatValue(it[valueKey], valueFormat || "int"),
            })),
            accent: fill,
            clientX: ev.clientX,
            clientY: ev.clientY,
          });
        };
        rect.addEventListener("pointerenter", onEnter);
        rect.addEventListener("pointermove", onEnter);
        rect.addEventListener("pointerleave", () => tooltip.hide());
        svg.appendChild(rect);
        acc += val;
      }
    }
  }

  return svg;
}

/**
 * Unified native SVG categorical bar chart (`simple` | `stacked` | `grouped`).
 */
export function barChart({
  data = null,
  title = null,
  subtitle = null,
  note = null,
  totalLabel = null,
  xKey = "label",
  yKey = "pct",
  seriesKey = null,
  groupKey = null,
  slotKey = null,
  valueKey = null,
  mode = null,
  orientation = "vertical",
  xDomain = null,
  seriesDomain = null,
  seriesTones = null,
  slotDomain = null,
  yLabel = null,
  xLabel = null,
  valueFormat = null,
  valueSuffix = "%",
  showValues = true,
  hideYAxis = false,
  wrapLabels = false,
  colorMode = "monochrome",
  tone = "blue",
  refLine = null,
  colorByRef = false,
  width: customWidth = null,
  height: customHeight = null,
  activeItems = null,
  emptyMessage = null,
} = {}) {
  const rows = (data || []).filter((r) => r != null);
  if (!rows.length) {
    return emptyStateCard({
      title: title || "Sin datos",
      subtitle: subtitle || "",
      message: emptyMessage || "No se encontraron registros para los filtros seleccionados.",
    });
  }

  const effMode = mode || (groupKey && slotKey ? "grouped" : (seriesKey ? "stacked" : "simple"));
  const effValKey = valueKey || yKey;
  const effFmt = valueFormat || (effValKey === "pct" ? "pct" : "int");
  const footerNote = resolveNote({ note, rows, totalLabel });

  const { card, footer } = createBlockCard({ title, subtitle, note: footerNote });
  const chartBox = el("div", "card-chart");
  card.appendChild(chartBox);
  if (footer) card.appendChild(footer);

  const tooltip = createChartTooltip(chartBox);

  if (effMode === "grouped" && orientation === "horizontal") {
    const svg = renderGroupedHorizontalBars({
      rows,
      groupKey: groupKey || "group_name",
      slotKey: slotKey || "slot",
      seriesKey: seriesKey || "serie",
      valueKey: effValKey,
      slotDomain,
      seriesDomain,
      seriesTones,
      xLabel,
      valueFormat: effFmt,
      height: customHeight,
      activeItems,
      card,
      chartBox,
      tooltip,
    });
    chartBox.appendChild(svg);
    return card;
  }

  const categories = xDomain || Array.from(new Set(rows.map((r) => String(r[xKey] ?? ""))));
  const W = Number(customWidth) > 0 ? Number(customWidth) : 640;
  const padL = hideYAxis ? 14 : 46;
  const padR = 14;
  const topY = showValues && effMode === "simple" ? 26 : 18;
  const plotW = W - padL - padR;
  const padB = estimateWrappedXMargin(categories, plotW, { wrapLabels, minBottom: 28 });
  const plotH = customHeight ? Math.max(92, customHeight - topY - padB) : 180;
  const botY = topY + plotH;
  const H = botY + padB;

  const computeYTicks = (rawMax, count = 4) => {
    const isSmallInt = effFmt === "int" && !valueSuffix && rawMax <= 10;
    if (isSmallInt) {
      const top = Math.max(1, Math.ceil(rawMax));
      const step = top <= 5 ? 1 : 2;
      const maxT = Math.ceil(top / step) * step;
      const ticks = [];
      for (let t = 0; t <= maxT; t += step) ticks.push(t);
      return { max: maxT, ticks };
    }
    return niceAxisTicks(0, rawMax > 0 ? rawMax : 100, count);
  };

  const svg = svgEl("svg", {
    class: "card-chart-svg",
    viewBox: `0 0 ${W} ${H}`,
    role: "img",
    "aria-label": title || "Gráfico de barras",
  });

  if (effMode === "stacked" && seriesKey) {
    const seriesOrder = seriesDomain || Array.from(new Set(rows.map((r) => String(r[seriesKey] ?? ""))));
    const palette = categoricalPalette(Math.max(1, seriesOrder.length));
    const colorMap = new Map(seriesOrder.map((s, i) => [String(s), palette[i]]));

    if (seriesOrder.length > 1) {
      const leg = renderLegend(seriesOrder.map((s) => ({ label: s, color: colorMap.get(String(s)) })), { kind: "swatch", className: "card-chart-legend" });
      if (leg) chartBox.prepend(leg);
    }

    const byCat = new Map(categories.map((c) => [String(c), []]));
    for (const r of rows) {
      const k = String(r[xKey] ?? "");
      if (byCat.has(k)) byCat.get(k).push(r);
    }

    let maxSum = 0;
    for (const list of byCat.values()) {
      const sum = list.reduce((s, r) => s + Math.max(0, Number(r[effValKey]) || 0), 0);
      if (sum > maxSum) maxSum = sum;
    }

    const { max: yMax, ticks: yTicks } = computeYTicks(maxSum > 0 ? (effFmt === "int" && !valueSuffix && maxSum <= 10 ? maxSum : maxSum * 1.06) : 100, 5);
    const xBand = createBandScale(categories, padL, W - padR, { paddingInner: 0.24, paddingOuter: 0.14 });
    const yScale = createLinearScale(0, yMax, botY, topY);

    if (!hideYAxis) {
      renderHorizontalGrid({
        svg,
        padL,
        padR,
        w: W,
        yTicks,
        yAt: yScale,
        formatTick: (v) => formatBarTick(v, effFmt, valueSuffix),
        yLabel,
        topY,
        botY,
      });
    } else {
      svg.appendChild(svgEl("line", { x1: String(padL), y1: String(botY), x2: String(W - padR), y2: String(botY), stroke: "var(--chart-axis)", "stroke-width": "1.1" }));
    }

    const orderMap = new Map(seriesOrder.map((s, i) => [String(s), i]));
    categories.forEach((cat) => {
      const list = (byCat.get(String(cat)) || []).sort(
        (a, b) => (orderMap.get(String(a[seriesKey])) ?? 99) - (orderMap.get(String(b[seriesKey])) ?? 99)
      );
      let acc = 0;
      const bx = xBand(cat);
      const bw = xBand.bandwidth;
      for (const r of list) {
        const val = Math.max(0, Number(r[effValKey]) || 0);
        if (val <= 0) continue;
        const y0 = yScale(acc);
        const y1 = yScale(acc + val);
        const bh = Math.max(1, y0 - y1);
        const ser = String(r[seriesKey] ?? "");
        const fill = colorMap.get(ser) || PRIMARY_COLOR;
        const rect = svgEl("rect", {
          x: bx.toFixed(1),
          y: y1.toFixed(1),
          width: bw.toFixed(1),
          height: bh.toFixed(1),
          rx: "2.5",
          fill,
        });
        const onEnter = (ev) => {
          const total = list.reduce((s, it) => s + Math.max(0, Number(it[effValKey]) || 0), 0);
          tooltip.show({
            head: String(cat),
            rows: [
              ...list.map((it) => ({
                color: colorMap.get(String(it[seriesKey])) || PRIMARY_COLOR,
                label: `${it[seriesKey]}:`,
                value: formatValue(it[effValKey], effFmt),
              })),
              ...(list.length > 1 ? [{ label: "Total", value: formatValue(total, effFmt), section: true }] : []),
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
        acc += val;
      }
    });

    // Skip crowded x labels automatically while keeping endpoints visible
    const maxLabels = Math.max(4, Math.floor(plotW / 54));
    const step = Math.max(1, Math.ceil(categories.length / maxLabels));
    const sparseLabels = categories.map((c, i) => (i % step === 0 || i === categories.length - 1 ? c : ""));
    renderBandXAxis({
      svg,
      labels: sparseLabels,
      xCenterAt: (i) => xBand.centerAtIndex(i),
      botY,
      slotW: xBand.step * step,
      wrapLabels: wrapLabels && step === 1,
    });
  } else {
    // Simple vertical bar chart
    const rowByCat = new Map(rows.map((r) => [String(r[xKey] ?? ""), r]));
    const vals = categories.map((c) => Number(rowByCat.get(String(c))?.[effValKey] ?? 0));
    const refVal = refLine && Number.isFinite(Number(refLine.value)) ? Number(refLine.value) : null;
    const maxVal = Math.max(0, ...vals, refVal ?? 0);
    const { max: yMax, ticks: yTicks } = computeYTicks(maxVal > 0 ? (effFmt === "int" && !valueSuffix && maxVal <= 10 ? maxVal : maxVal * 1.14) : 100, 4);
    const xBand = createBandScale(categories, padL, W - padR, { paddingInner: 0.28, paddingOuter: 0.16 });
    const yScale = createLinearScale(0, yMax, botY, topY);

    if (!hideYAxis) {
      renderHorizontalGrid({
        svg,
        padL,
        padR,
        w: W,
        yTicks,
        yAt: yScale,
        formatTick: (v) => formatBarTick(v, effFmt, valueSuffix),
        yLabel,
        topY,
        botY,
      });
    } else {
      svg.appendChild(svgEl("line", { x1: String(padL), y1: String(botY), x2: String(W - padR), y2: String(botY), stroke: "var(--chart-axis)", "stroke-width": "1.1" }));
    }

    const baseFill = tone === "green" ? SANTACRUZ_PALETTE.kelly : tone === "teal" ? SANTACRUZ_PALETTE.teal : PRIMARY_COLOR;
    const belowRefFill = "var(--sc-border-strong)";

    if (refVal !== null && refVal >= 0 && refVal <= yMax) {
      const ry = yScale(refVal);
      svg.appendChild(svgEl("line", {
        x1: String(padL),
        y1: ry.toFixed(1),
        x2: String(W - padR),
        y2: ry.toFixed(1),
        stroke: "var(--sc-charcoal)",
        "stroke-width": "1.35",
        "stroke-dasharray": "4,3",
        style: "pointer-events:none",
      }));
      if (refLine.label) {
        const rLbl = svgEl("text", {
          x: String(W - padR),
          y: (ry - 5).toFixed(1),
          "text-anchor": "end",
          "font-size": "10.6",
          "font-weight": "700",
          fill: "var(--sc-charcoal)",
          "paint-order": "stroke",
          stroke: "var(--canvas)",
          "stroke-width": "3.5",
          "stroke-linejoin": "round",
          style: "pointer-events:none",
        });
        rLbl.textContent = String(refLine.label);
        svg.appendChild(rLbl);
      }
    }

    categories.forEach((cat, i) => {
      const r = rowByCat.get(String(cat));
      const val = Math.max(0, Number(r?.[effValKey] ?? 0));
      const bx = xBand(cat);
      const bw = xBand.bandwidth;
      const by = yScale(val);
      const bh = Math.max(0, botY - by);
      const fill =
        colorByRef && refVal !== null
          ? val >= refVal
            ? baseFill
            : belowRefFill
          : colorMode === "sentiment"
            ? sentimentColor(i, categories.length)
            : baseFill;
      const opacity = activeItems && r ? (isItemActive(r, activeItems) ? "1" : "0.25") : "1";

      if (bh > 0) {
        const rect = svgEl("rect", {
          x: bx.toFixed(1),
          y: by.toFixed(1),
          width: bw.toFixed(1),
          height: bh.toFixed(1),
          rx: "3",
          fill,
          "fill-opacity": opacity,
        });
        const onEnter = (ev) => {
          const disp = effFmt === "pct" || valueSuffix === "%"
            ? `${val.toLocaleString("es-ES", { maximumFractionDigits: 1 })}%`
            : `${formatValue(val, effFmt)}${valueSuffix || ""}`;
          const extra = Array.isArray(r?.tooltipRows) ? r.tooltipRows : [];
          const cntRow = !extra.length && r && r.count !== undefined && effValKey !== "count"
            ? [{ label: "Registros:", value: fmtInt(r.count), isSub: true }]
            : [];
          tooltip.show({
            head: String(r?.tooltipHead || cat),
            rows: [{ color: fill, label: yLabel || "Valor:", value: disp }, ...cntRow, ...extra],
            accent: fill,
            clientX: ev.clientX,
            clientY: ev.clientY,
          });
        };
        rect.addEventListener("pointerenter", onEnter);
        rect.addEventListener("pointermove", onEnter);
        rect.addEventListener("pointerleave", () => tooltip.hide());
        svg.appendChild(rect);
      }

      if (showValues && r) {
        const vText = svgEl("text", {
          x: xBand.center(cat).toFixed(1),
          y: Math.max(12, by - 6).toFixed(1),
          "text-anchor": "middle",
          "font-size": "11.2",
          "font-weight": "600",
          fill: "var(--ink)",
          "paint-order": "stroke",
          stroke: "var(--canvas)",
          "stroke-width": "3.8",
          "stroke-linejoin": "round",
        });
        vText.textContent = effFmt === "pct" || valueSuffix === "%"
          ? `${val.toLocaleString("es-ES", { maximumFractionDigits: 1 })}%`
          : `${formatValue(val, effFmt)}${valueSuffix || ""}`;
        svg.appendChild(vText);
      }
    });

    renderBandXAxis({
      svg,
      labels: categories,
      xCenterAt: (i) => xBand.centerAtIndex(i),
      botY,
      slotW: xBand.step,
      wrapLabels,
    });
  }

  chartBox.appendChild(svg);
  return card;
}
