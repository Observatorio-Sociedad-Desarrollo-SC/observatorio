/**
 * Internal shared primitives for segmented mirror rows, headers, legends, detail tabs, and paired tooltips.
 */

import { createAccessibleTabs } from "./dom.515bfffe.js";
import {
  buildDeltaStats,
  deltaClass,
  fmtInt,
  fmtPct,
  fmtSignedPct,
} from "./stats.26cf804d.js";
import { escapeHtml } from "./theme.5f229fee.js";

export function hasNum(v) {
  return v !== null && v !== undefined && Number.isFinite(Number(v));
}

export function renderLegendStripEl(legend = []) {
  const el = document.createElement("div");
  el.className = "viz-legend";
  el.setAttribute("aria-label", "Leyenda");
  el.innerHTML = (legend || [])
    .map(
      (it) =>
        `<span class="legend-item"><span class="swatch tone-${escapeHtml(it.tone || "blue")}" aria-hidden="true"></span><strong>${escapeHtml(it.label || "")}</strong></span>`
    )
    .join("");
  return el;
}

function renderSegBarTrackHtml({
  pct = 0,
  subPct = null,
  seg1Tone = "blue-deep",
  seg2Tone = "blue-light",
  fallbackTone = "blue",
  flip = false,
} = {}) {
  const widthPct = Math.max(0, Math.min(100, Number(pct) || 0));
  const widthStr = `${widthPct > 0 ? Math.max(0.8, widthPct).toFixed(1) : "0"}%`;
  if (hasNum(subPct)) {
    const s1 = Math.max(0, Math.min(100, Number(subPct)));
    const s2 = Math.max(0, 100 - s1);
    const wrapStyle = `--pct:${widthStr}`;
    const segs = flip
      ? `<span class="pair-seg tone-${escapeHtml(seg2Tone)}" style="--seg:${s2.toFixed(1)}%"></span><span class="pair-seg tone-${escapeHtml(seg1Tone)}" style="--seg:${s1.toFixed(1)}%"></span>`
      : `<span class="pair-seg tone-${escapeHtml(seg1Tone)}" style="--seg:${s1.toFixed(1)}%"></span><span class="pair-seg tone-${escapeHtml(seg2Tone)}" style="--seg:${s2.toFixed(1)}%"></span>`;
    return `<span class="pair-bar-wrap" style="${wrapStyle}">${segs}</span>`;
  }
  return `<span class="rank-bar-fill rank-fill-${escapeHtml(fallbackTone)}" style="--pct:${widthStr}"></span>`;
}

export function buildMirrorHeader({
  leftLabel = "Serie A",
  centerLabel = "Categoría",
  rightLabel = "Serie B",
  compact = false,
} = {}) {
  const head = document.createElement("div");
  head.className = `mirror-head${compact ? " is-compact" : ""}`;
  head.setAttribute("aria-hidden", "true");

  const leftWrap = document.createElement("span");
  leftWrap.className = `mirror-side is-left${compact ? " is-compact" : ""}`;
  const leftSpacer = document.createElement("span");
  leftSpacer.setAttribute("aria-hidden", "true");
  const lLbl = document.createElement("span");
  lLbl.className = "mirror-head-left";
  lLbl.textContent = leftLabel;
  leftWrap.append(leftSpacer, lLbl);

  const cLbl = document.createElement("span");
  cLbl.className = "mirror-head-center";
  cLbl.textContent = centerLabel;

  const rightWrap = document.createElement("span");
  rightWrap.className = `mirror-side is-right${compact ? " is-compact" : ""}`;
  const rLbl = document.createElement("span");
  rLbl.className = "mirror-head-right";
  rLbl.textContent = rightLabel;
  const rightSpacer = document.createElement("span");
  rightSpacer.setAttribute("aria-hidden", "true");
  rightWrap.append(rLbl, rightSpacer);

  head.append(leftWrap, cLbl, rightWrap);
  return head;
}

export function buildMirrorRow({
  label = "",
  sublabel = "",
  aW = 0,
  bW = 0,
  aSubPct = null,
  bSubPct = null,
  aText = "—",
  aSubText = "",
  bText = "—",
  bSubText = "",
  toneADeep = "green-deep",
  toneALight = "green-light",
  toneBDeep = "blue-deep",
  toneBLight = "blue-light",
  fallbackToneA = "green-deep",
  fallbackToneB = "blue-deep",
  interactive = true,
  active = false,
  dimmed = false,
  compact = false,
  title = "",
  ariaLabel = "",
  ariaPressed = null,
  dataset = null,
  onClick = null,
  focusableStatic = false,
} = {}) {
  const node = document.createElement(interactive ? "button" : "div");
  if (interactive) node.type = "button";
  else if (focusableStatic) node.tabIndex = 0;

  const classes = ["mirror-row"];
  if (compact) classes.push("is-compact");
  if (interactive) classes.push("is-interactive");
  if (active) classes.push("is-active");
  if (dimmed) classes.push("is-dimmed");
  node.className = classes.join(" ");

  if (title) node.title = title;
  if (ariaLabel) node.setAttribute("aria-label", ariaLabel);
  if (ariaPressed !== null && interactive) node.setAttribute("aria-pressed", String(ariaPressed));
  if (dataset) {
    for (const [k, v] of Object.entries(dataset)) node.dataset[k] = String(v);
  }

  const trackA = renderSegBarTrackHtml({
    pct: aW,
    subPct: aSubPct,
    seg1Tone: toneADeep,
    seg2Tone: toneALight,
    fallbackTone: fallbackToneA,
    flip: true,
  });
  const trackB = renderSegBarTrackHtml({
    pct: bW,
    subPct: bSubPct,
    seg1Tone: toneBDeep,
    seg2Tone: toneBLight,
    fallbackTone: fallbackToneB,
    flip: false,
  });

  const sideCls = compact ? " is-compact" : "";
  const aFigHtml = `<strong>${escapeHtml(aText ?? "—")}</strong>${aSubText ? ` <span class="mirror-pct-sub">${escapeHtml(aSubText)}</span>` : ""}`;
  const bFigHtml = `<strong>${escapeHtml(bText ?? "—")}</strong>${bSubText ? ` <span class="mirror-pct-sub">${escapeHtml(bSubText)}</span>` : ""}`;
  node.innerHTML = `
    <span class="mirror-side is-left${sideCls}">
      <span class="mirror-pct${sideCls}">${aFigHtml}</span>
      <span class="mirror-track is-left${sideCls}" aria-hidden="true">${trackA}</span>
    </span>
    <span class="mirror-center">
      <span class="mirror-name${sideCls}">${escapeHtml(label)}</span>
      ${sublabel ? `<span class="mirror-sub">${escapeHtml(sublabel)}</span>` : ""}
    </span>
    <span class="mirror-side is-right${sideCls}">
      <span class="mirror-track is-right${sideCls}" aria-hidden="true">${trackB}</span>
      <span class="mirror-pct${sideCls}">${bFigHtml}</span>
    </span>
  `;

  if (interactive && typeof onClick === "function") {
    node.addEventListener("click", onClick);
  }
  return node;
}

export function buildDetailHeader({
  titleId,
  backLabel = "Volver",
  groupLabel = "",
  title = "",
  titleRef = "",
  switchId,
  switchLabel = "Cambiar",
  switchItems = [],
  activeKey,
  onBack,
  onSwitch,
} = {}) {
  const head = document.createElement("header");
  head.className = "detail-head";

  const navRow = document.createElement("div");
  navRow.className = "detail-nav";

  const breadcrumb = document.createElement("nav");
  breadcrumb.className = "detail-breadcrumb";
  breadcrumb.setAttribute("aria-label", "Navegación de radiografía");
  const ol = document.createElement("ol");

  const liBack = document.createElement("li");
  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "detail-back-btn";
  backBtn.textContent = `← ${backLabel}`;
  backBtn.addEventListener("click", onBack);
  liBack.appendChild(backBtn);
  ol.appendChild(liBack);

  if (groupLabel) {
    const liGroup = document.createElement("li");
    const grpSpan = document.createElement("span");
    grpSpan.className = "detail-crumb-group";
    grpSpan.textContent = groupLabel;
    liGroup.appendChild(grpSpan);
    ol.appendChild(liGroup);
  }
  breadcrumb.appendChild(ol);

  const quickWrap = document.createElement("div");
  quickWrap.className = "detail-quick-switch";
  const swLbl = document.createElement("label");
  swLbl.htmlFor = switchId;
  swLbl.textContent = switchLabel;
  const swSelect = document.createElement("select");
  swSelect.id = switchId;
  for (const si of switchItems) {
    const opt = document.createElement("option");
    opt.value = String(si.key);
    opt.textContent = si.label;
    if (si.key === activeKey) opt.selected = true;
    swSelect.appendChild(opt);
  }
  swSelect.addEventListener("change", () => {
    const next = switchItems.find((x) => String(x.key) === swSelect.value);
    if (next && typeof onSwitch === "function") onSwitch(next.key);
  });
  quickWrap.append(swLbl, swSelect);
  navRow.append(breadcrumb, quickWrap);

  const titleWrap = document.createElement("div");
  titleWrap.className = "detail-title-wrap";
  const h3 = document.createElement("h3");
  h3.className = "detail-title";
  h3.id = titleId;
  h3.innerHTML = `${escapeHtml(title)}${titleRef ? ` <span>${escapeHtml(titleRef)}</span>` : ""}`;
  titleWrap.appendChild(h3);

  head.append(navRow, titleWrap);
  return { head, backBtn };
}

export function buildUnderlineTabs({ idPrefix, ariaLabel = "Secciones", tabs = [], activeId, onChange } = {}) {
  if (tabs.length <= 1) {
    const panelsWrap = document.createElement("div");
    panelsWrap.className = "detail-tabpanels";
    const singlePanel = document.createElement("div");
    singlePanel.className = "detail-tabpanel";
    if (tabs[0]?.node) singlePanel.appendChild(tabs[0].node);
    panelsWrap.appendChild(singlePanel);
    return { tablist: null, panelsWrap };
  }
  const { tablist, panelsWrap } = createAccessibleTabs({
    idPrefix,
    ariaLabel,
    tabs,
    activeId,
    onChange,
    tablistClass: "detail-tablist",
    tabClass: "detail-tab",
    panelsClass: "detail-tabpanels",
    panelClass: "detail-tabpanel",
    scrollTabIntoView: false,
    resetPanelsScroll: true,
  });
  return { tablist, panelsWrap };
}

export function buildPairStatStrip(item, metrics = {}) {
  const mA = metrics.a || {};
  const mB = metrics.b || {};
  const prevLabel = metrics.prevLabel ?? null;
  const shareSuffix = metrics.shareSuffix || "del total";
  const subStats = (hasVal, prevAbs, prevPct, yoyAbs, yoyPct, goodWhenPositive) => {
    if (!hasVal) return [];
    const hasAny = hasNum(prevAbs) || hasNum(yoyAbs);
    if (!hasAny) return [];
    return buildDeltaStats({
      prevAbs,
      prevPct,
      yoyAbs,
      yoyPct,
      prevLabel: hasNum(prevAbs) ? prevLabel : null,
      goodWhenPositive,
      mode: "absPct",
    });
  };
  return [
    {
      label: mA.label || "Serie A",
      tone: "green",
      value: hasNum(item.aVal) ? fmtInt(item.aVal) : "—",
      suffix: hasNum(item.aPct) ? `${fmtPct(item.aPct, false)} ${shareSuffix}` : "",
      stats: subStats(
        hasNum(item.aVal),
        item.aPrevAbs,
        item.aPrevPct,
        item.aYoyAbs,
        item.aYoyPct,
        Boolean(mA.higherBetter)
      ),
    },
    {
      label: mA.subLabel || "Subgrupo A",
      tone: "green",
      value: hasNum(item.aSubVal) ? fmtInt(item.aSubVal) : "—",
      suffix:
        hasNum(item.aSubPct) && hasNum(item.aVal)
          ? `${fmtPct(item.aSubPct, false)} de ${fmtInt(item.aVal)}`
          : "",
      stats: subStats(
        hasNum(item.aSubVal),
        item.aSubPrevAbs,
        item.aSubPrevPct,
        item.aSubYoyAbs,
        item.aSubYoyPct,
        Boolean(mA.subHigherBetter ?? mA.higherBetter)
      ),
    },
    {
      label: mB.label || "Serie B",
      tone: "blue",
      value: hasNum(item.bVal) ? fmtInt(item.bVal) : "—",
      suffix: hasNum(item.bPct) ? `${fmtPct(item.bPct, false)} ${shareSuffix}` : "",
      stats: subStats(
        hasNum(item.bVal),
        item.bPrevAbs,
        item.bPrevPct,
        item.bYoyAbs,
        item.bYoyPct,
        mB.higherBetter !== false
      ),
    },
    {
      label: mB.subLabel || "Subgrupo B",
      tone: "blue",
      value: hasNum(item.bSubVal) ? fmtInt(item.bSubVal) : "—",
      suffix:
        hasNum(item.bSubPct) && hasNum(item.bVal)
          ? `${fmtPct(item.bSubPct, false)} de ${fmtInt(item.bVal)}`
          : "",
      stats: subStats(
        hasNum(item.bSubVal),
        item.bSubPrevAbs,
        item.bSubPrevPct,
        item.bSubYoyAbs,
        item.bSubYoyPct,
        mB.subHigherBetter !== false
      ),
    },
  ];
}

export function buildPairTooltipSpec(item, metrics = {}, { defaultAccent = "green-deep" } = {}) {
  const mA = metrics.a || {};
  const mB = metrics.b || {};
  const rows = [];

  if (hasNum(item.aVal)) {
    rows.push({
      dot: true,
      tone: mA.tone || "green-deep",
      label: mA.label || "Serie A",
      value: fmtInt(item.aVal),
      sub: hasNum(item.aPct) ? `(${fmtPct(item.aPct, false)})` : "",
    });
  }
  if (!metrics.isProvisional && (hasNum(item.aSubVal) || hasNum(item.aSubPct))) {
    rows.push({
      label: mA.subShortLabel || mA.subLabel || "Subgrupo A",
      value: hasNum(item.aSubVal) ? fmtInt(item.aSubVal) : fmtPct(item.aSubPct, false),
      sub: hasNum(item.aSubVal) && hasNum(item.aSubPct) ? `(${fmtPct(item.aSubPct, false)})` : "",
      isSub: true,
    });
  }
  if (hasNum(item.aYoyPct)) {
    rows.push({
      label: "Var. interanual",
      value: fmtSignedPct(item.aYoyPct),
      deltaClass: deltaClass(item.aYoyPct, Boolean(mA.higherBetter)),
      isSub: true,
    });
  }

  const hasBlockA = rows.length > 0;
  if (hasNum(item.bVal)) {
    rows.push({
      dot: true,
      tone: mB.tone || "blue-deep",
      label: mB.label || "Serie B",
      value: fmtInt(item.bVal),
      sub: hasNum(item.bPct) ? `(${fmtPct(item.bPct, false)})` : "",
      section: hasBlockA,
    });
  }
  if (!metrics.isProvisional && (hasNum(item.bSubVal) || hasNum(item.bSubPct))) {
    rows.push({
      label: mB.subShortLabel || mB.subLabel || "Subgrupo B",
      value: hasNum(item.bSubVal) ? fmtInt(item.bSubVal) : fmtPct(item.bSubPct, false),
      sub: hasNum(item.bSubVal) && hasNum(item.bSubPct) ? `(${fmtPct(item.bSubPct, false)})` : "",
      isSub: true,
    });
  }
  if (hasNum(item.bYoyPct)) {
    rows.push({
      label: "Var. interanual",
      value: fmtSignedPct(item.bYoyPct),
      deltaClass: deltaClass(item.bYoyPct, mB.higherBetter !== false),
      isSub: true,
    });
  }

  return {
    head: item.label || "",
    accentTone: item.accentTone || defaultAccent,
    rows,
  };
}
