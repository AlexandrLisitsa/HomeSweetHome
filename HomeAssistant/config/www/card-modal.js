/**
 * card-modal.js -- the fullscreen modal wrapper shared by custom cards.
 *
 *     import { CARD_MODAL_CSS, openCardModal } from "./card-modal.js?v=1.0.0";
 *     import { CARD_MODAL_CSS, renderCardModalShell, detectMobileAppSafeTop } from "./card-modal.js?v=1.0.0";
 *
 * Every modal is always fullscreen (100vw x 100dvh, border-radius: 0) on both
 * desktop and mobile. The close button lives on the LEFT of a persistent header
 * bar (.cm-head), separated by a divider and spacing from the modal body
 * (.cm-body), so it never collides with card content or slides under mobile
 * status bars / notches.
 *
 * Not a Lovelace resource: cards import it relative to /local/. The `?v=` in
 * each import is this file's VERSION; changing this file means bumping VERSION
 * and every card that imports it.
 */

export const VERSION = "1.0.0";

export const CARD_MODAL_CSS = `
dialog.cm-dialog, .cm-overlay {
  color-scheme: dark;
  --cm-safe-top: max(
    var(--safe-area-inset-top, var(--app-safe-area-inset-top, env(safe-area-inset-top, 0px))),
    var(--cm-safe-top-min, 0px)
  );
  --cm-safe-right: var(--safe-area-inset-right, var(--app-safe-area-inset-right, env(safe-area-inset-right, 0px)));
  --cm-safe-bottom: var(--safe-area-inset-bottom, var(--app-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)));
  --cm-safe-left: var(--safe-area-inset-left, var(--app-safe-area-inset-left, env(safe-area-inset-left, 0px)));
}
dialog.cm-dialog {
  position: fixed; inset: 0; margin: 0;
  width: 100vw; height: 100dvh;
  max-width: none; max-height: none;
  padding: 0; border: 0; border-radius: 0;
  overflow: hidden; box-sizing: border-box;
  background: var(--cm-bg, #0c0f16); color: var(--cm-text, #ececec);
  box-shadow: none;
  opacity: 1; transform: scale(1);
  transition: opacity 0.18s ease, transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}
@starting-style {
  dialog.cm-dialog[open] { opacity: 0; transform: scale(0.985); }
}
dialog.cm-dialog[open] { display: flex; flex-direction: column; }
dialog.cm-dialog[hidden] { display: none !important; }
dialog.cm-dialog::backdrop {
  background: rgba(5, 7, 12, 0.78);
  backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
}
.cm-overlay {
  position: fixed; inset: 0; z-index: 9998;
  margin: 0; padding: 0;
  width: 100vw; height: 100dvh;
  background: var(--cm-bg, #0c0f16);
  box-sizing: border-box;
  display: flex; flex-direction: column;
}
.cm-overlay[hidden] { display: none !important; }
.cm-shell {
  flex: 1 1 auto; min-height: 0;
  width: 100%; height: 100%;
  max-width: none; max-height: none;
  margin: 0; padding: 0; border: 0; border-radius: 0; box-shadow: none;
  background: var(--cm-bg, #0c0f16); color: var(--cm-text, #ececec);
  display: flex; flex-direction: column;
  overflow: hidden; box-sizing: border-box;
}
.cm-head {
  flex: none; display: flex; flex-wrap: wrap; align-items: center;
  gap: 10px 16px;
  padding: calc(12px + var(--cm-safe-top)) calc(20px + var(--cm-safe-right)) 12px calc(16px + var(--cm-safe-left));
  background: rgba(12, 15, 22, 0.96);
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
  box-sizing: border-box;
}
.cm-head-left {
  display: flex; align-items: center; gap: 12px; min-width: 0; flex: 1 1 auto;
  color: var(--cm-text, #ececec);
  font: 600 15px/20px var(--paper-font-body1_-_font-family, 'IBM Plex Sans', system-ui, sans-serif);
}
.cm-close {
  position: static; flex: none; appearance: none;
  width: 38px; height: 38px; border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(255, 255, 255, 0.08);
  color: #ffffff; cursor: pointer;
  display: inline-flex; align-items: center; justify-content: center;
  font-size: 18px; line-height: 1; padding: 0;
  transition: background 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
}
.cm-close:hover { background: rgba(255, 255, 255, 0.16); border-color: rgba(255, 255, 255, 0.34); transform: scale(1.04); }
.cm-close:focus-visible { outline: 2px solid #ffffff; outline-offset: 2px; }
.cm-head-sep {
  flex: none; width: 1px; height: 22px;
  background: rgba(255, 255, 255, 0.12);
}
.cm-head-icon { --mdc-icon-size: 20px; color: rgba(255, 255, 255, 0.78); flex: none; }
.cm-head-title { min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.cm-head-actions {
  flex: none; display: inline-flex; align-items: center; gap: 8px;
  margin-left: auto;
}
.cm-tabs {
  display: flex; align-items: center; gap: 4px; padding: 3px;
  border-radius: 11px; overflow-x: auto; scrollbar-width: none;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.cm-tabs::-webkit-scrollbar { display: none; }
.cm-tab {
  appearance: none; border: 0; border-radius: 8px; padding: 6px 14px;
  background: transparent; color: rgba(255, 255, 255, 0.66); cursor: pointer;
  white-space: nowrap;
  font: 500 13px/18px var(--paper-font-body1_-_font-family, 'IBM Plex Sans', system-ui, sans-serif);
  transition: background 0.15s ease, color 0.15s ease;
}
.cm-tab:hover { color: #fff; background: rgba(255, 255, 255, 0.08); }
.cm-tab.active { background: rgba(255, 255, 255, 0.16); color: #fff; font-weight: 600; }
.cm-tab:focus-visible { outline: 2px solid #ffffff; outline-offset: 1px; }
.cm-body {
  flex: 1 1 auto; min-height: 0;
  overflow: auto; overscroll-behavior: contain;
  box-sizing: border-box;
  --tv-safe-top: 0px; --tv-safe-bottom: 0px;
}
.cm-body > * { display: block; width: 100%; }
dialog.cm-dialog:not(.fill) .cm-body,
.cm-shell:not(.fill) .cm-body {
  padding: 16px calc(20px + var(--cm-safe-right)) calc(28px + var(--cm-safe-bottom)) calc(20px + var(--cm-safe-left));
}
.cm-stack { display: flex; flex-direction: column; gap: 12px; width: 100%; }
.cm-stack > * { display: block; width: 100%; }
dialog.cm-dialog.fill .cm-body,
.cm-shell.fill .cm-body {
  --p2s-height: 100%; overflow: hidden;
  padding: 0 var(--cm-safe-right) var(--cm-safe-bottom) var(--cm-safe-left);
}
dialog.cm-dialog.fill .cm-body > *,
.cm-shell.fill .cm-body > * { height: 100%; }
@media (max-width: 720px) {
  .cm-head {
    padding: calc(10px + var(--cm-safe-top)) calc(14px + var(--cm-safe-right)) 10px calc(12px + var(--cm-safe-left));
    gap: 10px 10px;
  }
  .cm-close { width: 40px; height: 40px; }
  .cm-tabs { order: 3; width: 100%; }
  dialog.cm-dialog:not(.fill) .cm-body,
  .cm-shell:not(.fill) .cm-body {
    padding: 14px calc(10px + var(--cm-safe-right)) calc(24px + var(--cm-safe-bottom)) calc(10px + var(--cm-safe-left));
  }
}
@media (prefers-reduced-motion: reduce) {
  dialog.cm-dialog, .cm-close, .cm-tab { transition: none; }
}
`;

export function detectMobileAppSafeTop(el) {
  if (typeof window === "undefined" || !el || !el.style || typeof el.style.setProperty !== "function") {
    return false;
  }
  const ua = (typeof navigator !== "undefined" && navigator.userAgent) ? navigator.userAgent : "";
  const isApp = Boolean(
    window.externalApp
    || (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.getExternalAuth)
    || /Home\s*Assistant/i.test(ua)
    || (typeof window.matchMedia === "function" && window.matchMedia("(display-mode: standalone)").matches)
  );
  const isSmallOrTouch = (
    typeof window.matchMedia === "function"
    && (window.matchMedia("(max-width: 900px)").matches || window.matchMedia("(pointer: coarse)").matches)
  ) || (typeof window.innerWidth === "number" && window.innerWidth > 0 && window.innerWidth <= 900);
  if (isApp && isSmallOrTouch) {
    el.style.setProperty("--cm-safe-top-min", "44px");
    return true;
  }
  if (typeof el.style.removeProperty === "function") el.style.removeProperty("--cm-safe-top-min");
  return false;
}

export function syncModalDialog(dialog, open, onCancel) {
  if (!dialog) return;
  if (open) {
    detectMobileAppSafeTop(dialog);
    dialog.hidden = false;
    if (typeof onCancel === "function" && !dialog._cmCancelBound) {
      dialog._cmCancelBound = true;
      dialog.addEventListener("cancel", (ev) => {
        ev.preventDefault();
        if (typeof dialog._cmOnCancel === "function") dialog._cmOnCancel();
      });
    }
    if (typeof onCancel === "function") dialog._cmOnCancel = onCancel;
    if (typeof dialog.showModal === "function" && !dialog.open) {
      dialog.showModal();
    }
  } else {
    if (dialog.open && typeof dialog.close === "function") dialog.close();
    dialog.hidden = true;
  }
}

export function openCardModal(root, opts) {
  const o = opts || {};
  const tabs = Array.isArray(o.tabs) && o.tabs.length ? o.tabs : null;
  const activeTab = tabs ? (tabs.find((t) => t.id === o.activeTabId) || tabs[0]) : null;
  const initialFill = !!(activeTab ? activeTab.panel_fill : o.fill);
  const ghostMs = o.ghostMs != null ? o.ghostMs : 600;
  let currentHass = o.hass || null;
  let closed = false;

  const makeEl = (tag, cls, parent) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (parent) parent.appendChild(node);
    return node;
  };

  const cls = "cm-dialog panel" + (initialFill ? " fill" : "") + (tabs ? " tabbed" : "");
  const dialog = makeEl("dialog", cls, root);
  dialog.setAttribute("aria-label", o.ariaLabel || o.title || "Console");
  detectMobileAppSafeTop(dialog);

  const head = makeEl("header", "cm-head panel-head", dialog);
  const hLeft = makeEl("div", "cm-head-left panel-head-left", head);

  const closeBtn = makeEl("button", "cm-close panel-close", hLeft);
  closeBtn.type = "button";
  closeBtn.setAttribute("aria-label", "Close");
  makeEl("ha-icon", null, closeBtn).setAttribute("icon", "mdi:close");

  const sep = makeEl("span", "cm-head-sep", hLeft);
  sep.setAttribute("aria-hidden", "true");

  if (o.icon) {
    const ico = makeEl("ha-icon", "cm-head-icon panel-head-icon", hLeft);
    ico.setAttribute("icon", o.icon);
  }
  const titleEl = makeEl("span", "cm-head-title panel-head-title", hLeft);
  titleEl.textContent = o.title || "";

  const tabBtns = [];
  if (tabs) {
    const tabBar = makeEl("div", "cm-tabs panel-tabs", head);
    tabBar.setAttribute("role", "tablist");
    for (const t of tabs) {
      const btn = makeEl("button", "cm-tab panel-tab", tabBar);
      btn.type = "button";
      btn.setAttribute("role", "tab");
      btn.dataset.tab = t.id;
      btn.textContent = t.label;
      btn.addEventListener("click", () => runMountTab(t));
      tabBtns.push({ id: t.id, btn });
    }
  }

  const body = makeEl("div", "cm-body panel-body", dialog);
  const cards = [];
  let activeCard = null;

  const ctrl = {
    dialog,
    head,
    body,
    cards,
    get card() { return activeCard; },
    setHass(hass) {
      currentHass = hass;
      for (const c of cards) {
        if (c) c.hass = hass;
      }
    },
    close() {
      if (closed) return;
      closed = true;
      if (dialog.open && typeof dialog.close === "function") dialog.close();
      if (dialog.parentNode) dialog.parentNode.removeChild(dialog);
      if (typeof o.onClose === "function") o.onClose(ctrl);
    },
  };

  closeBtn.addEventListener("click", () => ctrl.close());

  const opened = Date.now();
  const fresh = () => Date.now() - opened < ghostMs;
  dialog.addEventListener("click", (ev) => {
    if (!fresh()) return;
    if (ev.target && ev.target.classList && ev.target.classList.contains("cm-tab")) return;
    ev.stopPropagation();
    if (typeof ev.stopImmediatePropagation === "function") ev.stopImmediatePropagation();
    ev.preventDefault();
  }, true);

  const defaultMountTab = (tab) => {
    const defs = Array.isArray(tab.cards) && tab.cards.length
      ? tab.cards
      : [{ panel: tab.panel, panel_config: tab.panel_config }];
    const container = defs.length > 1 ? makeEl("div", "cm-stack panel-stack", body) : body;
    const mounted = [];
    for (const def of defs) {
      if (!def.panel || !window.customElements || !window.customElements.get(def.panel)) continue;
      const c = document.createElement(def.panel);
      if (typeof def.setConfig === "function") def.setConfig(c);
      else if (typeof c.setConfig === "function") c.setConfig(def.panel_config || {});
      container.appendChild(c);
      mounted.push(c);
    }
    return mounted;
  };

  const runMountTab = (tab) => {
    body.innerHTML = "";
    cards.length = 0;
    activeCard = null;
    dialog.classList.toggle("fill", !!tab.panel_fill);
    for (const tb of tabBtns) {
      const active = tb.id === tab.id;
      tb.btn.classList.toggle("active", active);
      tb.btn.setAttribute("aria-selected", active ? "true" : "false");
    }
    const mounted = typeof o.mountTab === "function"
      ? o.mountTab(tab, body, ctrl)
      : defaultMountTab(tab);
    const list = Array.isArray(mounted) ? mounted : (mounted ? [mounted] : []);
    for (const c of list) {
      if (!c) continue;
      if (typeof c.addEventListener === "function") {
        c.addEventListener("close-panel", () => ctrl.close());
      }
      if (currentHass) c.hass = currentHass;
      cards.push(c);
    }
    activeCard = cards[0] || null;
    body.scrollTop = 0;
  };

  if (activeTab) {
    runMountTab(activeTab);
  } else {
    runMountTab({ id: "main", panel: o.panel, panel_config: o.panel_config, panel_fill: o.fill });
  }

  dialog.addEventListener("click", (ev) => {
    if (ev.target === dialog && !fresh()) ctrl.close();
  });
  dialog.addEventListener("close", () => {
    ctrl.close();
  });

  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
  return ctrl;
}

export function renderCardModalShell(opts) {
  const o = opts || {};
  const shellClass = o.shellClass || "";
  const closeClass = o.closeClass || "";
  const closeAttrs = o.closeAttrs || "";
  const closeContent = o.closeContent !== undefined ? o.closeContent : "×";
  const ariaAttr = o.ariaLabelledBy
    ? ' aria-labelledby="' + o.ariaLabelledBy + '"'
    : (o.ariaLabel ? ' aria-label="' + o.ariaLabel + '"' : "");
  const actionsHtml = o.actionsHtml ? '<div class="cm-head-actions">' + o.actionsHtml + '</div>' : "";
  const tabsHtml = o.tabsHtml || "";
  const titleHtml = o.titleHtml || "";
  const bodyHtml = o.bodyHtml || "";
  const fillPrefix = o.fill ? "fill " : "";
  return (
    '<div class="cm-shell ' + fillPrefix + shellClass + '" role="dialog" aria-modal="true"' + ariaAttr + ">"
    + '<div class="cm-head">'
    + '<div class="cm-head-left">'
    + '<button type="button" class="cm-close' + (closeClass ? " " + closeClass : "") + '"'
    + (closeAttrs ? " " + closeAttrs : "") + ">" + closeContent + "</button>"
    + '<span class="cm-head-sep" aria-hidden="true"></span>'
    + titleHtml
    + "</div>"
    + actionsHtml
    + tabsHtml
    + "</div>"
    + '<div class="cm-body">' + bodyHtml + "</div>"
    + "</div>"
  );
}
