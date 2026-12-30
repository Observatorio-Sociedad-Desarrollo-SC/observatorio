/**
 * Internal pure-DOM / SVG element builders and safe inline rich-text helpers.
 * Single source of truth for DOM element creation and safe inline rich-text rendering.
 */

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * Create an HTML element.
 * Accepts either `el(tag, className, attrs)` or `el(tag, attrsObj, children)`.
 */
export function el(tag, classOrAttrs = "", attrsOrChildren = null) {
  const node = document.createElement(tag);
  if (typeof classOrAttrs === "string") {
    if (classOrAttrs) node.className = classOrAttrs;
    if (attrsOrChildren && typeof attrsOrChildren === "object" && !Array.isArray(attrsOrChildren) && !(attrsOrChildren instanceof Node)) {
      for (const [k, v] of Object.entries(attrsOrChildren)) {
        if (v !== undefined && v !== null && v !== false) node.setAttribute(k, String(v));
      }
    }
    return node;
  }
  if (classOrAttrs && typeof classOrAttrs === "object") {
    for (const [k, v] of Object.entries(classOrAttrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") node.className = v;
      else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2).toLowerCase(), v);
      else node.setAttribute(k, String(v));
    }
  }
  if (attrsOrChildren !== null && attrsOrChildren !== undefined) {
    for (const child of Array.isArray(attrsOrChildren) ? attrsOrChildren : [attrsOrChildren]) {
      if (child === null || child === undefined || child === false) continue;
      node.append(typeof child === "string" ? document.createTextNode(child) : child);
    }
  }
  return node;
}

/**
 * Create an SVG namespaced element with attributes.
 */
export function svgEl(tag, attrs = null) {
  const node = document.createElementNS(SVG_NS, tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== undefined && v !== null) node.setAttribute(k, String(v));
    }
  }
  return node;
}

/**
 * Safe inline rich-text renderer supporting ONLY `<br>`, `<strong>`, `<em>`, `<span translate="no">`.
 */
export function appendSafeInlineText(parent, htmlStr) {
  const str = String(htmlStr ?? "");
  const decodeEntities = (txt) =>
    txt.replace(/&(gt|lt|amp|quot|nbsp);/gi, (_, ent) => {
      const k = ent.toLowerCase();
      if (k === "gt") return ">";
      if (k === "lt") return "<";
      if (k === "amp") return "&";
      if (k === "quot") return '"';
      if (k === "nbsp") return "\u00a0";
      return _;
    });
  const tokenRe = /(<br\s*\/?>|<strong\b[^>]*>|<\/strong>|<em\b[^>]*>|<\/em>|<span\b[^>]*\btranslate=["']no["'][^>]*>|<\/span>)/gi;
  const stack = [parent];
  let lastIndex = 0;
  let match;
  while ((match = tokenRe.exec(str)) !== null) {
    if (match.index > lastIndex) {
      stack[stack.length - 1].appendChild(
        document.createTextNode(decodeEntities(str.slice(lastIndex, match.index)))
      );
    }
    const lower = match[0].toLowerCase();
    if (lower.startsWith("<br")) {
      stack[stack.length - 1].appendChild(document.createElement("br"));
    } else if (lower.startsWith("<strong")) {
      const node = document.createElement("strong");
      stack[stack.length - 1].appendChild(node);
      stack.push(node);
    } else if (lower.startsWith("<em")) {
      const node = document.createElement("em");
      stack[stack.length - 1].appendChild(node);
      stack.push(node);
    } else if (lower.startsWith("<span")) {
      const node = document.createElement("span");
      node.setAttribute("translate", "no");
      stack[stack.length - 1].appendChild(node);
      stack.push(node);
    } else if (lower === "</strong>" || lower === "</em>" || lower === "</span>") {
      const expected = lower.slice(2, -1);
      if (stack.length > 1 && stack[stack.length - 1].tagName.toLowerCase() === expected) {
        stack.pop();
      }
    }
    lastIndex = tokenRe.lastIndex;
  }
  if (lastIndex < str.length) {
    stack[stack.length - 1].appendChild(
      document.createTextNode(decodeEntities(str.slice(lastIndex)))
    );
  }
}

/**
 * Format an optional statistical source tag in parentheses (`(Padrón Municipal)`).
 */
export function formatSourceMeta(source) {
  return source ? `(${source})` : "";
}

/**
 * Append a muted parenthetical source `<span>` onto a heading element when `source` is provided.
 */
export function appendSourceMeta(parent, source) {
  const meta = formatSourceMeta(source);
  if (!meta) return;
  parent.appendChild(document.createTextNode(" "));
  const span = document.createElement("span");
  span.textContent = meta;
  parent.appendChild(span);
}

/**
 * Unified block card shell enforcing one typography hierarchy across all dashboards:
 * `.block-title` + `.block-sub` header and optional `.block-note` footer.
 */
export function createBlockCard({ title = null, subtitle = null, note = null, className = "", headingTag = "h3" } = {}) {
  const card = el("article", className ? `card ${className}` : "card");
  let header = null;
  if (title || subtitle) {
    header = el("header", "card-header");
    if (title) {
      const h = el(headingTag === "h4" ? "h4" : "h3", "block-title");
      h.textContent = String(title);
      header.appendChild(h);
    }
    if (subtitle) {
      const p = el("p", "block-sub card-subtitle");
      p.textContent = String(subtitle);
      header.appendChild(p);
    }
    card.appendChild(header);
  }
  const footer = note ? el("footer", "card-note block-note") : null;
  if (footer) footer.textContent = String(note);
  return { card, header, footer };
}

/**
 * Shared accessible ARIA tablist + `hidden="until-found"` panels controller with keyboard navigation
 * (ArrowLeft/Right, Home/End), `focusgroup` progressive enhancement, and find-in-page (`beforematch`).
 */
export function createAccessibleTabs({
  idPrefix = "tab",
  ariaLabel = "Secciones",
  tabs = [],
  activeId = null,
  onChange = null,
  tablistClass = "detail-tablist",
  tabClass = "detail-tab",
  panelsClass = "detail-tabpanels",
  panelClass = "detail-tabpanel",
  scrollTabIntoView = false,
  resetPanelsScroll = false,
} = {}) {
  const tablist = el("div", tablistClass, {
    role: "tablist",
    focusgroup: "tablist nomemory",
    "aria-label": ariaLabel,
  });
  const panelsWrap = el("div", panelsClass);

  const initialId = activeId && tabs.some((t) => t.id === activeId) ? activeId : tabs[0]?.id;
  const tabBtns = [];
  const tabPanels = [];

  const selectTab = (targetId, { focus = false, scroll = scrollTabIntoView } = {}) => {
    for (let i = 0; i < tabs.length; i++) {
      const isSel = tabs[i].id === targetId;
      const btn = tabBtns[i];
      const pnl = tabPanels[i];
      btn.setAttribute("aria-selected", String(isSel));
      btn.tabIndex = isSel ? 0 : -1;
      btn.toggleAttribute("focusgroupstart", isSel);
      if (isSel) {
        pnl.removeAttribute("hidden");
        pnl.tabIndex = 0;
        if (resetPanelsScroll) panelsWrap.scrollTop = 0;
        if (scroll && typeof btn.scrollIntoView === "function") {
          try { btn.scrollIntoView({ block: "nearest", inline: "nearest", container: "nearest" }); }
          catch { btn.scrollIntoView({ block: "nearest", inline: "nearest" }); }
        }
        if (focus) btn.focus({ preventScroll: true });
      } else {
        pnl.hidden = "until-found";
        pnl.removeAttribute("tabindex");
      }
    }
    if (typeof onChange === "function") onChange(targetId);
  };

  for (const t of tabs) {
    const isSel = t.id === initialId;
    const panelId = `${idPrefix}-panel-${t.id}`;
    const btn = el("button", tabClass, {
      type: "button",
      id: `${idPrefix}-${t.id}`,
      role: "tab",
      "aria-selected": String(isSel),
      "aria-controls": panelId,
    });
    btn.tabIndex = isSel ? 0 : -1;
    if (isSel) btn.setAttribute("focusgroupstart", "");
    btn.textContent = t.label;
    btn.addEventListener("click", () => selectTab(t.id, { focus: false, scroll: scrollTabIntoView }));
    tablist.appendChild(btn);
    tabBtns.push(btn);

    const pnl = el("div", panelClass, {
      id: panelId,
      role: "tabpanel",
      "aria-labelledby": btn.id,
    });
    if (isSel) pnl.tabIndex = 0;
    else pnl.hidden = "until-found";
    pnl.addEventListener("beforematch", () => selectTab(t.id, { focus: false, scroll: scrollTabIntoView }));
    if (t.node instanceof Node) pnl.appendChild(t.node);
    panelsWrap.appendChild(pnl);
    tabPanels.push(pnl);
  }

  tablist.addEventListener("keydown", (e) => {
    const curIdx = tabBtns.indexOf(document.activeElement);
    if (curIdx < 0) return;
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (curIdx + 1) % tabBtns.length;
    else if (e.key === "ArrowLeft") nextIdx = (curIdx - 1 + tabBtns.length) % tabBtns.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = tabBtns.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      selectTab(tabs[nextIdx].id, { focus: true, scroll: scrollTabIntoView });
    }
  });

  return { tablist, panelsWrap, selectTab };
}
