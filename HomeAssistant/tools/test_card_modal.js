/**
 * Offline unit tests for HomeAssistant/config/www/card-modal.js.
 *
 *     node HomeAssistant/tools/test_card_modal.js
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { Element, ShadowRoot0, CustomEvent0, Event0, fire, WWW } = require("./fake_dom");

let pass = 0;
const failures = [];
function check(label, ok, detail) {
  if (ok) pass++;
  else failures.push(label + (detail !== undefined ? ": " + JSON.stringify(detail) : ""));
}
function eq(label, got, want) {
  check(label, JSON.stringify(got) === JSON.stringify(want), { got, want });
}

function loadModal(extra) {
  const src = fs.readFileSync(path.join(WWW, "card-modal.js"), "utf8").replace(/^export /gm, "");
  let now = 10000;
  class FakeDate extends Date {
    constructor(...args) { if (args.length) super(...args); else super(now); }
    static now() { return now; }
  }
  const sandbox = {
    Date: FakeDate,
    CustomEvent: CustomEvent0,
    Event: Event0,
    window: {
      customElements: { get: () => undefined },
      matchMedia: () => ({ matches: false }),
      innerWidth: 1440,
    },
    navigator: { userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
    document: {
      createElement: (t) => new Element(t),
    },
    console,
    Math,
    JSON,
    __advance: (ms) => { now += ms; },
  };
  Object.assign(sandbox, extra || {});
  vm.createContext(sandbox);
  vm.runInContext(
    src + "\n;globalThis.__exports = { VERSION, CARD_MODAL_CSS, detectMobileAppSafeTop, syncModalDialog, openCardModal, renderCardModalShell };",
    sandbox,
    { filename: "card-modal.js" }
  );
  return { mod: sandbox.__exports, sandbox };
}

/* --- CSS contract ---------------------------------------------------------- */
{
  const { mod } = loadModal();
  const css = mod.CARD_MODAL_CSS;
  check("VERSION is semver", /^\d+\.\d+\.\d+$/.test(mod.VERSION), mod.VERSION);
  check("dialog.cm-dialog is fullscreen 100vw x 100dvh",
    /dialog\.cm-dialog \{[^}]*width:\s*100vw;[^}]*height:\s*100dvh;/.test(css));
  check("dialog.cm-dialog has border-radius: 0",
    /dialog\.cm-dialog \{[^}]*border-radius:\s*0;/.test(css));
  check("dialog.cm-dialog sets color-scheme: dark",
    /dialog\.cm-dialog, \.cm-overlay \{[^}]*color-scheme:\s*dark;/.test(css));
  check("dialog.cm-dialog[hidden] forces display: none !important",
    /dialog\.cm-dialog\[hidden\] \{[^}]*display:\s*none !important;/.test(css));
  check(".cm-overlay is fullscreen 100vw x 100dvh",
    /\.cm-overlay \{[^}]*width:\s*100vw;[^}]*height:\s*100dvh;/.test(css));
  check(".cm-shell fills 100% with no max-width or border-radius",
    /\.cm-shell \{[^}]*max-width:\s*none;[^}]*max-height:\s*none;[^}]*border-radius:\s*0;/.test(css));
  check("no compact shrunken dialog variant in shared CSS", !/\.compact\b/.test(css));
  for (const side of ["top", "right", "bottom", "left"]) {
    check("safe-area token defined for " + side,
      css.includes(`--safe-area-inset-${side}`)
        && css.includes(`--app-safe-area-inset-${side}`)
        && css.includes(`env(safe-area-inset-${side}, 0px)`));
  }
  check("--cm-safe-top honors --cm-safe-top-min floor",
    css.includes("--cm-safe-top-min, 0px"));
  check("no forbidden HA theme text variables",
    !/--(primary|secondary|disabled)-text-color/.test(css));
  check(".cm-head includes --cm-safe-top padding",
    /\.cm-head \{[^}]*calc\(12px \+ var\(--cm-safe-top\)\)/.test(css));
  check("mobile .cm-head preserves --cm-safe-top padding",
    /@media \(max-width: 720px\) \{[\s\S]*calc\(10px \+ var\(--cm-safe-top\)\)/.test(css));
  check(".cm-body zeros tv safe-area vars to avoid double padding",
    /\.cm-body \{[^}]*--tv-safe-top:\s*0px;[^}]*--tv-safe-bottom:\s*0px;/.test(css));
  check("fill mode passes --p2s-height: 100%",
    /dialog\.cm-dialog\.fill \.cm-body,[\s\S]*--p2s-height:\s*100%;/.test(css));
  check("zero backdrop-filter in CARD_MODAL_CSS", !/backdrop-filter/i.test(css));
}

/* --- detectMobileAppSafeTop ------------------------------------------------ */
{
  const pc = loadModal();
  const elPc = new Element("dialog");
  eq("desktop PC does not force --cm-safe-top-min", pc.mod.detectMobileAppSafeTop(elPc), false);
  eq("desktop PC keeps --cm-safe-top-min unset", elPc.style.getPropertyValue("--cm-safe-top-min"), "");

  const androidApp = loadModal({
    window: {
      externalApp: {},
      matchMedia: (q) => ({ matches: q.includes("max-width: 900px") }),
      innerWidth: 390,
    },
    navigator: { userAgent: "Mozilla/5.0 Linux Android" },
  });
  const elAndroid = new Element("dialog");
  eq("Android HA companion app enables --cm-safe-top-min", androidApp.mod.detectMobileAppSafeTop(elAndroid), true);
  eq("Android HA companion app sets 44px floor", elAndroid.style.getPropertyValue("--cm-safe-top-min"), "44px");

  const uaApp = loadModal({
    window: {
      matchMedia: () => ({ matches: false }),
      innerWidth: 412,
    },
    navigator: { userAgent: "HomeAssistant/2026.12 Android" },
  });
  const elUa = new Element("dialog");
  eq("HomeAssistant UA on mobile width enables --cm-safe-top-min", uaApp.mod.detectMobileAppSafeTop(elUa), true);
  eq("HomeAssistant UA sets 44px floor", elUa.style.getPropertyValue("--cm-safe-top-min"), "44px");

  const desktopApp = loadModal({
    window: {
      externalApp: {},
      matchMedia: () => ({ matches: false }),
      innerWidth: 1440,
    },
    navigator: { userAgent: "HomeAssistant Desktop" },
  });
  const elDesk = new Element("dialog");
  eq("large desktop viewport does not force --cm-safe-top-min", desktopApp.mod.detectMobileAppSafeTop(elDesk), false);
  check("large desktop viewport keeps --cm-safe-top-min unset", elDesk.style.getPropertyValue("--cm-safe-top-min") === "");
}

/* --- syncModalDialog ------------------------------------------------------- */
{
  const { mod } = loadModal({
    window: {
      externalApp: {},
      matchMedia: (q) => ({ matches: q.includes("max-width: 900px") }),
      innerWidth: 390,
    },
  });
  const dlg = new Element("dialog");
  let showCalls = 0;
  let closeCalls = 0;
  let cancelCalls = 0;
  dlg.open = false;
  dlg.hidden = true;
  dlg.showModal = () => { showCalls++; dlg.open = true; };
  dlg.close = () => { closeCalls++; dlg.open = false; };

  mod.syncModalDialog(dlg, true, () => { cancelCalls++; });
  eq("syncModalDialog open shows modal and clears hidden", [dlg.open, dlg.hidden, showCalls], [true, false, 1]);
  eq("syncModalDialog open applies mobile safe-top floor", dlg.style.getPropertyValue("--cm-safe-top-min"), "44px");

  // Re-calling open while already open must not throw or call showModal twice
  mod.syncModalDialog(dlg, true, () => { cancelCalls++; });
  eq("syncModalDialog open is idempotent when already open", showCalls, 1);

  const cancelEv = fire(dlg, "cancel", {});
  eq("syncModalDialog cancel prevents default and invokes onCancel", [cancelEv.defaultPrevented, cancelCalls], [true, 1]);

  mod.syncModalDialog(dlg, false);
  eq("syncModalDialog close closes dialog and sets hidden", [dlg.open, dlg.hidden, closeCalls], [false, true, 1]);

  // Works gracefully without showModal/close
  const plain = new Element("dialog");
  plain.hidden = true;
  mod.syncModalDialog(plain, true);
  eq("syncModalDialog handles plain element open", plain.hidden, false);
  mod.syncModalDialog(plain, false);
  eq("syncModalDialog handles plain element close", plain.hidden, true);
}

/* --- openCardModal --------------------------------------------------------- */
{
  const { mod, sandbox } = loadModal({
    window: {
      externalApp: {},
      customElements: { get: (t) => (t === "demo-card" ? class {} : undefined) },
      matchMedia: (q) => ({ matches: q.includes("max-width: 900px") }),
      innerWidth: 390,
    },
    document: {
      createElement: (t) => {
        const e = new Element(t);
        if (t === "demo-card") {
          e.configs = [];
          e.setConfig = function (c) { this.configs.push(c); };
        }
        return e;
      },
    },
  });
  const root = new ShadowRoot0(new Element("host"));
  let closedCount = 0;
  const ctrl = mod.openCardModal(root, {
    title: "Router",
    icon: "mdi:router-wireless",
    panel: "demo-card",
    panel_config: { name: "Main" },
    hass: { states: {} },
    onClose: () => { closedCount++; },
  });

  const dlg = root.querySelector("dialog.cm-dialog");
  check("single-card modal opens fullscreen dialog", !!dlg && dlg.hasAttribute("open") && !dlg.classList.contains("compact"));
  eq("mobile app safe-top floor applied on open", dlg.style.getPropertyValue("--cm-safe-top-min"), "44px");

  const head = dlg.querySelector("header.cm-head");
  const body = dlg.querySelector(".cm-body");
  check("modal has dedicated .cm-head and .cm-body siblings", !!head && !!body && dlg.children[0] === head && dlg.children[1] === body);

  const hLeft = head.querySelector(".cm-head-left");
  check(".cm-close is first child on LEFT of .cm-head-left",
    !!hLeft && hLeft.children[0].classList.contains("cm-close"));
  check(".cm-head-sep separates close button from icon and title",
    hLeft.children[1].classList.contains("cm-head-sep")
      && hLeft.children[2].classList.contains("cm-head-icon")
      && hLeft.children[3].classList.contains("cm-head-title")
      && hLeft.children[3].textContent === "Router");

  const closeBtn = dlg.querySelector(".cm-close");
  const cardEl = dlg.querySelector("demo-card");
  let bodyClicks = 0;
  cardEl.addEventListener("click", () => { bodyClicks++; });

  // Ghost clicks within 600ms must be swallowed on both .cm-close and .cm-body
  fire(closeBtn, "click");
  fire(cardEl, "click");
  eq("ghost clicks swallowed within 600ms", [!!root.querySelector("dialog.cm-dialog"), bodyClicks, closedCount], [true, 0, 0]);

  sandbox.__advance(700);
  fire(cardEl, "click");
  eq("clicks reach body after 600ms", bodyClicks, 1);

  fire(dlg, "click");
  eq("backdrop click closes modal after 600ms", [!root.querySelector("dialog.cm-dialog"), closedCount], [true, 1]);

  // Tabbed modal + close-panel + Esc close
  const ctrl2 = mod.openCardModal(root, {
    title: "Climate",
    icon: "mdi:home-thermometer",
    tabs: [
      { id: "a", label: "Tab A", panel: "demo-card", panel_config: { tab: "a" } },
      { id: "b", label: "Tab B", panel: "demo-card", panel_config: { tab: "b" }, panel_fill: true },
    ],
    activeTabId: "a",
  });
  check("tabbed modal opens with .tabbed class", ctrl2.dialog.classList.contains("tabbed"));
  // Ghost-click exemption applies to .cm-tab switching
  const tabB = ctrl2.dialog.querySelectorAll(".cm-tab")[1];
  fire(tabB, "click");
  check("tab switch works immediately and toggles .fill",
    ctrl2.dialog.classList.contains("fill") && tabB.classList.contains("active") && ctrl2.card.configs[0].tab === "b");
  fire(ctrl2.card, "close-panel", {});
  check("close-panel event closes modal", !root.querySelector("dialog.cm-dialog"));

  const ctrl3 = mod.openCardModal(root, { title: "Test", panel: "demo-card" });
  sandbox.__advance(700);
  fire(ctrl3.dialog.querySelector(".cm-close"), "click");
  check("left close button closes modal after ghost window", !root.querySelector("dialog.cm-dialog"));

  const ctrl4 = mod.openCardModal(root, { title: "Esc", panel: "demo-card" });
  fire(ctrl4.dialog, "close");
  check("native dialog close event cleans up modal", !root.querySelector("dialog.cm-dialog"));
}

/* --- renderCardModalShell -------------------------------------------------- */
{
  const { mod } = loadModal();
  const host = new Element("div");
  host.innerHTML = mod.renderCardModalShell({
    shellClass: "lc-modal",
    ariaLabel: "24-hour mains timeline",
    closeClass: "lcm-x",
    closeAttrs: 'data-act="lc-close" aria-label="Close modal"',
    titleHtml: '<span class="t">Title</span>',
    actionsHtml: '<button class="prev">Prev</button>',
    tabsHtml: '<div class="tabs-x">Tabs</div>',
    bodyHtml: '<div class="inner">Body</div>',
    fill: true,
  });
  const shell = host.querySelector(".cm-shell");
  check("shell has role=dialog, aria-modal, aria-label, fill, and shellClass",
    !!shell && shell.classList.contains("lc-modal") && shell.classList.contains("fill")
      && shell.getAttribute("role") === "dialog" && shell.getAttribute("aria-modal") === "true"
      && shell.getAttribute("aria-label") === "24-hour mains timeline");
  const head = shell.querySelector(".cm-head");
  const hLeft = head.querySelector(".cm-head-left");
  check("shell puts .cm-close first on LEFT before .cm-head-sep and title",
    hLeft.children[0].classList.contains("cm-close")
      && hLeft.children[0].classList.contains("lcm-x")
      && hLeft.children[0].getAttribute("data-act") === "lc-close"
      && hLeft.children[1].classList.contains("cm-head-sep")
      && hLeft.children[2].classList.contains("t"));
  check("shell includes actions, tabs, and separate .cm-body",
    !!head.querySelector(".cm-head-actions .prev")
      && !!head.querySelector(".tabs-x")
      && shell.children[1].classList.contains("cm-body")
      && !!shell.children[1].querySelector(".inner"));
}

if (failures.length) {
  console.log(failures.map((f) => "FAIL " + f).join("\n"));
  console.log("test_card_modal: " + failures.length + " failed, " + pass + " passed");
  process.exit(1);
}
console.log("test_card_modal: ok — " + pass + " checks");
