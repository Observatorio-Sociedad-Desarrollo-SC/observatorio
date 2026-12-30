/**
 * Generic editorial container and unified 4-column methodology sheet.
 */

import { appendSafeInlineText, el } from "./dom.515bfffe.js";
import { buildObsView } from "./svg-core.dc0efe3d.js";

function safeExternalUrl(rawUrl) {
  const s = String(rawUrl || "").trim();
  return /^https?:\/\//i.test(s) ? s : "";
}

function defaultUrlLabel(url) {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return "Ver fuente";
  }
}

function renderEditorialSourcesGrid(sources, { caption = "" } = {}) {
  const list = (sources || []).filter(Boolean);
  const cols = list.length <= 3 ? Math.max(1, list.length) : list.length === 4 ? 2 : list.length === 8 ? 4 : 3;
  const hasPeriod = list.some((row) => Boolean(row.periodLabel || row.periodDetail || row.period));
  const grid = el("div", "sources-grid", {
    role: "list",
    "aria-label": caption || "Fuentes oficiales",
    "data-count": String(list.length),
  });
  grid.style.setProperty("--src-cols", String(cols));
  grid.style.setProperty("--src-rows", hasPeriod ? "6" : "5");

  for (const row of list) {
    const href = safeExternalUrl(row.url);
    const item = el("article", href ? "source-item is-linked" : "source-item", { role: "listitem" });

    const eyebrow = el("p", "source-eyebrow");
    eyebrow.textContent = String(row.entity || "");
    item.appendChild(eyebrow);

    const heading = el("h3", "source-name");
    if (row.name) {
      heading.appendChild(document.createTextNode(String(row.name)));
      if (row.acronym) {
        heading.appendChild(document.createTextNode(" "));
        const acr = el("span", "source-acronym", { translate: "no" });
        acr.textContent = String(row.acronym);
        heading.appendChild(acr);
      }
    } else if (row.org) {
      appendSafeInlineText(heading, row.org);
    }
    item.appendChild(heading);

    const op = el("p", "source-operation");
    appendSafeInlineText(op, row.operation || "");
    item.appendChild(op);

    const desc = el("p", "source-desc");
    appendSafeInlineText(desc, row.variables || "");
    item.appendChild(desc);

    if (hasPeriod) {
      const period = el("p", "source-period");
      if (row.periodLabel || row.periodDetail) {
        if (row.periodLabel) {
          const st = document.createElement("strong");
          st.textContent = String(row.periodLabel);
          period.appendChild(st);
        }
        if (row.periodDetail) {
          const det = el("span", "source-period-detail");
          det.textContent = String(row.periodDetail);
          period.appendChild(det);
        }
      } else {
        appendSafeInlineText(period, row.period || "");
      }
      item.appendChild(period);
    }

    const actionWrap = el("div", "source-action");
    if (href) {
      const plainOp = String(row.operation || row.name || "").replace(/<[^>]+>/g, "").trim();
      const labelTxt = String(row.linkLabel || defaultUrlLabel(href));
      const a = el("a", "source-link", {
        href,
        target: "_blank",
        rel: "noopener noreferrer",
        "aria-label": plainOp
          ? `Abrir ${plainOp} (${labelTxt}) en nueva pestaña`
          : `Abrir ${labelTxt} en nueva pestaña`,
      });
      a.appendChild(document.createTextNode(labelTxt));
      const arrow = el("span", "source-link-arrow", { "aria-hidden": "true" });
      arrow.textContent = "↗";
      a.appendChild(arrow);
      actionWrap.appendChild(a);
    }
    item.appendChild(actionWrap);

    grid.appendChild(item);
  }
  return grid;
}

/**
 * Unified official sources editorial sheet (`methodologySheetView`).
 */
export function methodologySheetView({
  caption = "Fuentes oficiales y operaciones estadísticas",
  sourcesTitle = "",
  sources = [],
} = {}) {
  const { host } = buildObsView({ layout: "evenly" });
  const body = el("div", "method-body");
  if (sourcesTitle) {
    const h3 = el("h3", "method-section-title", { id: "titulo-fuentes-oficiales" });
    h3.textContent = sourcesTitle;
    body.appendChild(h3);
  }
  body.appendChild(renderEditorialSourcesGrid(sources, { caption }));
  host.appendChild(body);
  return host;
}

/**
 * Borderless horizontal grid row (`editorialRow`) for composing balanced bands inside `kpiMatrixView`.
 */
export function editorialRow({
  items = [],
  proportions = null,
  maxWidths = null,
  ariaLabel = "",
} = {}) {
  const valid = (items || []).filter(Boolean);
  const rowEl = el("div", "editorial-band-row", ariaLabel ? { role: "region", "aria-label": ariaLabel } : null);
  if (Array.isArray(maxWidths) && maxWidths.length === valid.length) {
    rowEl.style.setProperty(
      "--eb-cols",
      maxWidths.map((w) => `minmax(0, ${String(w)})`).join(" ")
    );
  } else if (Array.isArray(proportions) && proportions.length === valid.length) {
    rowEl.style.setProperty(
      "--eb-cols",
      proportions.map((n) => `minmax(0, ${Number(n) || 1}fr)`).join(" ")
    );
  } else {
    rowEl.style.setProperty("--eb-cols", `repeat(${Math.max(1, valid.length)}, minmax(0, 1fr))`);
  }
  rowEl.append(...valid);
  return rowEl;
}

/**
 * Centered subtle editorial availability / methodology note band (`editorialNoteBanner`).
 */
export function editorialNoteBanner(text = "") {
  const wrap = el("div", "editorial-band-note");
  const p = el("p", "editorial-empty-note");
  appendSafeInlineText(p, String(text || ""));
  wrap.appendChild(p);
  return wrap;
}

/**
 * Borderless multi-row editorial grid view (`editorialGridView`) with `space-evenly` vertical rhythm.
 * Each row accepts `{ proportions, items }`.
 */
export function editorialGridView({
  rows = [],
  reading = [],
  readingLabel = "Claves analíticas",
} = {}) {
  const { host } = buildObsView({ reading, readingLabel, layout: "evenly" });
  host.classList.add("editorial-grid-view");
  for (const rowSpec of rows || []) {
    const items = (Array.isArray(rowSpec?.items) ? rowSpec.items : [rowSpec]).filter(Boolean);
    if (!items.length) continue;
    const rowEl = el("div", "editorial-grid-row");
    if (Array.isArray(rowSpec?.maxWidths) && rowSpec.maxWidths.length === items.length) {
      rowEl.style.setProperty(
        "--eg-cols",
        rowSpec.maxWidths.map((w) => `minmax(0, ${String(w)})`).join(" ")
      );
    } else if (Array.isArray(rowSpec?.proportions) && rowSpec.proportions.length === items.length) {
      rowEl.style.setProperty(
        "--eg-cols",
        rowSpec.proportions.map((n) => `minmax(0, ${Number(n) || 1}fr)`).join(" ")
      );
    } else {
      rowEl.style.setProperty("--eg-cols", `repeat(${items.length}, minmax(0, 1fr))`);
    }
    rowEl.append(...items);
    host.appendChild(rowEl);
  }
  return host;
}

/**
 * Generic editorial container mounting arbitrary cards/grids/charts alongside the standard reading column.
 */
export async function editorialView({
  sections = [],
  reading = [],
  readingLabel = "Claves analíticas",
  layout = "evenly",
} = {}) {
  const { host } = buildObsView({ reading, readingLabel, layout });
  const stage = el("div", "editorial-stage");
  const resolved = await Promise.all(sections || []);
  for (const node of resolved) {
    if (node) stage.appendChild(node);
  }
  host.appendChild(stage);
  return host;
}
