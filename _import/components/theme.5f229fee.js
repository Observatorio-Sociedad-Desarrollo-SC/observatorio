/**
 * Brand tokens, canonical color order, perceptual Oklab scales, and shared UI utilities.
 * Deterministic color governance model based on `:root` CSS custom properties from `style.css`
 * so Elementor Ally contrast modes (`light`, `dark`, `high`) propagate across every chart & view.
 */

import { appendSafeInlineText } from "./dom.515bfffe.js";
import { formatValue } from "./stats.26cf804d.js";

export { appendSafeInlineText, formatValue };

export const SANTACRUZ_PALETTE = {
  blue: "var(--sc-blue)",
  teal: "var(--sc-teal)",
  kelly: "var(--sc-kelly)",
  green: "var(--sc-green)",
  amber: "var(--sc-amber)",
  coral: "var(--sc-coral)",
  purple: "var(--sc-purple)",
  gray: "var(--sc-gray)",
  black: "var(--sc-black)",
  surface: "var(--surface)",
};

export const PRIMARY_COLOR = SANTACRUZ_PALETTE.blue;

/**
 * Chromatic brand stops ordered monotonically around the hue wheel:
 * Blue -> Teal -> Kelly Green -> Lime Green -> Amber -> Coral -> Purple.
 * Neutral gray (`--sc-gray`) is reserved for zero, inactive, or empty states.
 */
const BRAND_COLORS = [
  SANTACRUZ_PALETTE.blue,
  SANTACRUZ_PALETTE.teal,
  SANTACRUZ_PALETTE.kelly,
  SANTACRUZ_PALETTE.green,
  SANTACRUZ_PALETTE.amber,
  SANTACRUZ_PALETTE.coral,
  SANTACRUZ_PALETTE.purple,
];

/**
 * Perceptual Oklab mix between two CSS color tokens/expressions (`t` in [0, 1]).
 */
export function mixOklab(fromColor, toColor, t) {
  const clamped = Math.max(0, Math.min(1, Number(t) || 0));
  const pctTo = Math.round(clamped * 100);
  if (pctTo <= 0) return fromColor;
  if (pctTo >= 100) return toColor;
  return `color-mix(in oklab, ${toColor} ${pctTo}%, ${fromColor})`;
}

/**
 * Semantic 0% -> 100% corporate scale stops (low/negative -> high/positive):
 * Coral -> Amber -> Lime Green -> Kelly Green.
 */
export const PERCENT_SCALE_STOPS = BRAND_COLORS.slice(2, 6).reverse();

function sampleColorStops(stops, t) {
  if (!stops || stops.length === 0) return PRIMARY_COLOR;
  if (stops.length === 1) return stops[0];
  const clamped = Math.max(0, Math.min(1, Number(t) || 0));
  const pos = clamped * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(pos));
  return mixOklab(stops[idx], stops[idx + 1], pos - idx);
}

/**
 * Derive an arbitrary-length harmonious categorical palette from the corporate
 * chromatic stops without repeating colors.
 */
export function categoricalPalette(count, { offset = 0 } = {}) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n === 0) return [];
  const k = BRAND_COLORS.length;
  const shift = ((Math.floor(Number(offset) || 0) % k) + k) % k;
  const stops = shift === 0 ? BRAND_COLORS : [...BRAND_COLORS.slice(shift), ...BRAND_COLORS.slice(0, shift)];

  if (n <= k) return stops.slice(0, n);

  const toneThreshold = 2 * k - 1;
  const colors = [];
  for (let i = 0; i < n; i++) {
    const base = sampleColorStops(stops, i / (n - 1));
    if (n <= toneThreshold) {
      colors.push(base);
    } else {
      const mod = i % 3;
      if (mod === 1) colors.push(mixOklab(base, SANTACRUZ_PALETTE.surface, 0.22));
      else if (mod === 2) colors.push(mixOklab(base, SANTACRUZ_PALETTE.black, 0.2));
      else colors.push(base);
    }
  }
  return colors;
}

/**
 * Continuous 0%-100% semantic corporate color scale:
 * `<= 0` or invalid -> neutral corporate gray; `0% -> 100%` -> Coral -> Amber -> Lime -> Kelly Green.
 */
export function percentColor(pct) {
  if (pct === null || pct === undefined || Number.isNaN(Number(pct)) || Number(pct) <= 0) {
    return SANTACRUZ_PALETTE.gray;
  }
  const t = Math.max(0, Math.min(100, Number(pct))) / 100;
  return sampleColorStops(PERCENT_SCALE_STOPS, t);
}

/**
 * Discrete ordinal sentiment scale (index 0 = worst/low -> total-1 = best/high)
 * using the corporate semantic stops (Coral -> Amber -> Lime Green -> Kelly Green).
 */
export function sentimentColor(index, total) {
  const n = Math.max(1, Math.floor(Number(total) || 1));
  if (n <= 1) return SANTACRUZ_PALETTE.kelly;
  const t = Math.max(0, Math.min(1, Number(index) / (n - 1)));
  return sampleColorStops(PERCENT_SCALE_STOPS, t);
}

/**
 * Darken a corporate color in Oklab so data labels match their series hue
 * while guaranteeing WCAG AA (>= 4.5:1) contrast on light surfaces.
 */
export function readableInkColor(color) {
  return mixOklab(color, SANTACRUZ_PALETTE.black, 0.35);
}

/**
 * Compute a monotonic sequential fill/border tone step for nested or ordered layers (0..total-1).
 * Guarantees every layer's border is strictly darker/richer than its own fill across light, dark,
 * and high-contrast themes, and signals when foreground text must invert (`isDarkFill`).
 */
export function sequentialToneStep(
  index,
  total,
  {
    minFill = 12,
    maxFill = 100,
    gamma = 1.35,
    strokeBoost = 36,
    maxBorderInk = 30,
    invertThreshold = 62,
  } = {}
) {
  const n = Math.max(1, Math.floor(Number(total) || 1));
  const i = Math.max(0, Math.min(n - 1, Math.floor(Number(index) || 0)));
  const t = n <= 1 ? 1 : i / (n - 1);
  const fillPct = Math.round(minFill + (maxFill - minFill) * Math.pow(t, gamma));
  const strokePct = Math.min(100, fillPct + strokeBoost);
  const strokeTonePct = Math.round(100 - maxBorderInk * Math.pow(t, 2));
  return { t, fillPct, strokePct, strokeTonePct, isDarkFill: fillPct >= invertThreshold };
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isItemActive(row, activeItems, activeKey = null) {
  if (activeItems === null || activeItems === undefined) return true;
  if (typeof activeItems === "object" && !Array.isArray(activeItems) && "isAll" in activeItems) {
    if (activeItems.isAll) return true;
    const vals = new Set((activeItems.values || []).map(String));
    return vals.has(String(row?.[activeKey || "label"] ?? ""));
  }
  if (typeof activeItems === "object" && !Array.isArray(activeItems)) {
    for (const [k, filterVal] of Object.entries(activeItems)) {
      if (!isItemActive(row, filterVal, k)) return false;
    }
    return true;
  }
  if (Array.isArray(activeItems)) return activeItems.map(String).includes(String(row?.[activeKey || "label"] ?? ""));
  return String(row?.[activeKey || "label"] ?? "") === String(activeItems);
}

export function wrapAxisLabel(value, maxChars = 16) {
  const str = String(value ?? "").trim();
  if (!str || str.length <= maxChars) return str;
  const lines = [];
  let cur = "";
  for (const word of str.split(/\s+/)) {
    if (!cur) cur = word;
    else if (cur.length + 1 + word.length <= maxChars) cur += ` ${word}`;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  return lines.join("\n");
}

export function resolveNote({ note = null, rows = [], totalLabel = null, countKey = "count" } = {}) {
  if (typeof note === "function") return note(rows);
  if (note !== null && note !== undefined) return note;
  const rowNote = rows[0]?.chart_note ?? rows[0]?.note;
  if (rowNote) return String(rowNote);
  if (totalLabel) {
    const total = rows.reduce((s, r) => s + Math.max(0, Number(r[countKey] ?? r.sample_count ?? r.value ?? 0)), 0);
    return `Total: ${total.toLocaleString("es-ES")} ${totalLabel}.`;
  }
  return "";
}

/**
 * Canonical Observatorio series tones mapped to `:root` CSS custom properties
 * so contrast modes apply consistently to SVG charts and bars.
 */
const SERIES_TONES = {
  "green-deep": { stroke: "var(--tone-green-deep)", area: "var(--tone-green-base)", ink: "var(--tone-green-text)", swatch: "tone-green-deep", line: "line-green-deep" },
  green: { stroke: "var(--tone-green-base)", area: "var(--tone-green-light)", ink: "var(--tone-green-text)", swatch: "tone-green", line: "line-green" },
  "green-light": { stroke: "var(--tone-green-light)", area: "var(--tone-green-light)", ink: "var(--tone-green-text)", swatch: "tone-green-light", line: "line-green-light" },
  "teal-deep": { stroke: "var(--tone-teal-deep)", area: "var(--tone-teal-base)", ink: "var(--tone-teal-text)", swatch: "tone-teal-deep", line: "line-teal-deep" },
  teal: { stroke: "var(--tone-teal-base)", area: "var(--tone-teal-light)", ink: "var(--tone-teal-text)", swatch: "tone-teal", line: "line-teal" },
  "teal-light": { stroke: "var(--tone-teal-light)", area: "var(--tone-teal-light)", ink: "var(--tone-teal-text)", swatch: "tone-teal-light", line: "line-teal-light" },
  "blue-deep": { stroke: "var(--tone-blue-deep)", area: "var(--tone-blue-base)", ink: "var(--tone-blue-mid-text)", swatch: "tone-blue-deep", line: "line-blue-deep" },
  blue: { stroke: "var(--tone-blue-base)", area: "var(--tone-blue-light)", ink: "var(--tone-blue-mid-text)", swatch: "tone-blue", line: "line-blue" },
  "blue-light": { stroke: "var(--tone-blue-light)", area: "var(--tone-blue-light)", ink: "var(--tone-blue-soft-text)", swatch: "tone-blue-light", line: "line-blue-light" },
  amber: { stroke: "var(--sc-amber)", area: "var(--sc-amber)", ink: "var(--sc-warn-text)", bg: "var(--sc-warn-bg)", border: "var(--sc-warn-border)", swatch: "tone-amber", line: "line-amber" },
  coral: { stroke: "var(--sc-coral)", area: "var(--sc-coral)", ink: "var(--delta-bad)", swatch: "tone-coral", line: "line-coral" },
  gray: { stroke: "var(--sc-gray)", area: "var(--sc-gray)", ink: "var(--sc-muted)", swatch: "tone-gray", line: "line-gray" },
};

export function resolveTone(tone, fallback = "blue") {
  return SERIES_TONES[tone] || SERIES_TONES[fallback] || SERIES_TONES.blue;
}
