/**
 * Reusable UI controls and layout primitives for Observable Framework dashboards.
 */

import { el } from "./dom.515bfffe.js";
import { escapeHtml, formatValue } from "./theme.5f229fee.js";

export function portalHome({ eyebrow, title, titleAccent, subtitle, sections = [], projects = [] }) {
  const renderCard = (proj, headingTag = "h2") => {
    const art = proj.illustrationSvg ? el("div", { class: "project-art", "aria-hidden": "true" }) : null;
    if (art) art.innerHTML = proj.illustrationSvg;

    const content = el("div", { class: "project-content" }, [
      el(headingTag, { class: "project-title" }, [
        `${proj.title} `,
        el("span", { class: "project-arrow", "aria-hidden": "true" }, "→"),
      ]),
      el("p", { class: "project-desc" }, proj.description || ""),
    ]);

    return el(
      "a",
      { class: proj.featured ? "project-card is-featured" : "project-card", href: proj.href },
      el("article", { class: "project-card-body" }, [art, content])
    );
  };

  const renderGroup = (list, headingTag = "h2") => {
    const featured = list.filter((p) => p.featured);
    const regular = list.filter((p) => !p.featured);
    const nodes = [];
    if (featured.length > 0) {
      nodes.push(
        el(
          "div",
          { class: "project-featured-list" },
          featured.map((proj) => renderCard(proj, headingTag))
        )
      );
    }
    if (regular.length > 0) {
      nodes.push(
        el(
          "div",
          { class: "project-list" },
          regular.map((proj) => renderCard(proj, headingTag))
        )
      );
    }
    return nodes;
  };

  const buildGroupedSections = () => {
    if (projects.length === 0) {
      return [el("p", { class: "empty-note" }, "No hay proyectos disponibles todavía.")];
    }

    const declared = Array.isArray(sections) ? sections : [];
    const groups = [];
    const assigned = new Set();

    for (const sec of declared) {
      const secId = String(sec?.id || "").trim().toLowerCase();
      if (!secId) continue;
      const items = projects.filter((p) => String(p.section || "").trim().toLowerCase() === secId);
      if (items.length === 0) continue;
      for (const item of items) assigned.add(item);
      groups.push({ id: secId, title: sec.title || secId, items });
    }

    const remaining = projects.filter((p) => !assigned.has(p));
    if (remaining.length > 0) {
      const byExtra = new Map();
      for (const item of remaining) {
        const key =
          typeof item.section === "string" && item.section.trim()
            ? item.section.trim().toLowerCase()
            : "";
        if (!byExtra.has(key)) byExtra.set(key, []);
        byExtra.get(key).push(item);
      }
      for (const [key, items] of byExtra.entries()) {
        groups.push({ id: key || "otros", title: key || null, items });
      }
    }

    if (groups.length <= 1) {
      return renderGroup(groups[0]?.items || projects, "h2");
    }

    return groups.map((grp) =>
      el("section", { class: "home-section", "data-section": grp.id }, [
        grp.title ? el("h2", { class: "home-section-title" }, grp.title) : null,
        ...renderGroup(grp.items, grp.title ? "h3" : "h2"),
      ])
    );
  };

  return el("section", { class: "portal-home" }, [
    el("header", { class: "home-heading" }, [
      eyebrow ? el("p", { class: "home-eyebrow" }, eyebrow) : null,
      el("h1", {}, [title, titleAccent ? " " : null, titleAccent ? el("em", {}, titleAccent) : null]),
      subtitle ? el("p", {}, subtitle) : null,
    ]),
    ...buildGroupedSections(),
  ]);
}

let controlSeq = 0;

function nextControlId(prefix = "ctrl") {
  controlSeq += 1;
  return `${prefix}-${controlSeq}`;
}

function buildSelectChildren({ options = [], groups = null, value }) {
  const buildOption = (opt) => {
    const o = typeof opt === "object" && opt !== null
      ? { value: String(opt.value ?? opt.id ?? opt.name ?? ""), label: String(opt.label ?? opt.name ?? opt.value ?? opt.id ?? "") }
      : { value: String(opt), label: String(opt) };
    const node = el("option", { value: o.value }, o.label);
    if (value !== null && value !== undefined && o.value === String(value)) node.selected = true;
    return node;
  };
  return Array.isArray(groups) && groups.length > 0
    ? groups.map((g) => el("optgroup", { label: g.label }, (g.options || []).map(buildOption)))
    : options.map(buildOption);
}

export function selectControl({ label, options = [], groups = null, value, name = null }) {
  const id = nextControlId("select");
  const selectName =
    name ||
    String(label || "control")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "") ||
    id;
  const select = el("select", { id, name: selectName }, buildSelectChildren({ options, groups, value }));
  const labelEl = el("label", { for: id }, label);
  const wrapper = el("div", { class: "filter-control" }, [labelEl, select]);
  Object.defineProperty(wrapper, "value", {
    get: () => select.value,
    set: (v) => {
      select.value = v;
    },
  });
  wrapper.setOptions = (nextOptions = [], preferredValue = null, fallbackValue = null) => {
    const normalized = (nextOptions || []).map((opt) =>
      typeof opt === "object" ? opt : { value: opt, label: String(opt) }
    );
    const cur = preferredValue ?? select.value;
    const nextVal = normalized.some((o) => o.value === cur)
      ? cur
      : (fallbackValue ?? normalized[0]?.value ?? "");
    select.replaceChildren(...buildSelectChildren({ options: normalized, value: nextVal }));
    select.value = nextVal;
    return nextVal;
  };
  wrapper.setValue = (nextVal) => {
    select.value = String(nextVal ?? "");
    wrapper.dispatchEvent(new Event("input", { bubbles: true }));
  };
  select.addEventListener("change", () => wrapper.dispatchEvent(new Event("input", { bubbles: true })));
  return wrapper;
}

function extractPeriodYear(code) {
  const raw = String(code || "").trim();
  const winMatch = raw.match(/^\d{4}-\d{2}_(\d{4})-\d{2}$/);
  if (winMatch) return winMatch[1];
  const m = raw.match(/^(\d{4})/);
  return m ? m[1] : "";
}

function extractPeriodSlot(code) {
  const raw = String(code || "").trim();
  if (/^\d{4}-\d{2}_\d{4}-\d{2}$/.test(raw)) return null;
  const m = raw.match(/^\d{4}(.*)$/);
  return m ? m[1] : null;
}

function formatPeriodOptionLabel(period, { stripYear = false } = {}) {
  const label = String(period?.label || period?.code || "");
  if (!stripYear) return label;
  const gran = period?.granularity || "mensual";
  if (gran === "anual") return period?.complete === false ? "Año (parcial)" : "Año completo";
  if (gran === "ventana") return label;
  const yr = extractPeriodYear(period?.code);
  if (!yr) return label;
  return label.replace(new RegExp(`\\s+de\\s+${yr}(?=\\s*\\(|$)`, "i"), "").trim() || label;
}

function groupPeriodsByGranularity(periods = [], { stripYear = false } = {}) {
  const labels = {
    mensual: "Mensual",
    trimestral: "Trimestral",
    semestral: "Semestral",
    anual: "Anual",
    ventana: "Acumulado",
  };
  const order = ["mensual", "trimestral", "semestral", "anual", "ventana"];
  const byGran = new Map();
  for (const p of periods || []) {
    const g = p.granularity || "mensual";
    if (!byGran.has(g)) byGran.set(g, []);
    byGran.get(g).push({
      value: p.code,
      label: formatPeriodOptionLabel(p, { stripYear }),
    });
  }
  const keys = [...order.filter((k) => byGran.has(k)), ...[...byGran.keys()].filter((k) => !order.includes(k))];
  return keys.map((k) => ({ label: labels[k] || k, options: byGran.get(k) }));
}

export function yearPeriodControls({
  periods = [],
  value = null,
  yearLabel = "Año",
  periodLabel = "Periodo",
} = {}) {
  const list = Array.isArray(periods) ? periods : [];
  const byCode = new Map(list.map((p) => [p.code, p]));
  const byYear = new Map();
  for (const p of list) {
    const yr = extractPeriodYear(p.code) || "Otros";
    if (!byYear.has(yr)) byYear.set(yr, []);
    byYear.get(yr).push(p);
  }
  const years = [...byYear.keys()].sort((a, b) => b.localeCompare(a, "es"));

  const initialPeriod = (value && byCode.get(value)) || list.find((p) => p.complete !== false) || list[0] || null;
  let activeYear = initialPeriod ? extractPeriodYear(initialPeriod.code) || years[0] || "" : years[0] || "";
  let activeCode = initialPeriod ? initialPeriod.code : "";

  const yearId = nextControlId("year");
  const periodId = nextControlId("period");

  const yearSelect = el(
    "select",
    { id: yearId, name: "year" },
    buildSelectChildren({
      options: years.map((yr) => ({ value: yr, label: yr })),
      value: activeYear,
    })
  );
  const yearControl = el("div", { class: "filter-control" }, [
    el("label", { for: yearId }, yearLabel),
    yearSelect,
  ]);

  const periodSelect = el("select", { id: periodId, name: "period" });
  const periodControl = el("div", { class: "filter-control" }, [
    el("label", { for: periodId }, periodLabel),
    periodSelect,
  ]);

  const renderPeriodOptions = (yr, targetCode) => {
    const yearPeriods = byYear.get(yr) || [];
    const groups = groupPeriodsByGranularity(yearPeriods, { stripYear: true });
    const resolved = yearPeriods.some((p) => p.code === targetCode)
      ? targetCode
      : (yearPeriods.find((p) => p.complete !== false)?.code || yearPeriods[0]?.code || "");
    periodSelect.replaceChildren(...buildSelectChildren({ groups, value: resolved }));
    periodSelect.value = resolved;
    activeYear = yr;
    activeCode = resolved;
  };

  renderPeriodOptions(activeYear, activeCode);

  yearSelect.addEventListener("change", () => {
    const nextYear = yearSelect.value;
    const prevPeriod = byCode.get(activeCode);
    const prevSlot = extractPeriodSlot(activeCode);
    const prevGran = prevPeriod?.granularity || null;
    const candidates = byYear.get(nextYear) || [];

    let nextCode = candidates.find((p) => p.complete !== false)?.code || candidates[0]?.code || "";
    if (prevSlot !== null) {
      const slotMatch = candidates.find((p) => extractPeriodSlot(p.code) === prevSlot);
      if (slotMatch) nextCode = slotMatch.code;
      else if (prevGran) {
        const granMatch = candidates.find((p) => (p.granularity || "mensual") === prevGran);
        if (granMatch) nextCode = granMatch.code;
      }
    } else if (prevGran) {
      const granMatch = candidates.find((p) => (p.granularity || "mensual") === prevGran);
      if (granMatch) nextCode = granMatch.code;
    }

    renderPeriodOptions(nextYear, nextCode);
    periodControl.dispatchEvent(new Event("input", { bubbles: true }));
  });

  periodSelect.addEventListener("change", () => {
    activeCode = periodSelect.value;
    periodControl.dispatchEvent(new Event("input", { bubbles: true }));
  });

  Object.defineProperty(periodControl, "value", {
    get: () => activeCode,
    set: (code) => {
      const target = byCode.get(code);
      if (!target) return;
      const yr = extractPeriodYear(target.code) || years[0] || "";
      if (yr !== activeYear) {
        yearSelect.value = yr;
        renderPeriodOptions(yr, target.code);
      } else {
        periodSelect.value = target.code;
        activeCode = target.code;
      }
    },
  });

  return {
    yearControl,
    periodControl,
    controls: [yearControl, periodControl],
    input: periodControl,
  };
}

const checkboxSubscribers = new Set();
let checkboxSyncWired = false;
function registerCheckboxSync(storageKey, wrap, cb) {
  if (typeof window === "undefined") return;
  checkboxSubscribers.add({ storageKey, wrap, cb });
  if (checkboxSyncWired) return;
  checkboxSyncWired = true;
  window.addEventListener("sc:checkbox-sync", (e) => {
    const d = e.detail;
    if (!d) return;
    for (const sub of Array.from(checkboxSubscribers)) {
      if (!sub.wrap.isConnected) {
        checkboxSubscribers.delete(sub);
        continue;
      }
      if (sub.storageKey !== d.storageKey || sub.wrap === d.source) continue;
      const next = Boolean(d.checked);
      if (sub.cb.checked !== next) {
        sub.cb.checked = next;
        sub.wrap.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
  });
}

export function notice({ show = true, text = "", message = "", title = "", tone = "neutral" } = {}) {
  if (!show) return document.createComment("notice-hidden");
  const body = String(text || message || "");
  const toneCls = tone === "info" || tone === "warn" ? ` notice-banner--${tone}` : "";
  const node = el("aside", `notice-banner${toneCls}`, { role: tone === "warn" ? "alert" : "note" });
  if (title) {
    const st = document.createElement("strong");
    st.textContent = `${title}${body ? " · " : ""}`;
    node.appendChild(st);
  }
  if (body) node.appendChild(document.createTextNode(body));
  return node;
}

export function checkboxControl({ label = "", value = true, storageKey = null, tooltip = "" } = {}) {
  let initial = Boolean(value);
  if (storageKey && typeof sessionStorage !== "undefined") {
    try {
      const saved = sessionStorage.getItem(storageKey);
      if (saved === "true" || saved === "false") initial = saved === "true";
    } catch {}
  }
  const wrap = document.createElement("label");
  wrap.className = "filter-checkbox";
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.checked = initial;
  const text = document.createElement("span");
  text.textContent = label;
  wrap.append(cb, text);
  if (tooltip) {
    const info = document.createElement("span");
    info.className = "filter-info";
    info.tabIndex = 0;
    info.setAttribute("aria-label", tooltip);
    info.textContent = "?";
    const pop = document.createElement("span");
    pop.className = "filter-tooltip";
    pop.setAttribute("role", "tooltip");
    pop.textContent = tooltip;
    info.appendChild(pop);
    wrap.appendChild(info);
  }
  Object.defineProperty(wrap, "value", { get: () => cb.checked });
  cb.addEventListener("change", () => {
    if (storageKey && typeof sessionStorage !== "undefined") {
      try { sessionStorage.setItem(storageKey, String(cb.checked)); } catch {}
    }
    if (storageKey && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("sc:checkbox-sync", {
        detail: { storageKey, checked: cb.checked, source: wrap },
      }));
    }
    wrap.dispatchEvent(new Event("input", { bubbles: true }));
  });
  if (storageKey) registerCheckboxSync(storageKey, wrap, cb);
  return wrap;
}

export function multiSelect({ options = [], label = "", allLabel = "Todos", minOptions = 1, initialValues = null } = {}) {
  const opts = (options || []).map((r) => ({
    id: String(r.id ?? r.value ?? r.name),
    name: String(r.name ?? r.label ?? r.id),
    tag: r.tag,
  }));
  const wrap = document.createElement("div");
  wrap.className = "filter-control";

  const optIds = new Set(opts.map((o) => o.id));
  const filteredInit = Array.isArray(initialValues)
    ? initialValues.map(String).filter((id) => optIds.has(id))
    : null;
  const selected = filteredInit && (filteredInit.length > 0 || initialValues.length === 0)
    ? new Set(filteredInit)
    : new Set(opts.map((o) => o.id));
  Object.defineProperty(wrap, "value", {
    get: () => ({ isAll: selected.size === opts.length, values: Array.from(selected) }),
  });

  if (opts.length < minOptions) {
    wrap.hidden = true;
    return wrap;
  }

  const details = document.createElement("details");
  details.className = "multiselect";
  const summary = document.createElement("summary");
  if (!label) summary.setAttribute("aria-label", allLabel);
  const panel = document.createElement("div");
  panel.className = "multiselect-panel";

  const actions = document.createElement("div");
  actions.className = "multiselect-actions";
  const btnAll = document.createElement("button");
  btnAll.type = "button";
  btnAll.textContent = "Todos";
  const btnNone = document.createElement("button");
  btnNone.type = "button";
  btnNone.textContent = "Ninguno";
  actions.append(btnAll, btnNone);

  const list = document.createElement("div");
  list.className = "multiselect-list";
  const boxes = opts.map((o) => {
    const item = document.createElement("label");
    item.className = "multiselect-item";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = selected.has(o.id);
    cb.value = o.id;
    const name = document.createElement("span");
    name.textContent = o.name;
    item.append(cb, name);
    if (o.tag !== undefined && o.tag !== null && o.tag !== "") {
      const tag = document.createElement("small");
      tag.textContent = String(o.tag);
      item.appendChild(tag);
    }
    list.appendChild(item);
    return cb;
  });

  const syncSummary = () => {
    if (selected.size === opts.length) summary.textContent = allLabel;
    else if (selected.size === 0) summary.textContent = "Ninguno";
    else if (selected.size === 1) summary.textContent = opts.find((o) => selected.has(o.id))?.name || "1 seleccionado";
    else summary.textContent = `${selected.size} seleccionados`;
  };
  const emit = () => {
    syncSummary();
    wrap.dispatchEvent(new Event("input", { bubbles: true }));
  };

  for (const cb of boxes) {
    cb.addEventListener("change", () => {
      if (cb.checked) selected.add(cb.value);
      else selected.delete(cb.value);
      emit();
    });
  }
  btnAll.addEventListener("click", () => {
    for (const cb of boxes) { cb.checked = true; selected.add(cb.value); }
    emit();
  });
  btnNone.addEventListener("click", () => {
    for (const cb of boxes) cb.checked = false;
    selected.clear();
    emit();
  });

  let dismissCtrl = null;
  details.addEventListener("toggle", () => {
    dismissCtrl?.abort();
    dismissCtrl = null;
    if (!details.open) return;
    dismissCtrl = new AbortController();
    const { signal } = dismissCtrl;
    document.addEventListener(
      "pointerdown",
      (e) => {
        if (!details.isConnected) {
          dismissCtrl?.abort();
          dismissCtrl = null;
          return;
        }
        if (!details.contains(e.target)) details.open = false;
      },
      { signal }
    );
    document.addEventListener(
      "keydown",
      (e) => {
        if (!details.isConnected) {
          dismissCtrl?.abort();
          dismissCtrl = null;
          return;
        }
        if (e.key === "Escape") {
          details.open = false;
          summary.focus();
        }
      },
      { signal }
    );
  });

  syncSummary();
  panel.append(actions, list);
  details.append(summary, panel);
  if (label) {
    const lbl = document.createElement("span");
    lbl.textContent = label;
    wrap.append(lbl, details);
  } else {
    wrap.append(details);
  }
  return wrap;
}

export function filterBar({ left = [], right = null, meta = null } = {}) {
  const leftNodes = (Array.isArray(left) ? left : [left]).filter((n) => n && !n.hidden);
  const rightNodes = (Array.isArray(right) ? right : [right]).filter((n) => n && !n.hidden);
  const children = [];
  if (leftNodes.length > 0) children.push(el("div", { class: "controls-group" }, leftNodes));
  let metaEl = null;
  if (meta) {
    metaEl = document.createElement("div");
    metaEl.className = "filter-meta";
    if (meta.badge !== undefined) {
      metaEl.innerHTML = `<span class="badge${meta.highlight ? " is-active" : ""}">${escapeHtml(meta.badge)}</span><span>${escapeHtml(meta.text || "")}</span>`;
    } else {
      metaEl.innerHTML = `<strong>${escapeHtml(formatValue(meta.count, "int"))}</strong> <span>${escapeHtml(meta.label || "")}</span>`;
    }
  }
  if (rightNodes.length > 0 || metaEl) {
    children.push(el("div", { class: "controls-group controls-right" }, [metaEl, ...rightNodes]));
  }
  return el("search", { class: "filter-bar", "aria-label": "Filtros del panel" }, children);
}

export async function loadPeriodPayload(periodCode, fallbackLatest, loaders = {}) {
  const latestCode = fallbackLatest?.meta?.periodo;
  if (!periodCode || periodCode === latestCode) {
    return fallbackLatest;
  }
  if (typeof loaders?.[periodCode] === "function") {
    return loaders[periodCode]();
  }
  return fallbackLatest;
}
