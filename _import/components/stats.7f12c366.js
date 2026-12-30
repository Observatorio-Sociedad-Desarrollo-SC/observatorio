/**
 * Tabular helpers and Spanish locale formatters.
 */

export const MONTH_SHORT_ES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

const MONTH_SHORT = {
  "01": "Ene", "02": "Feb", "03": "Mar", "04": "Abr",
  "05": "May", "06": "Jun", "07": "Jul", "08": "Ago",
  "09": "Sep", "10": "Oct", "11": "Nov", "12": "Dic",
};

const MONTH_FULL_LOW = {
  "01": "enero", "02": "febrero", "03": "marzo", "04": "abril",
  "05": "mayo", "06": "junio", "07": "julio", "08": "agosto",
  "09": "septiembre", "10": "octubre", "11": "noviembre", "12": "diciembre",
};

const MONTH_FULL_CAP = {
  "01": "Enero", "02": "Febrero", "03": "Marzo", "04": "Abril",
  "05": "Mayo", "06": "Junio", "07": "Julio", "08": "Agosto",
  "09": "Septiembre", "10": "Octubre", "11": "Noviembre", "12": "Diciembre",
};

const Q_ORD = { "1": "1.er", "2": "2.º", "3": "3.er", "4": "4.º" };
const S_ORD = { "1": "1.er", "2": "2.º" };

export function fmtInt(v) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
  const val = Math.round(Number(v));
  const sign = val < 0 ? "\u2212" : "";
  return sign + String(Math.abs(val)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function fmtSignedInt(v) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
  const val = Math.round(Number(v));
  const prefix = val > 0 ? "+" : (val < 0 ? "\u2212" : "");
  return prefix + String(Math.abs(val)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function fmtDec(v, digits = 1) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
  const num = Number(v);
  const sign = num < 0 ? "\u2212" : "";
  const [intPart, decPart] = Math.abs(num).toFixed(digits).split(".");
  const intFmt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return decPart !== undefined ? `${sign}${intFmt},${decPart}` : `${sign}${intFmt}`;
}

export const fmtEur = (v) =>
  v === null || v === undefined || !Number.isFinite(Number(v))
    ? "—"
    : new Intl.NumberFormat("es-ES", {
        style: "currency",
        currency: "EUR",
        maximumFractionDigits: 0,
      }).format(Number(v));

export function fmtPct(v, digitsOrSmall = 1) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
  const num = Number(v);
  const smallLtZeroOne = typeof digitsOrSmall === "boolean" ? digitsOrSmall : false;
  const digits = typeof digitsOrSmall === "number" ? digitsOrSmall : 1;
  if (smallLtZeroOne && num > 0 && num < 0.05) return "<0,1%";
  return `${fmtDec(num, digits)}%`;
}

export function fmtSignedPct(v, digits = 1) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
  const num = Number(v);
  if (num > 0) return `+${fmtDec(num, digits)}%`;
  if (num < 0) return `\u2212${fmtDec(Math.abs(num), digits)}%`;
  return `${fmtDec(0, digits)}%`;
}

export function fmtSignedPp(v, digits = 1) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
  const num = Number(v);
  if (num > 0) return `+${fmtDec(num, digits)} pp`;
  if (num < 0) return `\u2212${fmtDec(Math.abs(num), digits)} pp`;
  return `${fmtDec(0, digits)} pp`;
}

function fmtSignedDec(v, digits = 1) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
  const num = Number(v);
  if (num > 0) return `+${fmtDec(num, digits)}`;
  if (num < 0) return `\u2212${fmtDec(Math.abs(num), digits)}`;
  return fmtDec(0, digits);
}

export function fmtSignedEur(v) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
  const num = Math.round(Number(v));
  if (num > 0) return `+${fmtInt(num)} €`;
  if (num < 0) return `\u2212${fmtInt(Math.abs(num))} €`;
  return "0 €";
}

export function fmtDeltaAbsPct(absVal, pctVal) {
  if (absVal === null || absVal === undefined || !Number.isFinite(Number(absVal))) return "—";
  if (pctVal === null || pctVal === undefined || !Number.isFinite(Number(pctVal))) return fmtSignedInt(absVal);
  return `${fmtSignedInt(absVal)} (${fmtSignedPct(pctVal)})`;
}

export function fmtDeltaEurPct(eurDiff, pctDiff) {
  if (eurDiff === null || eurDiff === undefined || !Number.isFinite(Number(eurDiff))) return "—";
  if (pctDiff === null || pctDiff === undefined || !Number.isFinite(Number(pctDiff))) return fmtSignedEur(eurDiff);
  return `${fmtSignedEur(eurDiff)} (${fmtSignedPct(pctDiff)})`;
}

export const stockLabel = (label, isMulti) => (isMulti ? `${label} (media)` : label);

export function yoyDiff(cur, prev) {
  if (cur === null || cur === undefined || prev === null || prev === undefined) return null;
  const a = Number(cur);
  const b = Number(prev);
  return Number.isFinite(a) && Number.isFinite(b) ? a - b : null;
}

export function yoyPct(cur, prev) {
  if (cur === null || cur === undefined || prev === null || prev === undefined) return null;
  const a = Number(cur);
  const b = Number(prev);
  return Number.isFinite(a) && Number.isFinite(b) && b !== 0 ? ((a - b) / Math.abs(b)) * 100 : null;
}

export function deltaClass(val, goodWhenPositive = true) {
  if (val === null || val === undefined || !Number.isFinite(Number(val)) || Number(val) === 0) return "";
  return (Number(val) > 0) === goodWhenPositive ? "delta-good" : "delta-bad";
}

export function fmtPeriodShort(p) {
  const s = String(p || "");
  if (/^\d{4}$/.test(s)) return s;
  const [yr, tag] = s.split("-");
  if (/^[TS]\d$/i.test(tag || "")) return `${tag.toUpperCase()} ${yr.slice(2)}`;
  return `${MONTH_SHORT[tag] || tag} ${yr.slice(2)}`;
}

export function fmtPeriodFull(p, cap = true) {
  const s = String(p || "");
  if (/^\d{4}$/.test(s)) return cap ? `Año ${s}` : `año ${s}`;
  const [yr, tag] = s.split("-");
  if (/^T([1-4])$/i.test(tag || "")) return `${Q_ORD[tag[1]]} trimestre de ${yr}`;
  if (/^S([1-2])$/i.test(tag || "")) return `${S_ORD[tag[1]]} semestre de ${yr}`;
  const map = cap ? MONTH_FULL_CAP : MONTH_FULL_LOW;
  return `${map[tag] || tag} de ${yr}`;
}

export function fmtSignedUnit(v, suffix = "", digits = 1) {
  if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
  return `${fmtSignedDec(v, digits)}${suffix}`;
}

export function granularityMeta(meta = {}) {
  const gran = meta?.granularidad || "mensual";
  const isMulti = Boolean(meta?.es_multimes ?? Number(meta?.num_meses) > 1);
  const prevLbl =
    meta?.var_prev_etiqueta === undefined
      ? (gran === "anual" ? null : "mensual")
      : meta.var_prev_etiqueta;
  const prevShortLbl = { mensual: "mes", trimestral: "trim.", semestral: "sem." }[prevLbl] || null;
  const granAdj = { mensual: "mensual", trimestral: "trimestral", semestral: "semestral", anual: "anual" }[gran] || "histórica";
  const granUnit = { mensual: "meses", trimestral: "trimestres", semestral: "semestres", anual: "años" }[gran] || "periodos";
  return { gran, isMulti, prevLbl, prevShortLbl, granAdj, granUnit };
}

export function buildDeltaStats({
  prevAbs = null,
  prevPct = null,
  yoyAbs = null,
  yoyPct = null,
  prevLabel = null,
  goodWhenPositive = true,
  mode = "absPct",
} = {}) {
  const formatEntry = (absVal, pctVal) => {
    if (mode === "pct") {
      return { value: fmtSignedPct(pctVal), deltaVal: pctVal };
    }
    if (mode === "pp") {
      return { value: fmtSignedPp(absVal), deltaVal: absVal };
    }
    const ok = absVal !== null && absVal !== undefined && pctVal !== null && pctVal !== undefined;
    return {
      value: ok ? fmtDeltaAbsPct(absVal, pctVal) : "—",
      deltaVal: ok ? absVal : null,
    };
  };

  const rows = [];
  const makeDelta = (val) =>
    goodWhenPositive === null || val === null || val === undefined
      ? null
      : { value: val, goodWhenPositive };
  if (prevLabel) {
    const p = formatEntry(prevAbs, prevPct);
    rows.push({
      value: p.value,
      label: prevLabel,
      delta: makeDelta(p.deltaVal),
    });
  }
  const y = formatEntry(yoyAbs, yoyPct);
  rows.push({
    value: y.value,
    label: "interanual",
    delta: makeDelta(y.deltaVal),
  });
  return rows;
}

function unpackTable(payload) {
  if (!payload || Array.isArray(payload) || typeof payload !== "object") return payload ?? [];
  if (!Array.isArray(payload.columns) || !Array.isArray(payload.rows)) return payload;
  const cols = payload.columns;
  const colLen = cols.length;
  const srcRows = payload.rows;
  const out = new Array(srcRows.length);
  for (let i = 0; i < srcRows.length; i++) {
    const raw = srcRows[i];
    const obj = {};
    for (let j = 0; j < colLen; j++) obj[cols[j]] = raw[j];
    out[i] = obj;
  }
  return out;
}

async function invokeDataLoader(target) {
  if (typeof target === "function") return target();
  if (target && typeof target.json === "function") return target.json();
  if (typeof target === "string") {
    const resp = await fetch(target);
    if (!resp.ok) throw new Error(`HTTP ${resp.status} loading dataset ${target}`);
    return resp.json();
  }
  return target;
}

export function createDataStore(sources = {}) {
  const cache = new Map();
  const inFlight = new Map();

  const load = (name) => {
    if (cache.has(name)) return Promise.resolve(cache.get(name));
    if (inFlight.has(name)) return inFlight.get(name);
    if (!(name in sources)) return Promise.reject(new Error(`Unknown dataset '${name}'.`));

    const spec = sources[name];
    const loader = spec && typeof spec === "object" && typeof spec.load === "function" ? spec.load : spec;
    const pending = Promise.resolve()
      .then(() => invokeDataLoader(loader))
      .then((raw) => {
        const unpacked = unpackTable(raw);
        cache.set(name, unpacked);
        return unpacked;
      })
      .finally(() => {
        inFlight.delete(name);
      });

    inFlight.set(name, pending);
    return pending;
  };

  return {
    table: load,
    get: load,
    isLoaded: (name) => cache.has(name),
    has: (name) => name in sources,
  };
}

function normalizeMatcher(val, { ignoreWhenAll = true } = {}) {
  if (val === undefined || val === null || val === "" || val === "ALL") return null;
  if (typeof val === "object" && !Array.isArray(val) && ("isAll" in val || "values" in val)) {
    if (val.isAll && ignoreWhenAll) return null;
    const rawList = Array.isArray(val.values)
      ? val.values
      : val.values === undefined || val.values === null
        ? []
        : [val.values];
    if (rawList.length === 0) return { empty: true };
    return { set: new Set(rawList.map(String)), list: Boolean(val.list) };
  }
  if (Array.isArray(val)) {
    if (val.length === 0) return null;
    return { set: new Set(val.map(String)), list: false };
  }
  if (typeof val === "function") return { fn: val };
  return { scalar: val, scalarStr: String(val) };
}

function matchEntry(cellVal, matcher) {
  if (matcher.empty) return false;
  if (matcher.fn) return Boolean(matcher.fn(cellVal));
  if (matcher.set) {
    if (matcher.list) {
      if (!Array.isArray(cellVal)) return false;
      for (let i = 0; i < cellVal.length; i++) {
        if (matcher.set.has(String(cellVal[i]))) return true;
      }
      return false;
    }
    return cellVal !== null && cellVal !== undefined && matcher.set.has(String(cellVal));
  }
  return cellVal === matcher.scalar || (cellVal !== null && cellVal !== undefined && String(cellVal) === matcher.scalarStr);
}

export function filterRows(rows, predicates = {}, opts = {}) {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const compiled = [];
  for (const [col, val] of Object.entries(predicates || {})) {
    const matcher = normalizeMatcher(val, opts);
    if (!matcher) continue;
    if (matcher.empty) return [];
    compiled.push([col, matcher]);
  }
  if (compiled.length === 0) return rows;
  return rows.filter((row) => compiled.every(([col, matcher]) => matchEntry(row?.[col], matcher)));
}

export function sumBy(rows, fieldOrFn) {
  if (!Array.isArray(rows) || rows.length === 0) return 0;
  let total = 0;
  if (typeof fieldOrFn === "function") {
    for (let i = 0; i < rows.length; i++) {
      const v = Number(fieldOrFn(rows[i]));
      if (Number.isFinite(v)) total += v;
    }
  } else {
    for (let i = 0; i < rows.length; i++) {
      const v = Number(rows[i]?.[fieldOrFn]);
      if (Number.isFinite(v)) total += v;
    }
  }
  return total;
}

export function groupBy(rows, keyOrFn) {
  const map = new Map();
  if (!Array.isArray(rows)) return map;
  const getKey = typeof keyOrFn === "function" ? keyOrFn : (r) => r?.[keyOrFn];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const key = getKey(row);
    let bucket = map.get(key);
    if (!bucket) {
      bucket = [];
      map.set(key, bucket);
    }
    bucket.push(row);
  }
  return map;
}

export function distinctOptions(
  rows,
  col,
  { exclude = [], count = false, order = null, sort = null, labelKey = null, tagKey = null, list = false } = {}
) {
  const excluded = new Set(exclude.map(String));
  const orderMap = Array.isArray(order) ? new Map(order.map((v, idx) => [String(v), idx])) : null;
  const stats = new Map();
  for (const r of rows || []) {
    const raw = r?.[col];
    const vals = list ? (Array.isArray(raw) ? raw : []) : [raw];
    for (const v of vals) {
      if (v === null || v === undefined || v === "") continue;
      const id = String(v);
      if (excluded.has(id)) continue;
      const existing = stats.get(id);
      if (existing) existing.count += 1;
      else {
        stats.set(id, {
          id,
          name: labelKey ? String(r?.[labelKey] ?? id) : id,
          tag: tagKey ? r?.[tagKey] : undefined,
          count: 1,
        });
      }
    }
  }
  const items = Array.from(stats.values()).map((it) => {
    const opt = { id: it.id, name: it.name };
    if (count) opt.tag = it.count;
    else if (it.tag !== undefined && it.tag !== null && it.tag !== "") opt.tag = it.tag;
    return opt;
  });
  if (typeof sort === "function") items.sort(sort);
  else if (orderMap) {
    items.sort((a, b) => {
      const oa = orderMap.has(a.id) ? orderMap.get(a.id) : 9999;
      const ob = orderMap.has(b.id) ? orderMap.get(b.id) : 9999;
      return oa !== ob ? oa - ob : a.name.localeCompare(b.name, "es");
    });
  } else if (count) {
    items.sort((a, b) => (b.tag || 0) - (a.tag || 0) || a.name.localeCompare(b.name, "es"));
  } else {
    items.sort((a, b) => a.name.localeCompare(b.name, "es"));
  }
  return items;
}

export function round(value, decimals = 2) {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const factor = 10 ** decimals;
  return Math.round((n + Number.EPSILON) * factor) / factor;
}

export function safeDiv(num, den, decimals = null) {
  const n = Number(num);
  const d = Number(den);
  if (!Number.isFinite(n) || !Number.isFinite(d) || d === 0) return null;
  const res = n / d;
  return decimals === null ? res : round(res, decimals);
}

export function pct(num, den, decimals = 1) {
  const ratio = safeDiv(num, den, null);
  return ratio === null ? null : round(ratio * 100, decimals);
}

export function formatValue(value, format = "num") {
  if (value === null || value === undefined || value === "") return "—";
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  if (format === "eur") return `${fmtDec(n, 2)}\u00A0€`;
  if (format === "eur0") return fmtEur(n);
  if (format === "eur1") return `${fmtDec(n, 1)}\u00A0€`;
  if (format === "eurCompact") {
    const r = Math.round(n * 100) / 100;
    return Number.isInteger(r) ? `${fmtInt(r)}\u00A0€` : `${fmtDec(r, 2)}\u00A0€`;
  }
  if (format === "int") return fmtInt(n);
  if (format === "pct") return `${fmtDec(n, 1)}\u00A0%`;
  if (format === "dec1") return fmtDec(n, 1);
  if (format === "dec2") return fmtDec(n, 2);
  const rounded = Math.round(n * 100) / 100;
  return Number.isInteger(rounded) ? fmtInt(rounded) : fmtDec(rounded, Math.abs(rounded * 10 - Math.round(rounded * 10)) < 1e-6 ? 1 : 2);
}

export function compactNumber(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "—";
  const abs = Math.abs(n);
  const sign = n < 0 ? "\u2212" : "";
  const trimDec = (x) => {
    const r = Math.round(x * 10) / 10;
    return Number.isInteger(r) ? fmtInt(r) : fmtDec(r, 1);
  };
  if (abs >= 1e6) return `${sign}${trimDec(abs / 1e6)}\u00A0M`;
  if (abs >= 1e3) return `${sign}${trimDec(abs / 1e3)}\u00A0k`;
  return Number.isInteger(n) ? fmtInt(n) : fmtDec(n, 1);
}

const NICE_STEP_FACTORS = [1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10];

export function niceStep(rawStep) {
  if (!Number.isFinite(rawStep) || rawStep <= 0) return 1;
  const mag = 10 ** Math.floor(Math.log10(rawStep));
  const norm = rawStep / mag;
  const hit = NICE_STEP_FACTORS.find((c) => norm <= c * 1.12) ?? 10;
  return Number((hit * mag).toPrecision(10));
}

export function niceAxisTicks(minVal = 0, maxVal = 100, targetCount = 5) {
  const loRaw = Number.isFinite(Number(minVal)) ? Number(minVal) : 0;
  const hiRaw = Number.isFinite(Number(maxVal)) ? Number(maxVal) : 100;
  if (hiRaw <= loRaw) {
    if (loRaw === 0) return { min: 0, max: 100, step: 20, ticks: [0, 20, 40, 60, 80, 100] };
    const step = niceStep(Math.max(1, Math.abs(loRaw) * 0.25));
    const min = Math.floor(loRaw / step) * step;
    const max = min + step * 4;
    return { min, max, step, ticks: [0, 1, 2, 3, 4].map((i) => Number((min + i * step).toPrecision(10))) };
  }
  const count = Math.max(2, Math.round(Number(targetCount) || 5));
  const step = niceStep((hiRaw - loRaw) / count);
  const min = loRaw >= 0 && loRaw <= step * 0.5 ? 0 : Number((Math.floor(loRaw / step) * step).toPrecision(10));
  const max = Number((Math.ceil(hiRaw / step) * step).toPrecision(10));
  const ticks = [];
  for (let v = min; v <= max + step * 0.001; v += step) {
    ticks.push(Number(v.toPrecision(10)));
  }
  return { min, max: ticks[ticks.length - 1] ?? max, step, ticks };
}

export function formatSeriesDelta(valA, valB, unit) {
  if (valA === null || valA === undefined || valB === null || valB === undefined) return { text: "Sin dato", diff: null };
  const a = Number(valA);
  const b = Number(valB);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return { text: "Sin dato", diff: null };
  const diff = b - a;
  const pctVal = Math.abs(a) > 1e-9 ? (diff / Math.abs(a)) * 100 : null;
  if (unit === "%") return { text: fmtSignedPp(diff), diff };
  if (unit === "€") return { text: fmtDeltaEurPct(Math.round(diff), pctVal), diff };
  if (unit === "€1") {
    const absTxt = `${fmtSignedDec(diff, 1)} €`;
    return { text: pctVal !== null ? `${absTxt} (${fmtSignedPct(pctVal)})` : absTxt, diff };
  }
  if (unit === "M€") {
    const absTxt = `${fmtSignedDec(diff, 1)} M€`;
    return { text: pctVal !== null ? `${absTxt} (${fmtSignedPct(pctVal)})` : absTxt, diff };
  }
  if (unit === "días") return { text: `${fmtSignedDec(diff, 2)} días`, diff };
  if (unit === "hab" || unit === "hab/km²" || unit === "pers." || unit === "cont." || unit === "int") return { text: fmtDeltaAbsPct(Math.round(diff), pctVal), diff };
  if (unit === "años") return { text: `${fmtSignedDec(diff)} años`, diff };
  if (unit === "pts") return { text: `${fmtSignedDec(diff)} pts`, diff };
  return { text: fmtSignedDec(diff), diff };
}

export function formatSeriesValue(v, unit, { includeHabUnit = false } = {}) {
  if (v === null || v === undefined) return "Sin dato";
  if (unit === "€") return fmtEur(v);
  if (unit === "€1") return `${fmtDec(v, 1)} €`;
  if (unit === "M€") return `${fmtDec(v, 1)} M€`;
  if (unit === "%") return fmtPct(v);
  if (unit === "días") return `${fmtDec(v, 2)} días`;
  if (unit === "pts") return `${fmtDec(v, 1)} pts`;
  if (unit === "hab") return includeHabUnit ? `${fmtInt(v)} hab` : fmtInt(v);
  if (unit === "hab/km²") return `${fmtInt(v)} hab/km²`;
  if (unit === "pers." || unit === "cont." || unit === "int") return fmtInt(v);
  if (unit === "años") return `${fmtDec(v, 1)} años`;
  return `${fmtDec(v, 1)}${includeHabUnit && unit ? ` ${unit}` : ""}`;
}
