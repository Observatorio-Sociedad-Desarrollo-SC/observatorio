/**
 * Unified KPI component system.
 * Provides ONE visual anatomy (`.kpi-card`, `.kpi-label`, `.kpi-value`, `.kpi-stats`
 * with semantic `.delta-good` / `.delta-bad` via `deltaClass`) across:
 * - `kpiMatrixView`: borderless 3-column editorial matrix (simple & dual-scope + info popover)
 * - `kpiGrid`: subgrid KPI strip (`cols` columns) for overview strips & card grids
 * - `renderKpiCellHtml`: inline HTML renderer for `maps.js` detail drawers
 */

import { appendSafeInlineText, appendSourceMeta, el, formatSourceMeta } from "./dom.a018970d.js";
import { deltaClass, fmtDec, formatValue } from "./stats.7f12c366.js";
import { buildObsView } from "./svg-core.9e4eb3a2.js";
import { escapeHtml } from "./theme.aa3fd86f.js";

function normalizeTone(tone, fallback = "blue") {
  return ["green", "teal", "blue"].includes(tone) ? tone : fallback;
}

function buildStatsList(stats = [], extraClass = "") {
  const ul = el("ul", extraClass ? `kpi-stats ${extraClass}` : "kpi-stats", { role: "list" });
  for (const item of stats || []) {
    if (!item || !item.label) continue;
    const li = document.createElement("li");
    const st = document.createElement("strong");
    if (item.delta && item.delta.value !== null && item.delta.value !== undefined) {
      const cls = deltaClass(item.delta.value, item.delta.goodWhenPositive !== false);
      if (cls) st.className = cls;
    }
    st.textContent = String(item.value ?? "—");
    const sp = document.createElement("span");
    appendSafeInlineText(sp, item.label);
    li.append(st, sp);
    ul.appendChild(li);
  }
  return ul;
}

let _kpiInfoSeq = 0;

/**
 * Borderless 3-column KPI Matrix (simple & dual-scope cards) with optional editorial reading column.
 */
export function kpiMatrixView({
  rows = 3,
  cols = 3,
  cards = [],
  footer = null,
  ariaLabel = "",
  reading = [],
  readingLabel = "Síntesis de indicadores clave",
} = {}) {
  const { host } = buildObsView({ reading, readingLabel, layout: "evenly" });
  const gridCls = [
    "kpi-grid-canvas",
    cols >= 4 ? "kpi-grid-canvas--cols-4" : "",
  ].filter(Boolean).join(" ");
  const grid = el("div", gridCls, ariaLabel ? { role: "region", "aria-label": ariaLabel } : null);
  grid.style.setProperty("--kpi-rows", String(rows));
  grid.style.setProperty("--kpi-cols", String(cols));
  const footerList = Array.isArray(footer) ? footer.filter(Boolean) : footer ? [footer] : [];
  if (footerList.length) {
    host.classList.add("obs-view--with-footer");
    grid.classList.add("kpi-grid-canvas--with-footer");
    if (footerList.length > 1) host.classList.add("obs-view--stacked-bands");
  }

  const supportsPopover = typeof HTMLElement !== "undefined" && Object.hasOwn(HTMLElement.prototype, "popover");

  (cards || []).forEach((card) => {
    const art = el("article", "kpi-card");
    const h3 = el("h3", "kpi-label");
    appendSafeInlineText(h3, card.label || "");
    appendSourceMeta(h3, card.source);

    if (card.badge || card.info) {
      const labelRow = el("div", "kpi-label-row");
      labelRow.appendChild(h3);
      if (card.badge) {
        const badgeCls = card.badgeTone === "estimate" ? "kpi-badge kpi-badge--estimate" : "kpi-badge";
        const bSpan = el("span", badgeCls);
        bSpan.textContent = String(card.badge);
        labelRow.appendChild(bSpan);
      }
      if (card.info && card.info.text) {
        const popId = `kpi-info-pop-${++_kpiInfoSeq}`;
        const btnAttrs = {
          type: "button",
          "aria-label": card.info.ariaLabel || "Cómo se calcula esta cifra y su horquilla",
          "aria-expanded": "false",
        };
        if (supportsPopover) btnAttrs.popovertarget = popId;
        const infoBtn = el("button", "kpi-info-btn", btnAttrs);
        infoBtn.textContent = "i";

        const popAttrs = { id: popId, role: "region", "aria-label": card.info.title || "Detalle metodológico" };
        if (supportsPopover) popAttrs.popover = "auto";
        const popEl = el("div", "kpi-info-popover", popAttrs);
        if (!supportsPopover) popEl.hidden = true;

        if (card.info.title) {
          const pt = el("div", "kpi-info-popover-title");
          pt.textContent = String(card.info.title);
          popEl.appendChild(pt);
        }
        if (card.info.range) {
          const pr = el("div", "kpi-info-popover-range");
          pr.textContent = String(card.info.range);
          popEl.appendChild(pr);
        }
        const pb = el("p", "kpi-info-popover-body");
        appendSafeInlineText(pb, card.info.text);
        popEl.appendChild(pb);

        if (supportsPopover) {
          popEl.addEventListener("toggle", (ev) => {
            infoBtn.setAttribute("aria-expanded", String(ev.newState === "open"));
          });
        } else {
          infoBtn.addEventListener("click", () => {
            const nextOpen = popEl.hidden;
            popEl.hidden = !nextOpen;
            infoBtn.setAttribute("aria-expanded", String(nextOpen));
          });
        }
        labelRow.append(infoBtn, popEl);
      }
      art.appendChild(labelRow);
    } else {
      art.appendChild(h3);
    }

    const tone = normalizeTone(card.tone);

    if (card.type === "dual") {
      if (card.emptyMessage) {
        const msg = el("div", "kpi-scope-den");
        msg.textContent = card.emptyMessage;
        art.appendChild(msg);
      } else {
        const ul = el("ul", "kpi-dual", { role: "list" });
        for (const sc of card.scopes || []) {
          const li = el("li", "kpi-scope");
          const sNm = el("span", "kpi-scope-name");
          sNm.textContent = sc.name || "";
          const sVal = el("strong", `kpi-scope-val kpi-scope-val--${tone}`);
          sVal.textContent = String(sc.value ?? "—");
          li.append(sNm, sVal);
          if (sc.denominator) {
            const sDen = el("span", "kpi-scope-den");
            sDen.textContent = sc.denominator;
            li.appendChild(sDen);
          }
          if (sc.rank) {
            const sRank = el("span", "kpi-scope-rank");
            sRank.textContent = sc.rank;
            li.appendChild(sRank);
          }
          if (sc.stats?.length) {
            li.appendChild(buildStatsList(sc.stats, sc.compactStats ? "kpi-stats--scope" : ""));
          }
          ul.appendChild(li);
        }
        art.appendChild(ul);
      }
    } else {
      const vDiv = el("div", `kpi-value kpi-value--${tone}`);
      vDiv.appendChild(document.createTextNode(String(card.value ?? "—")));
      if (card.suffix) {
        vDiv.appendChild(document.createTextNode(" "));
        const sp = el("span", "kpi-pct");
        sp.textContent = card.suffix;
        vDiv.appendChild(sp);
      }
      art.appendChild(vDiv);
      if (card.stats?.length) {
        art.appendChild(buildStatsList(card.stats));
      }
    }
    grid.appendChild(art);
  });

  host.appendChild(grid);
  for (const footNode of footerList) {
    const band = el("div", "kpi-footer-band");
    band.appendChild(footNode);
    host.appendChild(band);
  }
  return host;
}

/**
 * Unified subgrid KPI strip (`cols` columns) sharing `.kpi-card` typography,
 * semantic tones (`blue` / `teal` / `green`), and `deltaClass(diff, goodWhenPositive)`.
 */
export function kpiGrid({ data = null, cols = 3, cards = null, diffEmptyLabel = "Sin edición previa" } = {}) {
  const rows = data || [];
  const grid = el("div", `kpi-strip kpi-strip-cols-${cols}`);

  const items = cards
    ? cards.map((c) => {
        const r = rows[0] || {};
        return {
          title: c.title || c.label || "",
          subtitle: c.subtitleField ? r[c.subtitleField] : (c.subtitle || c.sub || ""),
          score: r[c.field],
          decimals: c.decimals,
          scale: c.scale,
          unit: c.unit,
          format: c.format,
          tone: c.tone,
          diff: c.diffField ? r[c.diffField] : null,
          diffUnit: c.diffUnit || "",
          diffLabel: c.diffLabelField ? r[c.diffLabelField] : (c.diffLabel || ""),
          diffEmptyLabel: c.diffEmptyLabel ?? diffEmptyLabel,
          goodWhenPositive: c.goodWhenPositive !== false,
          ratings: c.sampleField ? r[c.sampleField] : null,
          ratingsLabel: c.sampleLabel || "",
        };
      })
    : rows.map((r) => ({ ...r, goodWhenPositive: r.goodWhenPositive !== false }));

  const hasAnySub = items.some((it) => Boolean(it.subtitle));
  const hasDiffSlot = cards ? cards.some((c) => Boolean(c.diffField)) : items.some((it) => "diff" in it);
  const hasAnySample = items.some((it) => it.ratings !== null && it.ratings !== undefined);
  grid.style.setProperty("--kpi-rows", String(2 + Number(hasAnySub) + Number(hasDiffSlot) + Number(hasAnySample)));

  for (const item of items) {
    const card = el("article", "kpi-card kpi-strip-card");
    const val = item.score;
    let valHtml = "—";
    if (val !== null && val !== undefined && !Number.isNaN(Number(val))) {
      if (item.format) {
        const unitSuffix = item.unit ? ` <span class="kpi-unit">${escapeHtml(item.unit)}</span>` : "";
        valHtml = `${escapeHtml(formatValue(val, item.format))}${unitSuffix}`;
      } else {
        const num = fmtDec(Number(val), item.decimals ?? 0);
        valHtml = `${escapeHtml(num)}${item.scale ? ` <span class="kpi-scale">/ ${escapeHtml(item.scale)}</span>` : item.unit ? ` <span class="kpi-unit">${escapeHtml(item.unit)}</span>` : ""}`;
      }
    }
    const diff = item.diff;
    let diffHtml = "";
    if (diff !== null && diff !== undefined && !Number.isNaN(Number(diff))) {
      const d = Number(diff);
      const cls = deltaClass(d, item.goodWhenPositive !== false);
      const sign = d > 0 ? "+" : d < 0 ? "\u2212" : "";
      const dStr = fmtDec(Math.abs(d), item.decimals ?? 1);
      diffHtml = `<span class="kpi-diff${cls ? ` ${cls}` : ""}">${sign}${escapeHtml(dStr)}${item.diffUnit ? ` ${escapeHtml(item.diffUnit)}` : ""}</span> ${escapeHtml(item.diffLabel || "")}`;
    }
    const tone = normalizeTone(item.tone);
    const subEl = hasAnySub
      ? `<p class="kpi-subtitle"${item.subtitle ? "" : ' aria-hidden="true"'}>${escapeHtml(item.subtitle || "")}</p>`
      : "";
    const emptyDeltaText = item.diffEmptyLabel ?? diffEmptyLabel;
    const deltaEl = hasDiffSlot
      ? diffHtml
        ? `<div class="kpi-delta">${diffHtml}</div>`
        : emptyDeltaText
          ? `<div class="kpi-delta is-empty">${escapeHtml(emptyDeltaText)}</div>`
          : `<div class="kpi-delta" aria-hidden="true"></div>`
      : "";
    const hasSample = item.ratings !== null && item.ratings !== undefined;
    const sampleEl = hasAnySample
      ? `<div class="kpi-sample"${hasSample ? "" : ' aria-hidden="true"'}>${hasSample ? `${escapeHtml(formatValue(item.ratings, "int"))} ${escapeHtml(item.ratingsLabel || "")}` : ""}</div>`
      : "";

    card.innerHTML = `<div class="kpi-title kpi-label">${escapeHtml(item.title)}</div>${subEl}<div class="kpi-strip-value kpi-value--${tone}">${valHtml}</div>${deltaEl}${sampleEl}`;
    grid.appendChild(card);
  }
  return grid;
}

/**
 * Shared HTML KPI cell renderer used by `maps.js` detail drawers.
 */
export function renderKpiCellHtml({ label, source, value, unit = "", valueHtml = null, lines = [], tone = "blue", headingTag = "h3" } = {}) {
  const sourceMeta = formatSourceMeta(source);
  const metaTag = sourceMeta ? ` <span>${escapeHtml(sourceMeta)}</span>` : "";
  const renderedVal = valueHtml !== null && valueHtml !== undefined
    ? valueHtml
    : `${escapeHtml(String(value ?? "—"))}${unit ? ` <span class="kpi-unit">${escapeHtml(unit)}</span>` : ""}`;
  const safeTone = normalizeTone(tone);
  return `
    <article class="kpi-card">
      <${headingTag} class="kpi-label">${escapeHtml(label)}${metaTag}</${headingTag}>
      <div class="kpi-value kpi-value--${safeTone}">${renderedVal}</div>
      ${lines.length ? `
        <ul class="kpi-stats" role="list">
          ${lines.map(([valText, lblText, cls = ""]) => `
            <li><strong${cls ? ` class="${cls}"` : ""}>${escapeHtml(valText)}</strong><span>${escapeHtml(lblText)}</span></li>
          `).join("")}
        </ul>
      ` : ""}
    </article>
  `;
}
