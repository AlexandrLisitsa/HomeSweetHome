/**
 * card-layout.js -- reusable two-layer split layout wrapper for custom cards.
 *
 *     import { CARD_LAYOUT_CSS, createToolbarSplitLayout } from "./card-layout.js?v=1.0.1";
 *
 * Separates a card's top toolbar (Layer 1, `.cl-toolbar`) from its main visual
 * content / canvas (Layer 2, `.cl-content`) using invisible, non-isolating
 * flex-column flow so the toolbar and content never overlap on mobile or
 * desktop, while mix-blend-mode continues blending directly against the card
 * background.
 *
 * Not a Lovelace resource: cards import it relative to /local/. The `?v=` in
 * each import is this file's VERSION; changing this file means bumping VERSION
 * and every card that imports it.
 */

export const VERSION = "1.0.1";

export const CARD_LAYOUT_CSS = `
.cl-shell {
  display: flex; flex-direction: column;
  width: 100%; min-width: 0;
  box-sizing: border-box;
  --cl-toolbar-reserve: 44px;
}
.cl-shell.cl-toolbar-empty {
  --cl-toolbar-reserve: 0px;
}
.cl-toolbar {
  flex: none;
  display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px;
  padding: 10px 14px 4px;
  background: transparent;
  border: 0;
  box-shadow: none;
  box-sizing: border-box;
}
.cl-toolbar:empty, .cl-toolbar.cl-empty {
  display: none;
}
.cl-content {
  flex: 1 1 auto;
  min-width: 0; min-height: 0;
  background: transparent;
  border: 0;
  box-sizing: border-box;
}
.narrow .cl-toolbar {
  padding: 8px 10px 4px;
  gap: 6px;
}
@media (max-width: 600px) {
  .cl-toolbar {
    padding: 8px 10px 4px;
    gap: 6px;
  }
}
`;

export function createToolbarSplitLayout(parent, opts) {
  const o = opts || {};
  const makeEl = (tag, cls, target) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (target) target.appendChild(el);
    return el;
  };
  const shell = makeEl("div", "cl-shell" + (o.shellClass ? " " + o.shellClass : ""), parent);
  const toolbar = makeEl(o.toolbarTag || "header", "cl-toolbar" + (o.toolbarClass ? " " + o.toolbarClass : ""), shell);
  if (o.ariaLabel) toolbar.setAttribute("aria-label", o.ariaLabel);
  const content = makeEl("div", "cl-content" + (o.contentClass ? " " + o.contentClass : ""), shell);

  const syncToolbar = () => {
    const hasVisible = Array.from(toolbar.children || []).some((el) => !el.hidden);
    toolbar.classList.toggle("cl-empty", !hasVisible);
    shell.classList.toggle("cl-toolbar-empty", !hasVisible);
    return hasVisible;
  };

  syncToolbar();
  return { shell, toolbar, content, syncToolbar };
}
