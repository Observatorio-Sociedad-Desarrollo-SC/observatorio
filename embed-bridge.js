/**
 * Observatorio Socioeconómico — Host-to-Iframe Accessibility Bridge (`obs:a11y`).
 *
 * Include with a single line on the host page alongside `<iframe class="obs-frame">`:
 *   <script src="https://<portal-host>/observatorio/embed-bridge.js" defer></script>
 *
 * Behavior-driven and resilient to widget upgrades:
 * - Measures exact host text-size ratio S_t in [1, 2] and line-height ratio S_l in [1, 2]
 *   (compatible with Elementor Ally and any accessibility toolbar modifying px, unitless,
 *   em, rem, or % typography on <html>).
 * - Scales each embedded iframe's height mathematically to round(baseH * S_t * S_l),
 *   matching the exact vertical growth of scaled typography without arbitrary caps.
 * - Watches hidden frames via ResizeObserver so tabs revealed while scaled snap to exact
 *   height immediately, and re-measures baseH on viewport resize.
 * - Detects contrast mode (`dark` / `light` / `high`) via computed body luminance & contrast
 *   style presence, skipping when the host already applies CSS `filter: invert(...)`.
 * - Forwards lightweight toggles (readable font, pause animations, highlight links, focus outline).
 * - Automatically resolves each iframe's target origin from its `src` (hosting/domain agnostic).
 */
(() => {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.__obsEmbedBridgeLoaded) return;
  window.__obsEmbedBridgeLoaded = true;

  const FRAME_SELECTOR = "iframe.obs-frame";
  const MIN_SCALE = 1;
  const MAX_SCALE = 2;
  const SCALE_EPSILON = 0.005;
  const html = document.documentElement;

  const parsePx = (val) => {
    const n = parseFloat(val);
    return Number.isFinite(n) && n > 0 ? n : null;
  };

  const clampScale = (val, min = MIN_SCALE, max = MAX_SCALE) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return 1;
    return Math.round(Math.max(min, Math.min(max, n)) * 10000) / 10000;
  };

  const parseLuminance = (colorStr) => {
    const m = String(colorStr || "").match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*[,/]\s*([\d.]+))?\s*\)/i);
    if (!m) return null;
    if (m[4] !== undefined && Number(m[4]) === 0) return null;
    return 0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3]);
  };

  const initialFontPx = Number(html.dataset.baseFontSize) || parsePx(getComputedStyle(html).fontSize) || 16;
  const initialComputedLinePx = parsePx(getComputedStyle(html).lineHeight);
  const initialLinePx = Number(html.dataset.baseLineHeight) || initialComputedLinePx || initialFontPx * 1.15;
  const initialUnitlessLine = initialFontPx > 0 ? initialLinePx / initialFontPx : 1.15;
  let initialBodyLum = document.body ? parseLuminance(getComputedStyle(document.body).backgroundColor) : null;

  const readContrast = () => {
    const rootFilter = `${html.style.filter || ""} ${getComputedStyle(html).filter || ""}`;
    if (/invert\(/i.test(rootFilter)) return null;

    const contrastStyle = document.getElementById("ea11y-widget-contrast-styles");
    const curBody = document.body;
    const bodyLum = curBody ? parseLuminance(getComputedStyle(curBody).backgroundColor) : null;
    if (initialBodyLum === null && bodyLum !== null && !contrastStyle) initialBodyLum = bodyLum;

    if (contrastStyle) {
      const css = contrastStyle.textContent || "";
      if (bodyLum !== null) {
        if (bodyLum < 10) return "high";
        if (bodyLum < 80) return "dark";
        if (bodyLum >= 200) return "light";
      }
      if (/background-color\s*:\s*(?:#000\b|#000000\b|rgb\(\s*0\s*,\s*0\s*,\s*0\s*\))/i.test(css)) return "high";
      if (/background-color\s*:\s*(?:#fff\b|#ffffff\b|rgb\(\s*255\s*,\s*255\s*,\s*255\s*\))/i.test(css)) return "light";
      return "dark";
    }

    if (bodyLum !== null && (initialBodyLum === null || initialBodyLum >= 180)) {
      if (bodyLum < 10) return "high";
      if (bodyLum < 80) return "dark";
    }
    return null;
  };

  const readLineScale = (textScale) => {
    const rawLh = (html.style.lineHeight || "").trim();
    if (!rawLh || rawLh === "normal" || rawLh === "inherit" || rawLh === "initial") {
      return 1;
    }

    let rawRatio = 1;
    if (/^[\d.]+px$/i.test(rawLh)) {
      const curPx = parsePx(rawLh);
      const basePx = Number(html.dataset.baseLineHeight) || initialLinePx;
      if (curPx && basePx > 0) rawRatio = curPx / basePx;
    } else if (/^\d*\.?\d+$/.test(rawLh)) {
      const unitless = parseFloat(rawLh);
      if (Number.isFinite(unitless) && unitless > 0 && initialUnitlessLine > 0) {
        rawRatio = unitless / initialUnitlessLine;
      }
    } else {
      const computedPx = parsePx(getComputedStyle(html).lineHeight);
      const expectedBasePx = initialLinePx * textScale;
      if (computedPx && expectedBasePx > 0) rawRatio = computedPx / expectedBasePx;
    }

    return Math.abs(rawRatio - 1) > SCALE_EPSILON ? clampScale(rawRatio) : 1;
  };

  const readHostA11yState = () => {
    const baseFont = Number(html.dataset.baseFontSize) || initialFontPx;
    const curFont = parsePx(getComputedStyle(html).fontSize) || baseFont;
    const rawFontRatio = baseFont > 0 ? curFont / baseFont : 1;
    const textScale = Math.abs(rawFontRatio - 1) > SCALE_EPSILON ? clampScale(rawFontRatio) : 1;
    const lineScale = readLineScale(textScale);
    const heightFactor = Math.round(textScale * lineScale * 10000) / 10000;

    return {
      textScale,
      lineScale,
      heightFactor,
      contrast: readContrast(),
      readableFont: Boolean(document.getElementById("ea11y-widget-readable-font-styles")),
      highlightLinks: Boolean(document.getElementById("ea11y-widget-highlight-links-styles")),
      pauseAnimations: Boolean(document.getElementById("ea11y-widget-pause-animations-styles")),
      focusOutline: Boolean(document.getElementById("ea11y-widget-focus-outline-styles")),
    };
  };

  const resolveFrameOrigin = (frame) => {
    const src = frame.getAttribute("src");
    if (!src) return null;
    try {
      const origin = new URL(src, window.location.href).origin;
      return origin && origin !== "null" ? origin : null;
    } catch {
      return null;
    }
  };

  let lastPayloadKey = "";
  let scheduled = false;
  const observedFrames = new WeakSet();

  const pushToFrame = (frame, state) => {
    const targetOrigin = resolveFrameOrigin(frame);
    if (!targetOrigin || !frame.contentWindow) return;
    const baseHeight = Number(frame.dataset.obsBaseHeight);
    const frameState = Number.isFinite(baseHeight) && baseHeight > 0 ? { ...state, baseHeight } : state;
    try {
      frame.contentWindow.postMessage({ type: "obs:a11y", state: frameState }, targetOrigin);
    } catch {
      // Frame may not be ready yet; it will re-sync on `obs:ready`
    }
  };

  const measureBaseHeight = (frame) => {
    const rect = frame.getBoundingClientRect();
    if (rect.width === 0) return null;
    if (frame.dataset.obsBaseHeight) {
      const stored = Number(frame.dataset.obsBaseHeight);
      if (Number.isFinite(stored) && stored > 0) return stored;
    }
    const prevInline = frame.style.height;
    if (prevInline) frame.style.height = "";
    const naturalH = Math.round(frame.getBoundingClientRect().height);
    if (prevInline) frame.style.height = prevInline;
    if (naturalH > 0) {
      frame.dataset.obsBaseHeight = String(naturalH);
      return naturalH;
    }
    return null;
  };

  const applyFrameHeight = (frame, state) => {
    const factor = Number(state?.heightFactor) || 1;
    if (factor <= 1 + SCALE_EPSILON) {
      if (frame.style.height) frame.style.height = "";
      delete frame.dataset.obsBaseHeight;
      return;
    }
    const baseH = measureBaseHeight(frame);
    if (!baseH) return;
    const targetH = Math.round(baseH * factor);
    const nextPx = `${targetH}px`;
    if (frame.style.height !== nextPx) {
      frame.style.height = nextPx;
    }
  };

  const frameResizeObserver =
    typeof ResizeObserver === "function"
      ? new ResizeObserver((entries) => {
          const state = readHostA11yState();
          for (const entry of entries) {
            const frame = entry.target;
            if (!frame || frame.tagName !== "IFRAME") continue;
            if (entry.contentRect.width > 0 && !frame.dataset.obsBaseHeight && state.heightFactor > 1 + SCALE_EPSILON) {
              applyFrameHeight(frame, state);
              pushToFrame(frame, state);
            }
          }
        })
      : null;

  const ensureObserved = (frame) => {
    if (!frameResizeObserver || observedFrames.has(frame)) return;
    observedFrames.add(frame);
    frameResizeObserver.observe(frame);
  };

  const syncFrame = (frame, state = readHostA11yState()) => {
    ensureObserved(frame);
    applyFrameHeight(frame, state);
    pushToFrame(frame, state);
  };

  const syncAll = (force = false) => {
    scheduled = false;
    const state = readHostA11yState();
    const key = JSON.stringify(state);
    if (!force && key === lastPayloadKey) return;
    lastPayloadKey = key;
    document.querySelectorAll(FRAME_SELECTOR).forEach((frame) => {
      syncFrame(frame, state);
    });
  };

  const scheduleSync = () => {
    if (scheduled) return;
    scheduled = true;
    (window.requestAnimationFrame || ((fn) => setTimeout(fn, 16)))(() => syncAll(false));
  };

  const observer = new MutationObserver(scheduleSync);
  observer.observe(html, {
    attributes: true,
    attributeFilter: ["style", "class", "data-base-font-size", "data-base-line-height"],
  });
  if (document.head) {
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
  }
  const observeBody = () => {
    if (document.body) {
      observer.observe(document.body, { attributes: true, attributeFilter: ["style", "class"] });
    }
  };
  observeBody();

  let resizeTimer = null;
  window.addEventListener(
    "resize",
    () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        resizeTimer = null;
        document.querySelectorAll(FRAME_SELECTOR).forEach((frame) => {
          delete frame.dataset.obsBaseHeight;
        });
        syncAll(true);
      }, 60);
    },
    { passive: true }
  );

  window.addEventListener("message", (event) => {
    if (event?.data?.type !== "obs:ready") return;
    const frames = document.querySelectorAll(FRAME_SELECTOR);
    for (const frame of frames) {
      if (frame.contentWindow === event.source) {
        const expectedOrigin = resolveFrameOrigin(frame);
        if (expectedOrigin && event.origin === expectedOrigin) {
          syncFrame(frame);
        }
        break;
      }
    }
  });

  document.addEventListener(
    "load",
    (event) => {
      const target = event?.target;
      if (target && target.tagName === "IFRAME" && target.matches?.(FRAME_SELECTOR)) {
        syncFrame(target);
      }
    },
    true
  );

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      () => {
        observeBody();
        syncAll(true);
      },
      { once: true }
    );
  } else {
    syncAll(true);
  }
})();
