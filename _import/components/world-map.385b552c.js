/**
 * Interactive SVG choropleth with zoom/pan, explicit rank badges (1.º, 2.º…),
 * shared continuous Oklab palette/legend (`territorial-shared.js`), and accessible tooltips.
 * Geometry (`atlas`) is supplied by the caller from `geo.json`.
 */

import { formatSourceMeta } from "./dom.a018970d.js";
import { fmtInt, fmtPct, fmtSignedPct } from "./stats.7f12c366.js";
import { createChartTooltip } from "./svg-core.9e4eb3a2.js";
import {
  colorForScale,
  computeChoroplethScale,
  createMapZoomControls,
  renderChoroplethLegendHtml,
} from "./territorial-shared.48cc8e20.js";
import { ensureMapStyles } from "./map-styles.04aea6aa.js";
import { PRIMARY_COLOR, escapeHtml } from "./theme.aa3fd86f.js";

const EMPTY_FILL = "var(--sc-track)";
const REF_FILL = "var(--sc-border)";
const MIN_ZOOM = 1;
const MAX_ZOOM = 8;

function resolveBadgeLayout(rankedMarkers, scale, width, height, baseScale = 1, bounds = null) {
  const rx = (24.5 * baseScale) / scale;
  const ry = (16.5 * baseScale) / scale;
  const minX = bounds ? bounds.x + 8 * baseScale : 16;
  const maxX = bounds ? bounds.x + bounds.w - 8 * baseScale : width - 16;
  const minY = bounds ? bounds.y + 8 * baseScale : 14;
  const maxY = bounds ? bounds.y + bounds.h - 8 * baseScale : height - 14;
  const nodes = rankedMarkers.map((m) => ({
    ...m,
    x: m.cx,
    y: m.cy,
  }));

  for (let iter = 0; iter < 36; iter++) {
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const nx = dx / rx;
        const ny = dy / ry;
        const d = Math.hypot(nx, ny);
        if (d >= 1) continue;
        const safeD = d < 0.01 ? 1 : d;
        const ux = d < 0.01 ? 0.6 : nx / safeD;
        const uy = d < 0.01 ? 0.8 : ny / safeD;
        const overlap = (1 - d) * 0.54;
        const wA = i === 0 ? 0.32 : 0.46;
        const wB = 1 - wA;
        a.x -= ux * rx * overlap * wA;
        a.y -= uy * ry * overlap * wA;
        b.x += ux * rx * overlap * wB;
        b.y += uy * ry * overlap * wB;
      }
    }
    for (const n of nodes) {
      n.x += (n.cx - n.x) * 0.06;
      n.y += (n.cy - n.y) * 0.06;
      n.x = Math.max(minX, Math.min(maxX, n.x));
      n.y = Math.max(minY, Math.min(maxY, n.y));
    }
  }
  return nodes;
}

/**
 * Interactive SVG choropleth map with pan/zoom, rank/value badges, shared quantile legend, and tooltips.
 */
export function createWorldChoroplethView({
  atlas = null,
  useRegions = false,
  initialViewBox = null,
  headingTag = "h3",
  title = "",
  source = "",
  subtitle = "",
  footnote = "",
  legendTitle = "Valor",
  metricLabel = "Valor",
  valueMode = "int",
  badgeMode = "rank",
  palette = "blue",
  scaleMode = "log",
  items = [],
  totalForPct = null,
  referenceId = null,
  referenceLabel = "",
  badgeCount = 10,
  unit = "",
  ariaLabel = "Mapa mundial de distribución por país",
  emptyText = "Sin datos disponibles.",
} = {}) {
  ensureMapStyles();

  const col = document.createElement("div");
  col.className = "terr-col terr-col--worldmap";

  const tag = headingTag === "h4" ? "h4" : "h3";
  const head = document.createElement("div");
  const sourceMeta = formatSourceMeta(source);
  head.innerHTML = `
    <${tag} class="terr-block-title">${escapeHtml(title)}${sourceMeta ? ` <span>${escapeHtml(sourceMeta)}</span>` : ""}</${tag}>
    ${subtitle ? `<p class="terr-block-sub">${escapeHtml(subtitle)}</p>` : ""}
  `;
  col.appendChild(head);

  const normId = (v) => (/^\d+$/.test(String(v)) ? String(v).padStart(3, "0") : String(v));
  const rawCountries = Array.isArray(atlas?.countries) ? atlas.countries : [];
  const rawCountryById = new Map(rawCountries.map((c) => [c.id, c]));
  const refCode = referenceId ? normId(referenceId) : null;
  const countries =
    useRegions && Array.isArray(atlas?.regions)
      ? [
          ...atlas.regions.filter((r) => r && r.d).map((r) => ({ id: String(r.id), cx: r.cx, cy: r.cy, d: r.d })),
          ...(refCode && rawCountryById.has(refCode) ? [rawCountryById.get(refCode)] : []),
        ]
      : rawCountries;
  const W = Number(atlas?.width) || 640;
  const H = Number(atlas?.height) || 308;
  const countryById = new Map(countries.map((c) => [c.id, c]));

  const valid = (items || [])
    .filter((it) => it && it.id && Number.isFinite(Number(it.value)) && Number(it.value) > 0)
    .map((it) => {
      const id = normId(it.id);
      const members = Array.isArray(it.members) && it.members.length
        ? Array.from(new Set([id, ...it.members.map(normId)]))
        : [id];
      return {
        id,
        members,
        label: String(it.label || it.id),
        value: Number(it.value),
        pct: it.pct !== undefined && it.pct !== null ? Number(it.pct) : (totalForPct ? (Number(it.value) * 100) / totalForPct : null),
        yoyPct: it.yoyPct !== undefined && it.yoyPct !== null && Number.isFinite(Number(it.yoyPct)) ? Number(it.yoyPct) : null,
        extraRows: Array.isArray(it.extraRows) ? it.extraRows : null,
      };
    })
    .sort((a, b) => b.value - a.value)
    .map((it, idx) => ({ ...it, rank: idx + 1 }));

  if (!valid.length || !countries.length) {
    const empty = document.createElement("p");
    empty.className = "terr-block-sub";
    empty.textContent = emptyText;
    col.appendChild(empty);
    return col;
  }

  const scale = computeChoroplethScale(valid.map((it) => it.value), { mode: scaleMode });
  const dataById = new Map();
  for (const it of valid) {
    for (const mid of it.members) dataById.set(mid, it);
  }
  const topMarkers = valid
    .slice(0, Math.max(1, badgeCount))
    .map((it) => {
      const geo = countryById.get(it.id);
      return geo ? { ...it, cx: geo.cx, cy: geo.cy } : null;
    })
    .filter(Boolean);

  // Tighter default crop trims empty far-Pacific ocean margins so continents fill the frame
  const HOME_VB =
    initialViewBox && Number(initialViewBox.w) > 0 && Number(initialViewBox.h) > 0
      ? {
          x: Number(initialViewBox.x) || 0,
          y: Number(initialViewBox.y) || 0,
          w: Number(initialViewBox.w),
          h: Number(initialViewBox.h),
        }
      : { x: 26, y: 10, w: W - 52, h: ((W - 52) / W) * H };
  const vbAspect = HOME_VB.h / HOME_VB.w;
  const baseScale = HOME_VB.w / (W - 52);

  const stage = document.createElement("div");
  stage.className = "terr-wmap-stage";
  stage.setAttribute("tabindex", "0");
  stage.setAttribute("aria-label", `${ariaLabel}. Usa + y − para acercar o alejar, las flechas para desplazarte y 0 para restablecer.`);

  const pathsHtml = countries.map((c) => {
    const rec = dataById.get(c.id);
    const isRef = refCode && c.id === refCode;
    const fill = rec ? colorForScale(rec.value, scale, palette, EMPTY_FILL) : isRef ? REF_FILL : EMPTY_FILL;
    const cls = rec
      ? "terr-wmap-country is-data"
      : isRef
        ? "terr-wmap-country is-ref"
        : "terr-wmap-country";
    return `<path class="${cls}" data-iso="${escapeHtml(c.id)}" d="${c.d}" fill="${fill}"></path>`;
  }).join("");

  const svgWrap = document.createElement("div");
  svgWrap.className = "terr-wmap-canvas";
  svgWrap.innerHTML = `
    <svg class="terr-wmap-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${escapeHtml(ariaLabel)}">
      <g class="terr-wmap-countries">${pathsHtml}</g>
      <g class="terr-wmap-leaders" aria-hidden="true"></g>
      <g class="terr-wmap-badges"></g>
    </svg>
  `;

  const zoomControls = createMapZoomControls({
    onZoomIn: () => {
      focusedIso = null;
      zoomAround(1.55, null, null, true);
    },
    onZoomOut: () => {
      focusedIso = null;
      zoomAround(1 / 1.55, null, null, true);
    },
    onReset: () => {
      focusedIso = null;
      animateTo(HOME_VB);
      setHighlight(null);
      hideTooltip();
    },
  });

  const legendEl = document.createElement("div");
  legendEl.className = "terr-map-legend";
  legendEl.innerHTML = renderChoroplethLegendHtml({
    title: legendTitle,
    scale,
    paletteKey: palette,
    unit: valueMode === "pct" ? "%" : "",
  });

  stage.append(svgWrap, zoomControls.element, legendEl);
  const tooltip = createChartTooltip(stage);
  col.append(stage);
  if (footnote) {
    const fn = document.createElement("p");
    fn.className = "terr-wmap-footnote";
    fn.textContent = String(footnote);
    col.appendChild(fn);
  }

  // ── Interactive state: viewBox zoom/pan + dynamic inverse-scaled rank badges ──
  const svg = svgWrap.querySelector("svg");
  const leadersG = svg.querySelector(".terr-wmap-leaders");
  const badgesG = svg.querySelector(".terr-wmap-badges");

  const vb = { ...HOME_VB };
  let activeIso = null;
  let focusedIso = null;
  let animRaf = 0;

  function clampViewBox(x, y, w, h) {
    const cw = Math.max(HOME_VB.w / MAX_ZOOM, Math.min(HOME_VB.w, w));
    const ch = cw * vbAspect;
    const cx = Math.max(0, Math.min(W - cw, x));
    const cy = Math.max(0, Math.min(H - ch, y));
    return { x: cx, y: cy, w: cw, h: ch };
  }

  function renderBadges() {
    const scale = HOME_VB.w / vb.w;
    const inv = baseScale / Math.pow(scale, 0.82);
    const placed = resolveBadgeLayout(topMarkers, scale, W, H, baseScale, initialViewBox ? HOME_VB : null);
    const pillH = 14.0 * inv;
    const rx = 3.2 * inv;
    const fontSize = 8.8 * inv;
    const strokeW = 0.95 * inv;
    const leaderThresh = (5.5 * baseScale) / scale;

    const leaders = [];
    const badges = [];

    for (const m of placed) {
      const dist = Math.hypot(m.x - m.cx, m.y - m.cy);
      if (dist > leaderThresh) {
        leaders.push(
          `<line x1="${m.cx.toFixed(1)}" y1="${m.cy.toFixed(1)}" x2="${m.x.toFixed(1)}" y2="${m.y.toFixed(1)}" stroke="var(--sc-black)" stroke-opacity="0.38" stroke-width="${(0.8 * inv).toFixed(2)}" />` +
          `<circle cx="${m.cx.toFixed(1)}" cy="${m.cy.toFixed(1)}" r="${(1.6 * inv).toFixed(2)}" fill="var(--sc-black)" fill-opacity="0.7" stroke="var(--canvas)" stroke-width="${(0.65 * inv).toFixed(2)}" />`
        );
      }
      const isActive = activeIso !== null && m.members.includes(activeIso);
      const isTop1 = m.rank === 1;
      const badgeTxt =
        badgeMode === "value"
          ? valueMode === "pct"
            ? `${Math.round(m.value)}%`
            : fmtInt(m.value)
          : `${m.rank}.º`;
      const badgeW = Math.max(22.0, badgeTxt.length * 6.4 + 8.5) * inv;
      const valStr = valueMode === "pct" ? fmtPct(m.value) : `${fmtInt(m.value)}${unit ? ` ${unit}` : ""}`;
      const ariaTxt = `${m.rank}.º ${m.label}: ${valStr}`;
      badges.push(
        `<g class="terr-wmap-badge${isTop1 ? " is-lead" : ""}${isActive ? " is-active" : ""}" data-iso="${escapeHtml(m.id)}" tabindex="0" role="button" aria-label="${escapeHtml(ariaTxt)}" transform="translate(${m.x.toFixed(1)},${m.y.toFixed(1)})">` +
        `<rect x="${(-badgeW / 2).toFixed(2)}" y="${(-pillH / 2).toFixed(2)}" width="${badgeW.toFixed(2)}" height="${pillH.toFixed(2)}" rx="${rx.toFixed(2)}" stroke-width="${(isTop1 ? strokeW * 1.25 : strokeW).toFixed(2)}" />` +
        `<text y="${(fontSize * 0.36).toFixed(2)}" text-anchor="middle" font-size="${fontSize.toFixed(2)}">${escapeHtml(badgeTxt)}</text>` +
        `</g>`
      );
    }
    leadersG.innerHTML = leaders.join("");
    badgesG.innerHTML = badges.join("");
  }

  function applyViewBox(next) {
    const c = clampViewBox(next.x, next.y, next.w, next.h);
    vb.x = c.x;
    vb.y = c.y;
    vb.w = c.w;
    vb.h = c.h;
    svg.setAttribute("viewBox", `${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}`);
    const scale = HOME_VB.w / vb.w;
    const isZoomed = scale > 1.03;
    stage.classList.toggle("is-zoomed", isZoomed);
    zoomControls.sync({
      canZoomIn: scale < MAX_ZOOM - 0.05,
      canZoomOut: isZoomed,
      canReset: isZoomed,
    });
    renderBadges();
  }

  function animateTo(target, durationMs = 240) {
    if (animRaf) cancelAnimationFrame(animRaf);
    const goal = clampViewBox(target.x, target.y, target.w, target.h);
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || durationMs <= 0) {
      applyViewBox(goal);
      return;
    }
    const start = { ...vb };
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - t0) / durationMs);
      const ease = 1 - Math.pow(1 - p, 3);
      applyViewBox({
        x: start.x + (goal.x - start.x) * ease,
        y: start.y + (goal.y - start.y) * ease,
        w: start.w + (goal.w - start.w) * ease,
        h: start.h + (goal.h - start.h) * ease,
      });
      if (p < 1) animRaf = requestAnimationFrame(step);
      else animRaf = 0;
    };
    animRaf = requestAnimationFrame(step);
  }

  function zoomAround(factor, clientX = null, clientY = null, animate = false) {
    const rect = svg.getBoundingClientRect();
    const rx = clientX !== null && rect.width > 0 ? Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)) : 0.5;
    const ry = clientY !== null && rect.height > 0 ? Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)) : 0.5;
    const anchorX = vb.x + vb.w * rx;
    const anchorY = vb.y + vb.h * ry;
    const newW = Math.max(HOME_VB.w / MAX_ZOOM, Math.min(HOME_VB.w / MIN_ZOOM, vb.w / factor));
    const newH = newW * vbAspect;
    const next = { x: anchorX - newW * rx, y: anchorY - newH * ry, w: newW, h: newH };
    if (animate) animateTo(next);
    else applyViewBox(next);
  }

  function focusCountry(iso) {
    const geo = countryById.get(iso);
    if (!geo) return;
    if (focusedIso === iso && HOME_VB.w / vb.w > 1.5) {
      focusedIso = null;
      animateTo(HOME_VB);
      setHighlight(null);
      return;
    }
    focusedIso = iso;
    const targetScale = useRegions ? 2.1 : initialViewBox ? 2.2 : 3.4;
    const nw = HOME_VB.w / targetScale;
    const nh = nw * vbAspect;
    animateTo({ x: geo.cx - nw / 2, y: geo.cy - nh / 2, w: nw, h: nh });
    setHighlight(iso);
  }

  const escAttr = (val) => (typeof CSS !== "undefined" && typeof CSS.escape === "function" ? CSS.escape(val) : String(val).replace(/["\\]/g, "\\$&"));

  function setHighlight(iso) {
    const canonical = iso ? (dataById.get(iso)?.id || iso) : null;
    if (activeIso === canonical) return;
    if (activeIso) {
      const prevMembers = dataById.get(activeIso)?.members || [activeIso];
      for (const m of prevMembers) {
        svg.querySelector(`.terr-wmap-country[data-iso="${escAttr(m)}"]`)?.classList.remove("is-active");
      }
      svg.querySelector(`.terr-wmap-badge[data-iso="${escAttr(activeIso)}"]`)?.classList.remove("is-active");
    }
    activeIso = canonical;
    if (activeIso) {
      const nextMembers = dataById.get(activeIso)?.members || [activeIso];
      for (const m of nextMembers) {
        svg.querySelector(`.terr-wmap-country[data-iso="${escAttr(m)}"]`)?.classList.add("is-active");
      }
      svg.querySelector(`.terr-wmap-badge[data-iso="${escAttr(activeIso)}"]`)?.classList.add("is-active");
    }
  }

  function showTooltip(iso, clientX = null, clientY = null) {
    const rec = dataById.get(iso);
    const isRef = refCode && iso === refCode;
    if (!rec && !isRef) {
      hideTooltip();
      return;
    }
    const anchorEl = svg.querySelector(`.terr-wmap-country[data-iso="${iso}"]`);
    const posOpts = clientX !== null && clientY !== null
      ? { clientX, clientY }
      : (anchorEl ? { anchorEl, placement: "auto" } : { clientX: 0, clientY: 0 });

    if (rec) {
      const unitSuffix = unit ? ` ${unit}` : "";
      const primaryVal = valueMode === "pct" ? fmtPct(rec.value) : `${fmtInt(rec.value)}${unitSuffix}`;
      const rows = [
        {
          color: PRIMARY_COLOR,
          label: metricLabel,
          value: primaryVal,
          sub: valueMode !== "pct" && rec.pct !== null ? `(${fmtPct(rec.pct)})` : "",
        },
      ];
      if (rec.yoyPct !== null) {
        rows.push({
          label: "Var. interanual",
          value: fmtSignedPct(rec.yoyPct),
          isSub: true,
        });
      }
      if (Array.isArray(rec.extraRows)) {
        for (const extra of rec.extraRows) {
          if (extra && extra.label && extra.value !== undefined && extra.value !== null && extra.value !== "") {
            rows.push({
              label: String(extra.label),
              value: String(extra.value),
              sub: extra.sub ? String(extra.sub) : "",
              isSub: extra.isSub !== false,
              deltaClass: extra.deltaClass || "",
            });
          }
        }
      }
      tooltip.show({
        head: rec.label,
        tag: `${rec.rank}.º`,
        rows,
        accent: PRIMARY_COLOR,
        ...posOpts,
      });
    } else {
      tooltip.show({
        head: referenceLabel,
        accent: PRIMARY_COLOR,
        ...posOpts,
      });
    }
  }

  function hideTooltip() {
    tooltip.hide();
  }

  let dragState = null;

  svgWrap.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || HOME_VB.w / vb.w <= 1.03) return;
    dragState = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startVbX: vb.x,
      startVbY: vb.y,
    };
    svgWrap.setPointerCapture(e.pointerId);
    stage.classList.add("is-dragging");
  });

  svgWrap.addEventListener("pointermove", (e) => {
    if (dragState && dragState.id === e.pointerId) {
      const rect = svg.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const dx = ((e.clientX - dragState.startX) / rect.width) * vb.w;
        const dy = ((e.clientY - dragState.startY) / rect.height) * vb.h;
        if (Math.abs(e.clientX - dragState.startX) > 2 || Math.abs(e.clientY - dragState.startY) > 2) {
          hideTooltip();
        }
        applyViewBox({ x: dragState.startVbX - dx, y: dragState.startVbY - dy, w: vb.w, h: vb.h });
      }
      return;
    }
    const target = e.target?.closest?.("[data-iso]");
    const iso = target?.getAttribute("data-iso") || null;
    if (iso && (dataById.has(iso) || (refCode && iso === refCode))) {
      setHighlight(iso);
      showTooltip(iso, e.clientX, e.clientY);
    } else {
      setHighlight(null);
      hideTooltip();
    }
  });

  const endDrag = (e) => {
    if (!dragState || dragState.id !== e.pointerId) return;
    if (svgWrap.hasPointerCapture(e.pointerId)) svgWrap.releasePointerCapture(e.pointerId);
    dragState = null;
    stage.classList.remove("is-dragging");
  };
  svgWrap.addEventListener("pointerup", endDrag);
  svgWrap.addEventListener("pointercancel", endDrag);
  svgWrap.addEventListener("pointerleave", () => {
    if (!dragState) {
      setHighlight(null);
      hideTooltip();
    }
  });

  svgWrap.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      focusedIso = null;
      zoomAround(e.deltaY < 0 ? 1.28 : 1 / 1.28, e.clientX, e.clientY, false);
    },
    { passive: false }
  );

  svgWrap.addEventListener("dblclick", (e) => {
    e.preventDefault();
    focusedIso = null;
    if (HOME_VB.w / vb.w >= 3.8) animateTo(HOME_VB);
    else zoomAround(2.0, e.clientX, e.clientY, true);
  });

  stage.addEventListener("keydown", (e) => {
    const panStep = vb.w * 0.14;
    if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoomAround(1.4, null, null, true);
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      zoomAround(1 / 1.4, null, null, true);
    } else if (e.key === "0") {
      e.preventDefault();
      focusedIso = null;
      animateTo(HOME_VB);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      applyViewBox({ ...vb, x: vb.x - panStep });
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      applyViewBox({ ...vb, x: vb.x + panStep });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      applyViewBox({ ...vb, y: vb.y - panStep });
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      applyViewBox({ ...vb, y: vb.y + panStep });
    } else if (e.key === "Escape") {
      hideTooltip();
      setHighlight(null);
    }
  });

  badgesG.addEventListener("click", (e) => {
    const badge = e.target?.closest?.(".terr-wmap-badge[data-iso]");
    if (!badge) return;
    e.stopPropagation();
    focusCountry(badge.getAttribute("data-iso"));
  });
  badgesG.addEventListener("focusin", (e) => {
    const badge = e.target?.closest?.(".terr-wmap-badge[data-iso]");
    if (!badge) return;
    const iso = badge.getAttribute("data-iso");
    setHighlight(iso);
    showTooltip(iso);
  });
  badgesG.addEventListener("focusout", () => {
    setHighlight(null);
    hideTooltip();
  });
  badgesG.addEventListener("keydown", (e) => {
    const badge = e.target?.closest?.(".terr-wmap-badge[data-iso]");
    if (!badge) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      focusCountry(badge.getAttribute("data-iso"));
    }
  });

  applyViewBox(vb);
  return col;
}
