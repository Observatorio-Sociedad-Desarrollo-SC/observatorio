/**
 * Bottom-tangent proportional nested circles strip (`nestedCirclesStrip`).
 */

import { appendSafeInlineText, el, svgEl } from "./dom.a018970d.js";
import { fmtInt, fmtPct } from "./stats.7f12c366.js";
import { createChartTooltip } from "./svg-core.9e4eb3a2.js";
import { PRIMARY_COLOR, sequentialToneStep } from "./theme.aa3fd86f.js";

let _ncDescSeq = 0;

export function nestedCirclesStrip({
  groups = [],
  ariaLabel = "Comparativa proporcional anidada",
} = {}) {
  const validCount = (groups || []).filter((g) => Array.isArray(g?.levels) && g.levels.length).length;
  const wrapCls = [
    "nested-circles-strip",
    validCount === 1 ? "nested-circles-strip--single" : "",
    validCount >= 3 ? "nested-circles-strip--cols-3" : "",
  ].filter(Boolean).join(" ");
  const wrap = el("div", wrapCls, { role: "region", "aria-label": ariaLabel });
  const tooltip = createChartTooltip(wrap);
  const groupCards = [];
  const allItems = [];

  const W = 172;
  const H = 172;
  const R = 80;
  const cx = 86;
  const bottomY = 166;

  const clearAllActive = () => {
    for (const it of allItems) {
      it.circle.classList.remove("is-active");
      it.li.classList.remove("is-active");
    }
    tooltip.hide();
  };

  for (const grp of groups || []) {
    const tone = ["green", "teal", "blue"].includes(grp?.tone) ? grp.tone : "blue";
    const levels = Array.isArray(grp?.levels) ? grp.levels : [];
    if (!levels.length) continue;

    const card = el("div", `nested-circles-group nested-circles-group--${tone}`);
    groupCards.push(card);
    const head = el("div", "nc-head");
    const hTitle = el("div", "block-title nc-title");
    hTitle.textContent = String(grp.title || "");
    head.appendChild(hTitle);
    if (grp.subtitle) {
      const hSub = el("div", "block-sub nc-sub");
      hSub.textContent = String(grp.subtitle);
      head.appendChild(hSub);
    }
    card.appendChild(head);

    const stage = el("div", "nc-stage");
    const descId = `nc-desc-${++_ncDescSeq}`;
    const svg = svgEl("svg", {
      class: "nc-svg",
      viewBox: `0 0 ${W} ${H}`,
      preserveAspectRatio: "xMidYMid meet",
      role: "graphics-document",
      "aria-roledescription": "gráfico de círculos proporcionales",
      "aria-label": grp.ariaLabel || grp.title || "Círculos proporcionales anidados",
      "aria-describedby": descId,
    });

    const descEl = svgEl("desc", { id: descId });
    const baseLabel = String(levels[0]?.label || "total");
    descEl.textContent = `Círculos concéntricos de área proporcional sobre ${baseLabel}: ${levels
      .map((l) => String(l?.label || ""))
      .filter(Boolean)
      .join(", ")}. Usa Tab para explorar cada nivel y Escape para cerrar el detalle.`;
    svg.appendChild(descEl);

    const rootValue = Number(levels[0]?.value);
    const hasRootValue = Number.isFinite(rootValue) && rootValue > 0;

    const geom = levels.map((lvl, i) => {
      const hasExplicitShare = lvl?.sharePct !== null && lvl?.sharePct !== undefined && Number.isFinite(Number(lvl.sharePct));
      const numVal = Number(lvl?.value);
      const computedShare =
        i === 0
          ? 100
          : hasExplicitShare
            ? Number(lvl.sharePct)
            : hasRootValue && Number.isFinite(numVal)
              ? (numVal / rootValue) * 100
              : 0;
      const share = Math.max(0, Math.min(1, Number.isFinite(computedShare) ? computedShare / 100 : 0));
      const valueText =
        lvl?.valueText !== null && lvl?.valueText !== undefined && lvl?.valueText !== ""
          ? String(lvl.valueText)
          : Number.isFinite(numVal)
            ? fmtInt(numVal)
            : "—";
      const r = R * Math.sqrt(share);
      const cy = bottomY - r;
      const topY = bottomY - 2 * r;
      const toneStep = sequentialToneStep(i, levels.length);
      return {
        lvl,
        i,
        share,
        sharePct: computedShare,
        valueText,
        r,
        cy,
        topY,
        ...toneStep,
      };
    });

    const getAccent = () => {
      const val = getComputedStyle(card).getPropertyValue("--nc-deep").trim();
      return val || PRIMARY_COLOR;
    };

    const showTipFor = (g, targetEl, preferSide = "right") => {
      const { lvl, i, sharePct, valueText } = g;
      const valStr = lvl.unitLabel ? `${valueText} ${lvl.unitLabel}` : valueText;
      const rows = [{ color: getAccent(), label: "Volumen", value: valStr }];
      if (i > 0) {
        rows.push({
          label: `% sobre ${levels[0]?.label || "total"}`,
          value: fmtPct(sharePct, false),
          isSub: true,
        });
      }
      if (lvl.shareOfParentPct !== null && lvl.shareOfParentPct !== undefined && lvl.parentLabel) {
        rows.push({
          label: `% sobre ${lvl.parentLabel}`,
          value: fmtPct(lvl.shareOfParentPct, false),
          isSub: true,
        });
      }
      if (Array.isArray(lvl.extraRows)) {
        for (const extra of lvl.extraRows) {
          if (extra && extra.label && extra.value !== undefined && extra.value !== null && extra.value !== "") {
            rows.push({
              label: String(extra.label),
              value: String(extra.value),
              sub: extra.sub ? String(extra.sub) : "",
              isSub: extra.isSub !== false,
              section: Boolean(extra.section),
              deltaClass: extra.deltaClass || "",
            });
          }
        }
      }
      tooltip.show({
        head: String(lvl.label || ""),
        rows,
        accent: getAccent(),
      });

      const ttRect = tooltip.element.getBoundingClientRect();
      const wrapRect = wrap.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const stageRect = stage.getBoundingClientRect();
      const targetRect = targetEl?.getBoundingClientRect() || stageRect;

      const gap = 8;
      const siblingGap = 6;
      const pad = 4;
      const sameRowSiblings = groupCards
        .filter((sib) => sib !== card)
        .map((sib) => sib.getBoundingClientRect())
        .filter((r) => r.top < stageRect.bottom && r.bottom > stageRect.top);

      const isSingle = groupCards.length === 1;
      const boundsEl = isSingle ? (wrap.closest(".visual-col, .obs-view") || document.documentElement) : null;
      const boundsRect = boundsEl ? boundsEl.getBoundingClientRect() : null;
      const rightLimit = isSingle
        ? Math.min(window.innerWidth, boundsRect.right) - 8
        : Math.min(
            wrapRect.right - pad,
            ...sameRowSiblings.filter((r) => r.left >= stageRect.right - 2).map((r) => r.left - siblingGap),
          );
      const leftLimit = isSingle
        ? Math.max(0, boundsRect.left) + 8
        : Math.max(
            wrapRect.left + pad,
            ...sameRowSiblings.filter((r) => r.right <= stageRect.left + 2).map((r) => r.right + siblingGap),
          );

      const order = isSingle && stageRect.right + gap + ttRect.width > rightLimit
        ? ["left", "right"]
        : [preferSide, preferSide === "right" ? "left" : "right"];
      let placed = false;
      let leftPx = pad;
      let topPx = 0;

      for (const side of order) {
        if (side === "right" && stageRect.right + gap + ttRect.width <= rightLimit) {
          leftPx = stageRect.right - wrapRect.left + gap;
          placed = true;
          break;
        }
        if (side === "left" && stageRect.left - gap - ttRect.width >= leftLimit) {
          leftPx = stageRect.left - wrapRect.left - ttRect.width - gap;
          placed = true;
          break;
        }
      }

      if (placed) {
        const midY = targetRect.top + targetRect.height / 2 - wrapRect.top;
        const maxTop = Math.max(0, wrapRect.height - ttRect.height);
        topPx = Math.max(0, Math.min(maxTop, midY - ttRect.height / 2));
      } else {
        leftPx = Math.max(
          pad,
          Math.min(
            wrapRect.width - ttRect.width - pad,
            stageRect.left + stageRect.width / 2 - wrapRect.left - ttRect.width / 2,
          ),
        );
        topPx =
          cardRect.top - ttRect.height - 10 >= 8
            ? cardRect.top - wrapRect.top - ttRect.height - 10
            : cardRect.bottom - wrapRect.top + 8;
      }

      tooltip.element.style.insetInlineStart = `${leftPx.toFixed(0)}px`;
      tooltip.element.style.insetBlockStart = `${topPx.toFixed(0)}px`;
    };

    const lastIdx = geom.length - 1;
    const legend = el("ul", "nc-legend", { role: "list" });
    const items = [];

    for (const g of geom) {
      const { lvl, i, sharePct, valueText, r, cy, fillPct, strokePct, strokeTonePct } = g;
      const valStr = `${valueText}${lvl.unitLabel ? ` ${lvl.unitLabel}` : ""}`;
      const ariaParts = [`${lvl.label || ""}: ${valStr}`];
      if (i === 0) ariaParts.push("100%");
      else ariaParts.push(`${fmtPct(sharePct, false)} sobre ${levels[0]?.label || "total"}`);
      if (lvl.shareOfParentPct !== null && lvl.shareOfParentPct !== undefined && lvl.parentLabel) {
        ariaParts.push(`${fmtPct(lvl.shareOfParentPct, false)} sobre ${lvl.parentLabel}`);
      }
      if (Array.isArray(lvl.extraRows)) {
        for (const extra of lvl.extraRows) {
          if (extra && extra.label && extra.value !== undefined && extra.value !== null && extra.value !== "") {
            ariaParts.push(`${extra.label} ${extra.value}`);
          }
        }
      }
      const circle = svgEl("circle", {
        cx: cx.toFixed(1),
        cy: cy.toFixed(2),
        r: r.toFixed(2),
        class: i === lastIdx ? "nc-ring is-innermost" : "nc-ring",
        tabindex: "0",
        role: "graphics-symbol",
        "aria-label": ariaParts.join(", "),
      });
      circle.style.setProperty("--nc-fill-pct", `${fillPct}%`);
      circle.style.setProperty("--nc-stroke-pct", `${strokePct}%`);
      circle.style.setProperty("--nc-stroke-tone-pct", `${strokeTonePct}%`);
      svg.appendChild(circle);

      const li = el("li", "nc-leg-item");
      const swatch = el("span", i === lastIdx ? "nc-leg-swatch is-innermost" : "nc-leg-swatch", { "aria-hidden": "true" });
      swatch.style.setProperty("--nc-fill-pct", `${fillPct}%`);
      swatch.style.setProperty("--nc-stroke-pct", `${strokePct}%`);
      swatch.style.setProperty("--nc-stroke-tone-pct", `${strokeTonePct}%`);

      const textWrap = el("span", "nc-leg-text");
      const nameEl = el("strong", "nc-leg-name");
      nameEl.textContent = String(lvl.shortLabel || lvl.label || "");
      const valEl = el("span", "nc-leg-val");
      valEl.textContent = i === 0 ? valueText : `${valueText} · ${fmtPct(sharePct, false)}`;
      textWrap.append(nameEl, valEl);
      li.append(swatch, textWrap);
      legend.appendChild(li);

      const item = { g, circle, li };
      items.push(item);
      allItems.push(item);
    }

    const setActive = (activeIt, targetEl = null, preferSide = "right") => {
      if (!activeIt) {
        clearAllActive();
        return;
      }
      for (const it of allItems) {
        const on = it === activeIt;
        it.circle.classList.toggle("is-active", on);
        it.li.classList.toggle("is-active", on);
      }
      showTipFor(activeIt.g, targetEl, preferSide);
    };

    for (const it of items) {
      it.circle.addEventListener("pointerenter", () => setActive(it, it.circle, "left"));
      it.circle.addEventListener("pointerleave", () => setActive(null));
      it.circle.addEventListener("focus", () => setActive(it, it.circle, "left"));
      it.circle.addEventListener("blur", () => setActive(null));
      it.circle.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") setActive(null);
      });

      it.li.addEventListener("pointerenter", () => setActive(it, it.li, "right"));
      it.li.addEventListener("pointerleave", () => setActive(null));
    }

    stage.append(svg, legend);
    card.appendChild(stage);

    if (grp.caption) {
      const cap = el("p", "nc-caption");
      appendSafeInlineText(cap, grp.caption);
      card.appendChild(cap);
    }

    wrap.appendChild(card);
  }

  return wrap;
}
