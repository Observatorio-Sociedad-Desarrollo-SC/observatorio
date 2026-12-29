/**
 * Safe iframe embed helpers: origin-validated host accessibility sync (`obs:a11y`)
 * and embed detection using the Origin API with a safe `new URL()` fallback rejecting "null".
 */

const ALLOWED_EMBED_HOSTS = ["https://sociedad-desarrollo.com", "https://www.sociedad-desarrollo.com"];
const ALLOWED_CONTRAST_MODES = new Set(["dark", "light", "high"]);
let activeA11yCleanup = null;

function extractOrigin(candidate) {
  try {
    return Origin.from(candidate);
  } catch (err) {
    if (typeof MessageEvent !== "undefined" && candidate instanceof MessageEvent) {
      return Origin.from(candidate.origin);
    }
    throw err;
  }
}

function getEffectiveAllowlist(allowlist = ALLOWED_EMBED_HOSTS) {
  if (typeof location !== "undefined" && location.origin && location.origin !== "null") {
    return [...allowlist, location.origin];
  }
  return allowlist;
}

function isAllowedParentOrigin(candidateUrl, allowlist = ALLOWED_EMBED_HOSTS) {
  if (!candidateUrl) return false;
  const effective = getEffectiveAllowlist(allowlist);
  try {
    if ("Origin" in globalThis) {
      const candidate = extractOrigin(candidateUrl);
      if (candidate.opaque) return false;
      return effective.some((allowed) => candidate.isSameOrigin(Origin.from(allowed)));
    }
    const parsed = new URL(candidateUrl);
    if (parsed.origin === "null") return false;
    return effective.some((allowed) => new URL(allowed).origin === parsed.origin);
  } catch {
    return false;
  }
}

function resolveEmbedTargetOrigin(referrer = typeof document !== "undefined" ? document.referrer : "") {
  const candidates = [];
  if (referrer) candidates.push(referrer);
  if (typeof location !== "undefined" && location.ancestorOrigins?.length) {
    candidates.push(location.ancestorOrigins[0]);
  }
  for (const cand of candidates) {
    if (!isAllowedParentOrigin(cand)) continue;
    try {
      return new URL(cand).origin;
    } catch {
      continue;
    }
  }
  return null;
}

function syncDesktopShellFlag(root = typeof document !== "undefined" ? document.documentElement : null) {
  if (!root || typeof window === "undefined") return;
  const factor = Number(root.style.getPropertyValue("--a11y-height-factor")) || 1;
  if (root.dataset.a11yScaled !== "true" || factor <= 1.005) {
    delete root.dataset.a11yDesktopShell;
    return;
  }
  const hostBaseH = Number(root.dataset.a11yBaseHeight);
  const unscaledH = Number.isFinite(hostBaseH) && hostBaseH > 0
    ? hostBaseH
    : Math.round(window.innerHeight / factor);
  const isDesktop = window.innerWidth >= 960 && unscaledH >= 540 && window.innerWidth / Math.max(1, unscaledH) >= 1.245;
  if (isDesktop) root.dataset.a11yDesktopShell = "true";
  else delete root.dataset.a11yDesktopShell;
}

export function isEmbedded() {
  return typeof document !== "undefined" && document.documentElement.dataset.embed === "true";
}

function clampNumber(value, min, max, decimals = 2) {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  const factor = 10 ** decimals;
  return Math.round(Math.max(min, Math.min(max, num)) * factor) / factor;
}

/**
 * Applies a normalized, vendor-agnostic accessibility state onto `<html>` via
 * `data-a11y-*` attributes and CSS custom properties. Passing `{}` or `null` resets all overrides.
 */
function applyEmbedA11yState(state, root = typeof document !== "undefined" ? document.documentElement : null) {
  if (!root) return;
  const s = state && typeof state === "object" ? state : {};

  const textScale = s.textScale === undefined || s.textScale === null ? 1 : (clampNumber(s.textScale, 1, 2, 4) ?? 1);
  if (textScale > 1.005) {
    root.dataset.a11yTextScale = String(textScale);
    root.style.setProperty("--a11y-text-scale", String(textScale));
  } else {
    delete root.dataset.a11yTextScale;
    root.style.removeProperty("--a11y-text-scale");
  }

  let rawLineScale = s.lineScale;
  if ((rawLineScale === undefined || rawLineScale === null) && s.lineHeight !== undefined && s.lineHeight !== null && s.lineHeight !== false) {
    rawLineScale = s.lineHeight === true ? 1.5 : Number(s.lineHeight) / 1.5;
  }
  const lineScale = rawLineScale === undefined || rawLineScale === null ? 1 : (clampNumber(rawLineScale, 1, 2, 4) ?? 1);
  if (lineScale > 1.005) {
    root.dataset.a11yLineHeight = "true";
    root.style.setProperty("--a11y-line-scale", String(lineScale));
  } else {
    delete root.dataset.a11yLineHeight;
    root.style.removeProperty("--a11y-line-scale");
  }

  // `heightFactor` reflects actual host iframe height growth (sent by embed-bridge.js);
  // default to 1 when omitted so unresized standalone embeds do not shrink `2.4dvh / heightFactor`.
  const heightFactor = s.heightFactor !== undefined && s.heightFactor !== null
    ? (clampNumber(s.heightFactor, 1, 4, 4) ?? 1)
    : 1;
  const baseHeight = s.baseHeight !== undefined && s.baseHeight !== null
    ? clampNumber(s.baseHeight, 100, 10000, 0)
    : null;
  if (baseHeight) root.dataset.a11yBaseHeight = String(baseHeight);
  else delete root.dataset.a11yBaseHeight;
  if (textScale > 1.005 || lineScale > 1.005 || heightFactor > 1.005) {
    root.dataset.a11yScaled = "true";
    root.style.setProperty("--a11y-height-factor", String(heightFactor));
  } else {
    delete root.dataset.a11yScaled;
    root.style.removeProperty("--a11y-height-factor");
    delete root.dataset.a11yBaseHeight;
  }
  syncDesktopShellFlag(root);

  const contrast = typeof s.contrast === "string" ? s.contrast.trim().toLowerCase() : "";
  if (ALLOWED_CONTRAST_MODES.has(contrast)) {
    root.dataset.a11yContrast = contrast;
  } else {
    delete root.dataset.a11yContrast;
  }

  if (s.readableFont) root.dataset.a11yReadableFont = "true";
  else delete root.dataset.a11yReadableFont;

  if (s.highlightLinks) root.dataset.a11yLinks = "true";
  else delete root.dataset.a11yLinks;

  if (s.pauseAnimations) root.dataset.a11yMotion = "reduce";
  else delete root.dataset.a11yMotion;

  if (s.focusOutline) root.dataset.a11yFocus = "true";
  else delete root.dataset.a11yFocus;

  if (typeof window !== "undefined") {
    const schedule = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (fn) => setTimeout(fn, 16);
    schedule(() => window.dispatchEvent(new Event("resize")));
  }
}

/**
 * Listens for origin-validated `obs:a11y` postMessage updates from the host page
 * (e.g., Elementor Ally bridge on sociedad-desarrollo.com) and announces `obs:ready`.
 */
export function enableEmbedA11ySync({ allowlist = ALLOWED_EMBED_HOSTS } = {}) {
  if (typeof window === "undefined" || !isEmbedded()) return () => {};
  if (activeA11yCleanup) return activeA11yCleanup;

  const onMessage = (event) => {
    const data = event?.data;
    if (!data || typeof data !== "object" || data.type !== "obs:a11y") return;
    if (!isAllowedParentOrigin(event.origin, allowlist)) return;
    applyEmbedA11yState(data.reset ? null : data.state);
  };

  const onResize = () => syncDesktopShellFlag();
  window.addEventListener("message", onMessage);
  window.addEventListener("resize", onResize, { passive: true });

  const targetOrigin = resolveEmbedTargetOrigin();
  if (targetOrigin && window.parent && window.parent !== window) {
    try {
      window.parent.postMessage({ type: "obs:ready" }, targetOrigin);
    } catch {}
  }

  activeA11yCleanup = () => {
    window.removeEventListener("message", onMessage);
    window.removeEventListener("resize", onResize);
    activeA11yCleanup = null;
  };
  return activeA11yCleanup;
}
