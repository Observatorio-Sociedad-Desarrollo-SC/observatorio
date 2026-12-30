/**
 * Internal helpers shared ONLY by map components (`maps.js` and `world-map.js`).
 * Handles perceptual Oklab choropleth color interpolation, nice continuous scales, legends, and zoom controls.
 */

import { fmtDec, fmtInt, niceStep } from "./stats.7f12c366.js";
import { escapeHtml } from "./theme.b3aea094.js";

const CHOROPLETH_PALETTES = {
  blue: ["#eaf3fb", "#b9d9f3", "#76b4e6", "#3f8fcf", "#1f5f99"],
  coral: ["#fbeee8", "#f0c6b3", "#e0926e", "#ca511b", "#8f340c"],
};

const SCALE_TICK_COUNT = 5;
const NICE_LOG_FACTORS = [1, 2, 2.5, 5, 10];

// Perceptual sRGB <-> Oklab interpolation (Björn Ottosson) so Canvas/SVG fills match CSS `in oklab` ramps.
const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const linearToSrgb = (c) => {
  const x = Math.max(0, Math.min(1, c));
  return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055;
};

function hexToOklab(hex) {
  const h = String(hex || "#000000").replace("#", "");
  const r = srgbToLinear(parseInt(h.slice(0, 2), 16) / 255);
  const g = srgbToLinear(parseInt(h.slice(2, 4), 16) / 255);
  const b = srgbToLinear(parseInt(h.slice(4, 6), 16) / 255);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function oklabToHex(L, a, b) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const ch = (v) => Math.max(0, Math.min(255, Math.round(linearToSrgb(v) * 255))).toString(16).padStart(2, "0");
  return `#${ch(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)}${ch(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)}${ch(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)}`;
}

const _oklabPaletteCache = new Map();
function samplePaletteOklab(paletteKey, t) {
  const key = CHOROPLETH_PALETTES[paletteKey] ? paletteKey : "blue";
  let stops = _oklabPaletteCache.get(key);
  if (!stops) {
    stops = CHOROPLETH_PALETTES[key].map(hexToOklab);
    _oklabPaletteCache.set(key, stops);
  }
  const pos = Math.max(0, Math.min(1, Number(t) || 0)) * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(pos));
  const frac = pos - idx;
  const [L0, a0, b0] = stops[idx];
  const [L1, a1, b1] = stops[idx + 1];
  return oklabToHex(L0 + (L1 - L0) * frac, a0 + (a1 - a0) * frac, b0 + (b1 - b0) * frac);
}

const cleanFloat = (n) => Number(n.toPrecision(10));

function sortedPercentile(sorted, p) {
  if (sorted.length <= 1) return sorted[0] ?? 0;
  const idx = p * (sorted.length - 1);
  const lo = Math.floor(idx);
  return sorted[lo] + (sorted[Math.min(sorted.length - 1, lo + 1)] - sorted[lo]) * (idx - lo);
}

function floorNiceMin(val, step, nonNegative) {
  const floored = cleanFloat(Math.floor(val / step) * step);
  return nonNegative && floored < 0 ? 0 : floored;
}

function snapLogNice(x) {
  if (!Number.isFinite(x) || x <= 1) return 1;
  const mag = 10 ** Math.floor(Math.log10(x));
  const cands = mag === 1 ? [1, 2, 5, 10] : NICE_LOG_FACTORS.map((f) => cleanFloat(f * mag));
  const lx = Math.log10(x);
  let best = cands[0];
  let bestDist = Infinity;
  for (const c of cands) {
    const d = Math.abs(Math.log10(c) - lx);
    if (d < bestDist) { bestDist = d; best = c; }
  }
  return Math.round(best);
}

function buildLinearScale(clean) {
  const mn = clean[0];
  const mx = clean[clean.length - 1];
  const nonNeg = mn >= 0;

  let lo = clean.length >= 20 ? sortedPercentile(clean, 0.03) : mn;
  const hi = clean.length >= 20 ? sortedPercentile(clean, 0.95) : mx;
  if (nonNeg && mx > mn && lo <= hi * 0.12) lo = 0;

  let step = mx <= mn ? niceStep(Math.max(1, Math.abs(mn) * 0.2)) : niceStep((hi - lo) / SCALE_TICK_COUNT);
  let dmin = floorNiceMin(mx <= mn ? mn : lo, step, nonNeg);
  if (mx > mn && hi > dmin + 5.5 * step) {
    step = niceStep((hi - dmin) / SCALE_TICK_COUNT);
    dmin = floorNiceMin(lo, step, nonNeg);
  }

  const ticks = Array.from({ length: SCALE_TICK_COUNT }, (_, i) => cleanFloat(dmin + i * step));
  const domainMax = cleanFloat(dmin + SCALE_TICK_COUNT * step);
  const eps = Math.max(1e-6, step * 1e-4);
  return {
    mode: "linear",
    ticks,
    domainMin: dmin,
    domainMax,
    clampedLow: mx > mn && mn < dmin - eps,
    clampedHigh: mx > mn && mx > domainMax + eps,
  };
}

function buildLogScale(clean) {
  const pos = clean.filter((v) => v > 0);
  if (pos.length <= 6 || pos[pos.length - 1] / Math.max(pos[0], 1e-9) < 8) {
    return buildLinearScale(clean);
  }
  const mn = pos[0];
  const mx = pos[pos.length - 1];
  const lo = Math.max(1, pos.length >= 15 ? sortedPercentile(pos, 0.05) : mn);
  const hi = Math.max(lo * 10, pos.length >= 15 ? sortedPercentile(pos, 0.96) : mx);
  const logLo = Math.log10(lo);
  const logHi = Math.log10(hi);

  const ticks = [];
  for (let i = 0; i < SCALE_TICK_COUNT; i++) {
    let snapped = snapLogNice(10 ** (logLo + ((logHi - logLo) * i) / 4.5));
    if (i > 0 && snapped <= ticks[i - 1]) {
      snapped = snapLogNice(ticks[i - 1] * 2.1);
      if (snapped <= ticks[i - 1]) snapped = Math.ceil(ticks[i - 1] * 2);
    }
    ticks.push(snapped);
  }
  const domainMax = cleanFloat(ticks[4] * Math.max(1.5, ticks[4] / Math.max(ticks[3], 1e-9)));
  return {
    mode: "log",
    ticks,
    domainMin: ticks[0],
    domainMax,
    clampedLow: mn < ticks[0] - 1e-6,
    clampedHigh: mx > domainMax + 1e-6,
  };
}

export function computeChoroplethScale(values, { mode = "linear" } = {}) {
  const clean = (values || [])
    .filter((v) => v !== null && v !== undefined && Number.isFinite(Number(v)))
    .map(Number)
    .sort((a, b) => a - b);
  if (!clean.length) {
    return { mode: "linear", ticks: [0, 20, 40, 60, 80], domainMin: 0, domainMax: 100, clampedLow: false, clampedHigh: false };
  }
  return mode === "log" ? buildLogScale(clean) : buildLinearScale(clean);
}

function normalizeScaleValue(val, scale) {
  if (val === null || val === undefined || !Number.isFinite(Number(val)) || !scale) return null;
  const v = Number(val);
  if (scale.mode === "log") {
    const ticks = scale.ticks;
    const count = ticks.length;
    if (v <= ticks[0]) return 0;
    if (v >= scale.domainMax) return 1;
    for (let i = 0; i < count; i++) {
      const hiVal = i < count - 1 ? ticks[i + 1] : scale.domainMax;
      if (v <= hiVal) {
        const lo = Math.log10(Math.max(ticks[i], 1e-9));
        const hi = Math.log10(Math.max(hiVal, 1e-9));
        const frac = hi > lo ? (Math.log10(Math.max(v, 1e-9)) - lo) / (hi - lo) : 0;
        return Math.max(0, Math.min(1, (i + frac) / count));
      }
    }
    return 1;
  }
  const span = scale.domainMax - scale.domainMin;
  return !Number.isFinite(span) || span <= 0 ? 0.5 : Math.max(0, Math.min(1, (v - scale.domainMin) / span));
}

export function colorForScale(val, scale, paletteKey = "blue", emptyColor = "#d7dee6") {
  const t = normalizeScaleValue(val, scale);
  return t === null ? emptyColor : samplePaletteOklab(paletteKey, t);
}

function formatLegendTick(val, { unit = "", isLowClamped = false, isHighClamped = false } = {}) {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return "—";
  const n = Number(val);
  const abs = Math.abs(n);
  const sign = n < 0 ? "\u2212" : "";
  const fmtTrimDec = (x) => {
    const r = Math.round(x * 10) / 10;
    return Number.isInteger(r) ? fmtInt(r) : fmtDec(r, 1);
  };
  let body;
  if (abs >= 1_000_000) body = `${fmtTrimDec(abs / 1_000_000)}M`;
  else if (abs >= 1_000) body = `${fmtTrimDec(abs / 1_000)}k`;
  else if (Math.abs(abs - Math.round(abs)) < 1e-6) body = fmtInt(Math.round(abs));
  else body = fmtDec(abs, 1);
  const base = `${sign}${body}${unit === "%" ? "%" : ""}`;
  return isLowClamped ? `≤${base}` : isHighClamped ? `${base}+` : base;
}

export function renderChoroplethLegendHtml({
  title = "",
  scale = null,
  paletteKey = "blue",
  unit = "",
  hasNulls = false,
  nullLabel = "Sin dato",
} = {}) {
  const pal = CHOROPLETH_PALETTES[paletteKey] || CHOROPLETH_PALETTES.blue;
  const activeScale = scale || computeChoroplethScale([]);
  const ticks = activeScale.ticks;
  const rampGradient = `linear-gradient(90deg var(--in-oklab, ), ${pal.join(", ")})`;
  const tickUnit = unit === "%" && !String(title || "").includes("%") ? "%" : "";

  const labels = ticks.map((val, idx) =>
    formatLegendTick(val, {
      unit: tickUnit,
      isLowClamped: idx === 0 && Boolean(activeScale.clampedLow),
      isHighClamped: idx === ticks.length - 1 && Boolean(activeScale.clampedHigh),
    })
  );
  const tickItems = labels.map(
    (lbl, idx) => `<span class="terr-legend-tick${idx === 0 ? " is-start" : ""}" style="--pos:${idx * 20}%">${escapeHtml(lbl)}</span>`
  );

  const modeDesc = activeScale.mode === "log" ? "escala logarítmica" : "intervalos iguales redondeados";
  const ariaDesc = `Escala continua (${modeDesc}) de ${labels[0]} a ${labels[labels.length - 1]}`;
  const modeBadge = activeScale.mode === "log" ? ` <span class="terr-legend-mode">· escala log.</span>` : "";
  const titleHtml = title ? `<div class="terr-legend-title">${escapeHtml(title)}${modeBadge}</div>` : "";
  const nullRowHtml = hasNulls
    ? `
      <div class="terr-legend-row terr-legend-null">
        <span class="terr-legend-swatch is-suppressed"></span>
        <span>${escapeHtml(nullLabel)}</span>
      </div>
    `
    : "";

  return `
    ${titleHtml}
    <div class="terr-legend-continuous" role="img" aria-label="${escapeHtml(ariaDesc)}">
      <div class="terr-legend-ramp" style="background:${rampGradient}" aria-hidden="true"></div>
      <div class="terr-legend-ticks" aria-hidden="true">${tickItems.join("")}</div>
    </div>
    ${nullRowHtml}
  `;
}

export function createMapZoomControls({ onZoomIn, onZoomOut, onReset } = {}) {
  const el = document.createElement("div");
  el.className = "terr-map-controls";
  el.setAttribute("role", "group");
  el.setAttribute("aria-label", "Controles de zoom del mapa");
  el.innerHTML = `
    <button type="button" class="terr-map-ctrl" data-act="in" aria-label="Acercar mapa">
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3.2v9.6M3.2 8h9.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
    </button>
    <button type="button" class="terr-map-ctrl" data-act="out" aria-label="Alejar mapa" disabled>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.2 8h9.6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
    </button>
    <button type="button" class="terr-map-ctrl" data-act="reset" aria-label="Restablecer vista del mapa" disabled>
      <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8a4.5 4.5 0 1 1 1.3 3.2M3.5 4.2V8h3.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </button>
  `;
  const btnIn = el.querySelector('[data-act="in"]');
  const btnOut = el.querySelector('[data-act="out"]');
  const btnReset = el.querySelector('[data-act="reset"]');
  btnIn.addEventListener("click", () => onZoomIn?.());
  btnOut.addEventListener("click", () => onZoomOut?.());
  btnReset.addEventListener("click", () => onReset?.());
  return {
    element: el,
    sync({ canZoomIn = true, canZoomOut = true, canReset = true } = {}) {
      btnIn.disabled = !canZoomIn;
      btnOut.disabled = !canZoomOut;
      btnReset.disabled = !canReset;
    },
  };
}

export function formatSourceMeta(source) {
  return source ? `(${source})` : "";
}
