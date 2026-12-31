/**
 * Offline unit tests for HomeAssistant/config/www/card-layout.js.
 *
 *     node HomeAssistant/tools/test_card_layout.js
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { Element, WWW } = require("./fake_dom");

let pass = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++;
  else failures.push(label + (detail !== undefined ? ": " + JSON.stringify(detail) : ""));
}
function eq(label, got, want) {
  check(label, JSON.stringify(got) === JSON.stringify(want), { got, want });
}

function loadLayout() {
  const src = fs.readFileSync(path.join(WWW, "card-layout.js"), "utf8").replace(/^export /gm, "");
  const sandbox = {
    document: { createElement: (t) => new Element(t) },
    console,
  };
  vm.createContext(sandbox);
  vm.runInContext(
    src + "\n;globalThis.__exports = { VERSION, CARD_LAYOUT_CSS, createToolbarSplitLayout };",
    sandbox,
    { filename: "card-layout.js" }
  );
  return sandbox.__exports;
}

const mod = loadLayout();
const css = mod.CARD_LAYOUT_CSS;

check("VERSION is semver", /^\d+\.\d+\.\d+$/.test(mod.VERSION), mod.VERSION);
check(".cl-shell uses flex column layout",
  /\.cl-shell \{[^}]*display:\s*flex;\s*flex-direction:\s*column;/.test(css));
check(".cl-toolbar is invisible, non-absolute, and flex: none",
  /\.cl-toolbar \{[^}]*flex:\s*none;[^}]*background:\s*transparent;[^}]*border:\s*0;/.test(css)
    && !/\.cl-toolbar \{[^}]*position:\s*absolute/.test(css)
    && !/\.cl-toolbar \{[^}]*border-bottom/.test(css));
check(".cl-content creates no stacking isolation for mix-blend-mode",
  /\.cl-content \{[^}]*background:\s*transparent;/.test(css)
    && !/\.cl-content \{[^}]*z-index:/.test(css)
    && !/\.cl-content \{[^}]*isolation:/.test(css));
check("empty toolbar collapses via display: none",
  /\.cl-toolbar:empty,\s*\.cl-toolbar\.cl-empty \{\s*display:\s*none;\s*\}/.test(css));
check("empty toolbar resets reserve variable to 0px",
  /\.cl-shell\.cl-toolbar-empty \{\s*--cl-toolbar-reserve:\s*0px;\s*\}/.test(css));
check("no forbidden HA theme text variables",
  !/--(primary|secondary|disabled)-text-color/.test(css));

const parent = new Element("ha-card");
const split = mod.createToolbarSplitLayout(parent, {
  shellClass: "demo-shell",
  toolbarClass: "top-bar",
  contentClass: "stage-layer",
  ariaLabel: "Card toolbar",
});

check("shell is appended to parent", parent.children[0] === split.shell);
check("toolbar is Layer 1 (first child of shell)", split.shell.children[0] === split.toolbar);
check("content is Layer 2 (second child of shell)", split.shell.children[1] === split.content);
check("toolbar and content classes applied",
  split.shell.classList.contains("cl-shell")
    && split.shell.classList.contains("demo-shell")
    && split.toolbar.classList.contains("cl-toolbar")
    && split.toolbar.classList.contains("top-bar")
    && split.toolbar.getAttribute("aria-label") === "Card toolbar"
    && split.content.classList.contains("cl-content")
    && split.content.classList.contains("stage-layer"));
eq("initial empty toolbar marks cl-empty and cl-toolbar-empty",
  [split.toolbar.classList.contains("cl-empty"), split.shell.classList.contains("cl-toolbar-empty")],
  [true, true]);

const chip = new Element("div");
chip.hidden = true;
split.toolbar.appendChild(chip);
eq("hidden child keeps toolbar collapsed", split.syncToolbar(), false);
eq("hidden child keeps cl-empty classes",
  [split.toolbar.classList.contains("cl-empty"), split.shell.classList.contains("cl-toolbar-empty")],
  [true, true]);

chip.hidden = false;
eq("visible child expands toolbar", split.syncToolbar(), true);
eq("visible child removes cl-empty classes",
  [split.toolbar.classList.contains("cl-empty"), split.shell.classList.contains("cl-toolbar-empty")],
  [false, false]);

chip.hidden = true;
eq("hiding child collapses toolbar again", split.syncToolbar(), false);
eq("hiding child restores cl-empty classes",
  [split.toolbar.classList.contains("cl-empty"), split.shell.classList.contains("cl-toolbar-empty")],
  [true, true]);

if (failures.length) {
  console.log(failures.map((f) => "FAIL " + f).join("\n"));
  console.log("test_card_layout: " + failures.length + " failed, " + pass + " passed");
  process.exit(1);
}
console.log("test_card_layout: ok — " + pass + " checks");
