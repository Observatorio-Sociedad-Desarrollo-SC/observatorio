/**
 * Declarative cards, responsive tables, ranked heatmaps, calendar heatmaps,
 * and virtualized feedback explorer.
 */

import { MONTH_SHORT_ES } from "./stats.26cf804d.js";
import { bindTooltipEvents, createChartTooltip, resolveToneColor } from "./svg-core.7fbae578.js";
import { multiSelect } from "./ui.0c03e468.js";
import { PRIMARY_COLOR, SANTACRUZ_PALETTE, escapeHtml, formatValue, isItemActive, mixOklab, resolveNote } from "./theme.5f229fee.js";

const ROW_WEIGHT_CLASSES = {
  tall: "grid-row-tall",
  compact: "grid-row-compact",
  auto: "grid-row-auto",
};

export function emptyStateCard({ title = "Sin datos", subtitle = "", message = "" } = {}) {
  const card = document.createElement("article");
  card.className = "card empty-state";
  card.innerHTML = `
    <header class="card-header">
      <h3 class="block-title">${escapeHtml(title)}</h3>
      ${subtitle ? `<p class="block-sub card-subtitle">${escapeHtml(subtitle)}</p>` : ""}
    </header>
    <p class="empty-note">${escapeHtml(message)}</p>`;
  return card;
}

export async function cardGrid(cards = [], { cols = 2, proportions = null, rowWeight = null } = {}) {
  const resolved = await Promise.all(cards);
  const grid = document.createElement("div");
  const classes = ["grid", `grid-cols-${cols}`];
  if (Array.isArray(proportions) && proportions.length > 0) {
    classes.push("grid-weighted");
    grid.style.setProperty("--grid-cols", proportions.map((n) => `minmax(0, ${Number(n) || 1}fr)`).join(" "));
  }
  if (rowWeight && ROW_WEIGHT_CLASSES[rowWeight]) {
    classes.push(ROW_WEIGHT_CLASSES[rowWeight]);
  }
  grid.className = classes.join(" ");
  for (const node of resolved) if (node) grid.appendChild(node);
  return grid;
}

const NUMERIC_FORMATS = new Set(["eur", "eur0", "eur1", "eurCompact", "int", "pct", "dec1", "dec2", "num"]);

export function tableCard({
  data = null,
  title = null,
  subtitle = null,
  note = null,
  columns = [],
  activeItems = null,
  activeKey = null,
  compact = false,
  groupKey = null,
  footerRow = null,
  tooltip = null,
  emptyMessage = "Sin registros",
} = {}) {
  const rows = data || [];
  const footerNote = resolveNote({ note, rows });
  const cols = columns.length > 0 ? columns : (rows[0] ? Object.keys(rows[0]).map((k) => ({ key: k, label: k })) : []);

  if (!rows || rows.length === 0) {
    return emptyStateCard({ title: title || "Tabla", subtitle: subtitle || "", message: emptyMessage });
  }

  const isNumericCol = (c) => c.align === "right" || NUMERIC_FORMATS.has(c.format);
  const colClasses = (c) => {
    const cls = [];
    if (isNumericCol(c)) cls.push("is-num");
    if (c.tone && ["green", "teal", "blue", "muted"].includes(c.tone)) cls.push(`is-tone-${c.tone}`);
    if (c.emphasis) cls.push("is-emphasis");
    return cls.length ? ` class="${cls.join(" ")}"` : "";
  };
  const headHtml = cols
    .map((c) => {
      const cls = isNumericCol(c) ? ' class="is-num"' : "";
      const wStyle = c.width ? ` style="width:${escapeHtml(c.width)}"` : "";
      return `<th scope="col"${cls}${wStyle}>${escapeHtml(c.label)}</th>`;
    })
    .join("");
  const hasRowTip = typeof tooltip === "function";
  const bodyHtml = rows
    .map((r, idx) => {
      const rowClasses = [];
      if (activeItems !== null && !isItemActive(r, activeItems, activeKey)) rowClasses.push("is-dimmed");
      if (hasRowTip) rowClasses.push("is-interactive");
      if (groupKey && idx > 0 && r[groupKey] !== rows[idx - 1][groupKey]) rowClasses.push("has-group-sep");
      const trAttr = [
        rowClasses.length ? ` class="${rowClasses.join(" ")}"` : "",
        hasRowTip ? ` tabindex="0" data-row-idx="${idx}"` : "",
      ].join("");
      const tds = cols
        .map((c) => {
          const raw = r[c.key];
          const txt = c.format ? escapeHtml(formatValue(raw, c.format)) : escapeHtml(raw ?? "—");
          const clsAttr = colClasses(c);
          if (c.strong) {
            const badgeTxt = c.badgeKey && r[c.badgeKey] ? String(r[c.badgeKey]) : "";
            const badgeHtml = badgeTxt ? ` <span class="data-table-badge">${escapeHtml(badgeTxt)}</span>` : "";
            const titleAttr = c.titleKey && r[c.titleKey] ? ` title="${escapeHtml(r[c.titleKey])}"` : "";
            return `<th scope="row"${clsAttr}${titleAttr}><span class="data-table-row-label">${txt}${badgeHtml}</span></th>`;
          }
          return `<td${clsAttr} data-label="${escapeHtml(c.label)}">${txt}</td>`;
        })
        .join("");
      return `<tr${trAttr}>${tds}</tr>`;
    })
    .join("");

  let tfootHtml = "";
  if (footerRow && typeof footerRow === "object") {
    const fCells = cols
      .map((c) => {
        const raw = footerRow[c.key];
        const hasVal = raw !== undefined && raw !== null && raw !== "";
        const txt = hasVal ? (c.format ? escapeHtml(formatValue(raw, c.format)) : escapeHtml(raw)) : "";
        const clsAttr = colClasses(c);
        return c.strong
          ? `<th scope="row"${clsAttr}>${txt}</th>`
          : `<td${clsAttr}>${txt}</td>`;
      })
      .join("");
    tfootHtml = `<tfoot><tr class="data-table-total">${fCells}</tr></tfoot>`;
  }

  const wrapCls = compact ? "table-wrapper is-compact" : "table-wrapper";
  const tblCls = compact ? "data-table is-compact" : "data-table";
  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `
    <header class="card-header">
      ${title ? `<h3>${escapeHtml(title)}</h3>` : ""}
      ${subtitle ? `<p class="card-subtitle">${escapeHtml(subtitle)}</p>` : ""}
    </header>
    <div tabindex="0" role="region" aria-label="${escapeHtml(title || "Tabla de datos")}" class="${wrapCls}">
      <table class="${tblCls}">
        <caption class="visually-hidden">${escapeHtml(title || "Tabla de datos")}</caption>
        <thead><tr>${headHtml}</tr></thead>
        <tbody>${bodyHtml}</tbody>
        ${tfootHtml}
      </table>
    </div>
    ${footerNote ? `<footer class="card-note">${escapeHtml(footerNote)}</footer>` : ""}`;

  if (hasRowTip) {
    const tipCtrl = createChartTooltip(card);
    const trNodes = Array.from(card.querySelectorAll("tbody tr[data-row-idx]"));
    const hideTip = () => {
      for (const n of trNodes) n.classList.remove("is-active");
      tipCtrl.hide();
    };
    trNodes.forEach((trEl, idx) => {
      const rowData = rows[idx];
      const spec = tooltip(rowData);
      if (!spec || !Array.isArray(spec.rows) || !spec.rows.length) {
        trEl.classList.remove("is-interactive");
        trEl.removeAttribute("tabindex");
        return;
      }
      const showTip = () => {
        for (const n of trNodes) n.classList.toggle("is-active", n === trEl);
        const accent = resolveToneColor(card, spec.tone || "blue");
        const resolvedRows = spec.rows
          .filter((item) => item && item.label && item.value !== undefined && item.value !== null && item.value !== "")
          .map((item) => ({
            color: item.color ?? (item.dot ? resolveToneColor(card, item.tone || spec.tone || "blue") : null),
            label: String(item.label),
            value: String(item.value),
            sub: item.sub ? String(item.sub) : "",
            isSub: Boolean(item.isSub),
            section: Boolean(item.section),
            deltaClass: item.deltaClass || "",
          }));
        tipCtrl.show({
          head: String(spec.head || ""),
          tag: spec.tag ? String(spec.tag) : "",
          rows: resolvedRows,
          accent,
          anchorEl: trEl,
          placement: "vertical",
          preferBelow: idx === 0,
        });
      };
      bindTooltipEvents(trEl, showTip, hideTip);
    });
  }
  return card;
}

export function rankedList({
  data = null,
  title = null,
  subtitle = null,
  note = null,
  totalLabel = null,
  labelKey = "label",
  rankHeaders = ["1ª", "2ª", "3ª"],
  rankKeys = ["c1", "c2", "c3"],
  rankColumns = null,
  scoreKey = "score",
  itemHeader = "Elemento",
  scoreHeader = "Índice Borda",
  cellFormat = "int",
  scoreDecimals = 0,
  emptyMessage = null,
} = {}) {
  const cols = Array.isArray(rankColumns) && rankColumns.length > 0
    ? rankColumns
    : rankKeys.map((key, i) => ({ key, label: rankHeaders[i] ?? `${i + 1}ª` }));
  const rows = data || [];
  if (!rows || rows.length === 0) {
    return emptyStateCard({
      title: title || "Ranking",
      subtitle: subtitle || "",
      message: emptyMessage || "No se encontraron registros para los filtros seleccionados.",
    });
  }
  const footerNote = resolveNote({ note, rows, totalLabel });
  const maxByCol = cols.map((col) => Math.max(1, ...rows.map((r) => Number(r[col.key] || 0))));
  const cellBg = (val, max) => {
    const ratio = Math.min(1, Math.max(0, Number(val || 0) / max));
    if (ratio <= 0) return SANTACRUZ_PALETTE.surface;
    return mixOklab(SANTACRUZ_PALETTE.surface, PRIMARY_COLOR, 0.12 + ratio * 0.72);
  };
  const cellFg = (val, max) => ((Number(val || 0) / max) > 0.52 ? SANTACRUZ_PALETTE.surface : SANTACRUZ_PALETTE.black);

  const fmtCell = (val) => {
    const n = Number(val || 0);
    if (cellFormat === "pct") return `${n.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
    return formatValue(n, "int");
  };
  const fmtScore = (val) => {
    const n = Number(val || 0);
    return scoreDecimals > 0
      ? n.toLocaleString("es-ES", { minimumFractionDigits: scoreDecimals, maximumFractionDigits: scoreDecimals })
      : formatValue(n, "int");
  };

  const headCols = cols.map((c) => `<span>${escapeHtml(c.label)}</span>`).join("");
  const rowsHtml = rows
    .map((r, i) => {
      const cells = cols
        .map((c, j) => {
          const val = Number(r[c.key] || 0);
          return `<span class="ranked-cell" style="--cell-bg:${cellBg(val, maxByCol[j])};--cell-fg:${cellFg(val, maxByCol[j])}">${escapeHtml(fmtCell(val))}</span>`;
        })
        .join("");
      return `
        <li class="ranked-row">
          <span class="ranked-pos">${i + 1}</span>
          <span class="ranked-label-wrap"><span class="ranked-name">${escapeHtml(r[labelKey] || "")}</span><span class="ranked-leader" aria-hidden="true"></span></span>
          ${cells}
          <span class="ranked-score">${escapeHtml(fmtScore(r[scoreKey]))}</span>
        </li>`;
    })
    .join("");

  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `
    <header class="card-header">
      ${title ? `<h3>${escapeHtml(title)}</h3>` : ""}
      ${subtitle ? `<p class="card-subtitle">${escapeHtml(subtitle)}</p>` : ""}
    </header>
    <div class="ranked-wrap" style="--rank-cols:${cols.length}">
      <div class="ranked-head"><span>#</span><span>${escapeHtml(itemHeader)}</span>${headCols}<span>${escapeHtml(scoreHeader)}</span></div>
      <ol class="ranked-list" role="list">${rowsHtml}</ol>
    </div>
    ${footerNote ? `<footer class="card-note">${escapeHtml(footerNote)}</footer>` : ""}`;
  return card;
}

const FEEDBACK_BATCH_SIZE = 40;
const NULL_RATING_ID = "__NULL__";

export function feedbackExplorer({
  data = null,
  title = null,
  subtitle = null,
  placeholder = "Buscar…",
  categoryKey = "category",
  categoryAllLabel = "Todas las temáticas",
  ratingAllLabel = "Todas las valoraciones",
  ratingKey = "rating",
  ratingScale = null,
  textKey = "text",
  questionKey = "question",
  tagKeys = [],
  state = null,
} = {}) {
  const rows = data || [];
  if (!rows || rows.length === 0) {
    return emptyStateCard({
      title: title || "Comentarios",
      subtitle: subtitle || "",
      message: "No hay respuestas abiertas registradas para esta selección.",
    });
  }

  const ratingCounts = new Map();
  const indexed = rows.map((r) => {
    const rawRating = r[ratingKey];
    const hasRating = rawRating !== null && rawRating !== undefined && rawRating !== "" && !Number.isNaN(Number(rawRating));
    const ratingId = hasRating ? String(Number(rawRating)) : NULL_RATING_ID;
    ratingCounts.set(ratingId, (ratingCounts.get(ratingId) || 0) + 1);
    return {
      row: r,
      cat: r[categoryKey] || "",
      ratingId,
      haystack: `${r[textKey] || ""} ${r[questionKey] || ""}`.toLowerCase(),
    };
  });

  const categories = Array.from(new Set(indexed.map((it) => it.cat).filter(Boolean))).sort();
  const numericRatingIds = ratingScale
    ? Array.from({ length: Number(ratingScale) }, (_, i) => String(i + 1))
    : Array.from(ratingCounts.keys()).filter((k) => k !== NULL_RATING_ID).sort((a, b) => Number(a) - Number(b));
  const ratingOptions = numericRatingIds.map((id) => ({
    id,
    name: `Valoración ${id}${ratingScale ? `/${ratingScale}` : ""}`,
    tag: ratingCounts.get(id) || 0,
  }));
  if (ratingCounts.has(NULL_RATING_ID)) {
    ratingOptions.push({ id: NULL_RATING_ID, name: "Sin valoración", tag: ratingCounts.get(NULL_RATING_ID) });
  }

  const savedRatings = state && Array.isArray(state.ratings) ? state.ratings : null;
  const ratingControl = multiSelect({ options: ratingOptions, allLabel: ratingAllLabel, initialValues: savedRatings });

  const card = document.createElement("article");
  card.className = "card feedback-explorer";
  card.innerHTML = `
    <header class="card-header">
      ${title ? `<h3>${escapeHtml(title)}</h3>` : ""}
      ${subtitle ? `<p class="card-subtitle">${escapeHtml(subtitle)}</p>` : ""}
    </header>
    <div class="explorer-controls">
      <label class="filter-control"><select class="exp-cat" aria-label="Categoría"><option value="">${escapeHtml(categoryAllLabel)}</option>${categories.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("")}</select></label>
      <input type="search" class="exp-q" placeholder="${escapeHtml(placeholder)}" aria-label="Buscar registros">
      <span class="exp-count"></span>
    </div>
    <div class="explorer-list"></div>`;

  const controlsEl = card.querySelector(".explorer-controls");
  const selCat = card.querySelector(".exp-cat");
  const inpQ = card.querySelector(".exp-q");
  const countEl = card.querySelector(".exp-count");
  const listEl = card.querySelector(".explorer-list");
  controlsEl.insertBefore(ratingControl, inpQ);

  if (state && typeof state === "object") {
    if (state.category && categories.includes(state.category)) selCat.value = state.category;
    if (typeof state.query === "string" && state.query) inpQ.value = state.query;
  }

  const buildItemNode = (r, deferRender) => {
    const item = document.createElement("div");
    item.className = deferRender ? "explorer-item is-deferred" : "explorer-item";
    const tags = tagKeys
      .flatMap((k) => {
        const v = r[k];
        return v && typeof v !== "string" && typeof v[Symbol.iterator] === "function" ? Array.from(v) : [v];
      })
      .filter((v) => v && v !== "Sin dato")
      .map((v) => `<span class="tag">${escapeHtml(v)}</span>`)
      .join("");
    const hasRating = r[ratingKey] !== null && r[ratingKey] !== undefined && r[ratingKey] !== "";
    item.innerHTML = `
      <div class="explorer-meta"><strong>${escapeHtml(r[categoryKey] || "")}</strong>${hasRating ? `<span>Nota ${escapeHtml(r[ratingKey])}${ratingScale ? `/${escapeHtml(ratingScale)}` : ""}</span>` : ""}${tags}</div>
      <p>${escapeHtml(r[textKey] || "")}</p>`;
    return item;
  };

  let currentFiltered = [];
  let renderedCount = 0;
  let observer = null;
  let sentinel = null;

  const disconnectObserver = () => {
    if (observer) { observer.disconnect(); observer = null; }
    if (sentinel) { sentinel.remove(); sentinel = null; }
  };

  const appendNextBatch = () => {
    if (renderedCount >= currentFiltered.length) {
      disconnectObserver();
      return;
    }
    const start = renderedCount;
    const end = Math.min(currentFiltered.length, start + FEEDBACK_BATCH_SIZE);
    const frag = document.createDocumentFragment();
    for (let i = start; i < end; i++) {
      frag.appendChild(buildItemNode(currentFiltered[i].row, i >= FEEDBACK_BATCH_SIZE));
    }
    renderedCount = end;
    if (sentinel && sentinel.parentNode === listEl) listEl.insertBefore(frag, sentinel);
    else listEl.appendChild(frag);
    if (renderedCount >= currentFiltered.length) disconnectObserver();
  };

  const renderList = () => {
    disconnectObserver();
    const cat = selCat.value;
    const ratingVal = ratingControl.value;
    const selectedRatings = ratingVal.isAll ? null : new Set(ratingVal.values);
    const q = inpQ.value.trim().toLowerCase();
    if (state && typeof state === "object") {
      state.category = cat;
      state.ratings = ratingVal.isAll ? null : [...ratingVal.values];
      state.query = inpQ.value;
    }

    currentFiltered = indexed.filter((it) =>
      (!cat || it.cat === cat) &&
      (!selectedRatings || selectedRatings.has(it.ratingId)) &&
      (!q || it.haystack.includes(q))
    );
    renderedCount = 0;
    listEl.scrollTop = 0;
    countEl.textContent = `${currentFiltered.length.toLocaleString("es-ES")} comentarios`;

    if (currentFiltered.length === 0) {
      listEl.innerHTML = '<p class="empty-note">Sin coincidencias.</p>';
      return;
    }

    listEl.replaceChildren();
    if (typeof IntersectionObserver !== "undefined" && currentFiltered.length > FEEDBACK_BATCH_SIZE) {
      sentinel = document.createElement("div");
      sentinel.className = "explorer-sentinel";
      sentinel.setAttribute("aria-hidden", "true");
      listEl.appendChild(sentinel);
      appendNextBatch();
      observer = new IntersectionObserver(
        (entries) => { if (entries.some((e) => e.isIntersecting)) appendNextBatch(); },
        { root: listEl, rootMargin: "240px 0px" }
      );
      observer.observe(sentinel);
    } else {
      while (renderedCount < currentFiltered.length) appendNextBatch();
    }
  };

  let searchTimer = 0;
  selCat.addEventListener("change", renderList);
  ratingControl.addEventListener("input", renderList);
  inpQ.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderList, 120);
  });
  renderList();
  return card;
}

const WEEKDAY_INITIAL_ES = ["L", "M", "X", "J", "V", "S", "D"];

/**
 * Pure-DOM responsive calendar heatmap card grouped by month (`YYYY-MM-DD` -> intensity).
 */
export function calendarHeatmapCard({
  data = null,
  dateKey = "fecha",
  valueKey = "valor",
  detailKey = null,
  detailLabel = "",
  valueLabel = "registros",
  title = null,
  subtitle = null,
  note = null,
  emptyMessage = "Sin registros diarios para este periodo.",
} = {}) {
  const rows = (data || []).filter((r) => r && typeof r[dateKey] === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r[dateKey]));
  if (rows.length === 0) {
    return emptyStateCard({ title: title || "Calendario", subtitle: subtitle || "", message: emptyMessage });
  }

  const byDate = new Map();
  let maxVal = 0;
  const monthKeys = new Set();
  for (const r of rows) {
    const d = r[dateKey];
    const v = Math.max(0, Number(r[valueKey]) || 0);
    if (v > maxVal) maxVal = v;
    byDate.set(d, { val: v, detail: detailKey ? r[detailKey] : null, raw: r });
    monthKeys.add(d.slice(0, 7));
  }
  const sortedMonths = [...monthKeys].sort();
  const safeMax = Math.max(1, maxVal);
  const footerNote = resolveNote({ note, rows });

  const monthsHtml = sortedMonths
    .map((ym) => {
      const yr = Number(ym.slice(0, 4));
      const mo = Number(ym.slice(5, 7));
      const firstDay = new Date(Date.UTC(yr, mo - 1, 1));
      const daysInMonth = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
      const startOffset = (firstDay.getUTCDay() + 6) % 7; // Monday = 0

      let cells = "";
      for (let i = 0; i < startOffset; i++) {
        cells += '<span class="cal-cell is-pad" aria-hidden="true"></span>';
      }
      for (let day = 1; day <= daysInMonth; day++) {
        const iso = `${ym}-${String(day).padStart(2, "0")}`;
        const entry = byDate.get(iso);
        const v = entry ? entry.val : 0;
        const ratio = v > 0 ? 0.22 + 0.78 * (v / safeMax) : 0;
        const bg = v > 0 ? mixOklab("var(--subtle)", PRIMARY_COLOR, ratio) : "";
        const fg = v > 0 && ratio > 0.56 ? "var(--surface)" : "";
        const style = bg ? ` style="background:${bg}${fg ? `;color:${fg}` : ""}"` : "";
        const detailNum =
          entry && entry.detail !== null && entry.detail !== undefined && Number(entry.detail) > 0
            ? formatValue(entry.detail, "int")
            : "";
        const ariaTip = `${day} ${MONTH_SHORT_ES[mo - 1]} ${yr}: ${formatValue(v, "int")} ${valueLabel}${detailNum ? ` · ${detailNum} ${detailLabel}` : ""}`;
        const dataAttrs = v > 0
          ? ` tabindex="0" data-tip-head="${escapeHtml(`${day} ${MONTH_SHORT_ES[mo - 1]} ${yr}`)}" data-tip-val="${escapeHtml(formatValue(v, "int"))}"${detailNum ? ` data-tip-detail="${escapeHtml(detailNum)}"` : ""}`
          : "";
        cells += `<span class="cal-cell${v > 0 ? " has-val" : ""}"${style}${dataAttrs} aria-label="${escapeHtml(ariaTip)}">${day}</span>`;
      }
      const wHead = WEEKDAY_INITIAL_ES.map((w) => `<span class="cal-wday" aria-hidden="true">${w}</span>`).join("");
      return `
        <section class="cal-month">
          <h4 class="cal-month-title">${MONTH_SHORT_ES[mo - 1]} ${yr}</h4>
          <div class="cal-grid">${wHead}${cells}</div>
        </section>`;
    })
    .join("");

  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `
    <header class="card-header">
      ${title ? `<h3>${escapeHtml(title)}</h3>` : ""}
      ${subtitle ? `<p class="card-subtitle">${escapeHtml(subtitle)}</p>` : ""}
    </header>
    <div class="cal-heatmap">${monthsHtml}</div>
    ${footerNote ? `<footer class="card-note">${escapeHtml(footerNote)}</footer>` : ""}`;
  const tooltip = createChartTooltip(card);
  const valRowLabel = valueLabel ? valueLabel.charAt(0).toUpperCase() + valueLabel.slice(1) : "Registros";
  const detRowLabel = detailLabel ? detailLabel.charAt(0).toUpperCase() + detailLabel.slice(1) : "Detalle";
  for (const cell of card.querySelectorAll(".cal-cell.has-val")) {
    const show = (ev = null) => {
      const rows = [{ color: PRIMARY_COLOR, label: valRowLabel, value: cell.dataset.tipVal || "0" }];
      if (cell.dataset.tipDetail) rows.push({ label: detRowLabel, value: cell.dataset.tipDetail, isSub: true });
      const posOpts = ev && typeof ev.clientX === "number"
        ? { clientX: ev.clientX, clientY: ev.clientY }
        : { anchorEl: cell, placement: "vertical" };
      tooltip.show({ head: cell.dataset.tipHead || "", rows, accent: PRIMARY_COLOR, ...posOpts });
    };
    cell.addEventListener("pointerenter", show);
    cell.addEventListener("pointermove", show);
    cell.addEventListener("pointerleave", () => tooltip.hide());
    cell.addEventListener("focus", () => show());
    cell.addEventListener("blur", () => tooltip.hide());
  }
  return card;
}
