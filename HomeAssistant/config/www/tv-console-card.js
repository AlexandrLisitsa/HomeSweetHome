/**
 * TV Console Card (v1.1.1)
 *
 * Fullscreen-capable panel card for Samsung Tizen TV managed by Samstream.
 * - Desktop (>= 860px): widescreen 3-column command center (Remote, Apps,
 *   Touchpad & Settings) filling the entire panel dialog.
 * - Mobile portrait (< 860px): fullscreen tabbed remote with safe-area padding,
 *   thumb-friendly controls, full-height app grid, and full-height touchpad.
 * - Uses Samstream's real `samstream.pointer` schema (`move_x`, `move_y`,
 *   `click: "left" | "right"`, `scroll: "up" | "down"`, `scroll_steps`).
 * - Memoizes rendered app tiles and settings DOM so frequent HA state updates
 *   never recreate <img> elements or cause icon blinking.
 */
import { cardTip } from "./card-tip.js?v=1.0.3";

const CARD = "tv-console-card";
const VERSION = "1.1.4";
const DEFAULT_ENTITY = "media_player.living_room_tv_samsung_7_series_43";
const DEFAULT_PREFIX = "living_room_tv_samsung_7_series_43";

const SETTING_FIELDS = [
  ["picturemode", "Picture mode"],
  ["picture_setup", "Brightness"],
  ["soundmode", "Sound mode"],
  ["soundoutput", "Sound output"],
  ["energysavingsolution", "Energy saving"],
  ["sleeptimer", "Sleep timer"],
  ["gamemode", "Game mode"],
  ["subtitle", "Subtitles"],
  ["aitech", "AI mode"],
  ["auracast", "Auracast"],
];

const STYLE = `
  :host {
    display: block;
    height: 100%;
    min-height: 0;
    --tv-bg: #0c1017;
    --tv-surface: #121721;
    --tv-panel: #181f2b;
    --tv-panel-2: #202938;
    --tv-line: rgba(255, 255, 255, 0.08);
    --tv-line-hi: rgba(90, 156, 255, 0.5);
    --tv-ink: #eef2f8;
    --tv-mute: #8b95a7;
    --tv-blue: #5a9cff;
    --tv-blue-soft: rgba(90, 156, 255, 0.14);
    --tv-green: #3ddc97;
    --tv-amber: #ffa600;
    --tv-red: #ff6b6b;
    font-family: "IBM Plex Sans", system-ui, -apple-system, sans-serif;
    color: var(--tv-ink);
  }
  * { box-sizing: border-box; }
  ha-card {
    position: relative;
    height: 100%;
    min-height: 0;
    display: flex;
    flex-direction: column;
    background: var(--tv-bg);
    color: var(--tv-ink);
    border: 0;
    border-radius: 0;
    padding: max(12px, var(--tv-safe-top, var(--safe-area-inset-top, var(--app-safe-area-inset-top, env(safe-area-inset-top, 0px))))) 14px max(12px, var(--tv-safe-bottom, var(--safe-area-inset-bottom, var(--app-safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)))));
    box-shadow: none;
    overflow: hidden;
    user-select: none;
  }
  ha-card::before {
    content: "";
    position: absolute;
    inset: 0 0 auto 0;
    height: 150px;
    background: radial-gradient(520px 140px at 14% 0%, rgba(90, 156, 255, 0.18), transparent 72%);
    pointer-events: none;
    transition: opacity 0.25s ease;
  }
  ha-card.is-off::before { opacity: 0.08; }

  /* Header */
  .head {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 10px;
    flex: 0 0 auto;
  }
  .title-wrap { min-width: 0; }
  .title-row { display: flex; align-items: center; gap: 8px; }
  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--tv-blue);
    box-shadow: 0 0 10px rgba(90, 156, 255, 0.9);
    flex-shrink: 0;
    transition: background 0.2s, box-shadow 0.2s;
  }
  ha-card.is-off .dot { background: #526074; box-shadow: none; }
  .title {
    margin: 0;
    font-size: 17px;
    font-weight: 600;
    letter-spacing: -0.01em;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .sub {
    margin: 2px 0 0 18px;
    font-size: 11px;
    color: var(--tv-mute);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .power-btn {
    height: 36px;
    padding: 0 14px;
    border-radius: 999px;
    border: 1px solid rgba(90, 156, 255, 0.35);
    background: var(--tv-blue-soft);
    color: #b7d3ff;
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    flex-shrink: 0;
    transition: background 0.15s, border-color 0.15s, color 0.15s, transform 0.08s;
  }
  .power-btn:active { transform: scale(0.96); }
  .power-btn svg { width: 14px; height: 14px; }
  ha-card.is-off .power-btn {
    border-color: var(--tv-line);
    background: var(--tv-panel);
    color: var(--tv-mute);
  }
  ha-card.is-off .power-btn:hover { border-color: var(--tv-line-hi); color: var(--tv-ink); }

  /* Now-playing status bar */
  .status-bar {
    position: relative;
    flex: 0 0 auto;
    background: var(--tv-surface);
    border: 1px solid var(--tv-line);
    border-radius: 12px;
    padding: 9px 12px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 10px;
  }
  .app-now { display: flex; align-items: center; gap: 10px; min-width: 0; }
  .app-badge {
    width: 36px;
    height: 36px;
    border-radius: 9px;
    background: var(--tv-panel-2);
    color: var(--tv-ink);
    font-size: 11px;
    font-weight: 800;
    display: grid;
    place-items: center;
    flex-shrink: 0;
    overflow: hidden;
  }
  .app-badge img { width: 100%; height: 100%; object-fit: cover; display: block; }
  ha-card.is-off .app-badge { background: #252f40; color: var(--tv-mute); }
  .app-meta { min-width: 0; }
  .app-name {
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .app-state {
    font-size: 11px;
    color: var(--tv-mute);
    display: flex;
    align-items: center;
    gap: 6px;
    margin-top: 1px;
  }
  .state-chip {
    font-size: 10px;
    font-weight: 700;
    padding: 1px 6px;
    border-radius: 999px;
    background: rgba(61, 220, 151, 0.14);
    color: var(--tv-green);
    text-transform: uppercase;
  }
  ha-card.is-off .state-chip {
    background: rgba(139, 149, 167, 0.14);
    color: var(--tv-mute);
  }
  .vol-chip {
    font-size: 13px;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    padding: 5px 10px;
    border-radius: 9px;
    background: var(--tv-panel);
    border: 1px solid var(--tv-line);
    color: var(--tv-ink);
    flex-shrink: 0;
  }
  .vol-chip.muted {
    color: var(--tv-amber);
    border-color: rgba(255, 166, 0, 0.35);
    background: rgba(255, 166, 0, 0.1);
  }

  /* Mobile segmented tabs (hidden on desktop widescreen) */
  .tabs {
    flex: 0 0 auto;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 4px;
    padding: 4px;
    background: var(--tv-surface);
    border: 1px solid var(--tv-line);
    border-radius: 12px;
    margin-bottom: 10px;
  }
  .tab {
    height: 36px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    color: var(--tv-mute);
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
  }
  .tab:hover { color: var(--tv-ink); }
  .tab.active {
    background: var(--tv-blue-soft);
    color: #c6dcff;
    box-shadow: inset 0 0 0 1px rgba(90, 156, 255, 0.28);
  }

  /* Main layout container */
  .deck {
    flex: 1 1 auto;
    min-height: 0;
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .pane {
    display: none;
    flex: 1 1 auto;
    min-height: 0;
    flex-direction: column;
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .pane.active { display: flex; }
  .pane-title { display: none; }
  .dim-off { transition: opacity 0.2s; }
  ha-card.is-off .dim-off { opacity: 0.5; }

  .sec-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    margin: 0 0 6px 2px;
    flex: 0 0 auto;
  }
  .sec-label {
    font-size: 10px;
    font-weight: 600;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--tv-mute);
  }
  .sec-meta {
    font-size: 10px;
    color: var(--tv-mute);
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  }

  /* Volume strip */
  .vol-row {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    gap: 8px;
    background: var(--tv-surface);
    border: 1px solid var(--tv-line);
    border-radius: 12px;
    padding: 10px 12px;
    margin-bottom: 12px;
  }
  .icon-btn {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    border: 1px solid var(--tv-line);
    background: var(--tv-panel);
    color: var(--tv-ink);
    display: grid;
    place-items: center;
    cursor: pointer;
    font-family: inherit;
    font-size: 16px;
    font-weight: 600;
    flex-shrink: 0;
    transition: border-color 0.12s, background 0.12s, transform 0.08s;
  }
  .icon-btn:hover { border-color: var(--tv-line-hi); background: var(--tv-panel-2); }
  .icon-btn:active { transform: scale(0.94); }
  .icon-btn.is-active {
    border-color: rgba(255, 166, 0, 0.5);
    background: rgba(255, 166, 0, 0.14);
    color: var(--tv-amber);
  }
  .icon-btn svg { width: 17px; height: 17px; }
  .vol-slider {
    flex: 1;
    appearance: none;
    height: 8px;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--tv-blue) var(--pct, 0%), #283244 var(--pct, 0%));
    outline: none;
    cursor: pointer;
  }
  .vol-slider::-webkit-slider-thumb {
    appearance: none;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: #eef2f8;
    border: 2px solid var(--tv-blue);
    box-shadow: 0 0 0 3px rgba(90, 156, 255, 0.22);
  }
  .vol-slider:disabled { opacity: 0.45; cursor: default; }

  /* Remote D-pad */
  .remote-center {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 14px;
    min-height: 0;
  }
  .dpad-wrap {
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 12px;
  }
  .side-col { display: flex; flex-direction: column; gap: 10px; }
  .pill-key {
    height: 44px;
    border-radius: 11px;
    border: 1px solid var(--tv-line);
    background: var(--tv-surface);
    color: var(--tv-ink);
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    cursor: pointer;
    transition: border-color 0.12s, background 0.12s, transform 0.08s;
  }
  .pill-key:hover { border-color: var(--tv-line-hi); background: var(--tv-panel); }
  .pill-key:active { transform: scale(0.96); }
  .pill-key.danger:hover { border-color: rgba(255, 107, 107, 0.45); color: #ffb3b3; }

  .dpad {
    position: relative;
    width: min(210px, 56vw);
    height: min(210px, 56vw);
    border-radius: 50%;
    background: radial-gradient(circle at 50% 45%, #232d3f 0%, #141a24 72%);
    border: 1px solid rgba(255, 255, 255, 0.1);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06);
  }
  .dkey {
    position: absolute;
    width: 56px;
    height: 56px;
    border: 0;
    background: transparent;
    color: #c8d3e6;
    display: grid;
    place-items: center;
    cursor: pointer;
    border-radius: 14px;
    font-size: 18px;
    transition: color 0.1s, background 0.1s, transform 0.08s;
  }
  .dkey:hover { color: #fff; background: rgba(90, 156, 255, 0.14); }
  .dkey:active { transform: scale(0.92); background: rgba(90, 156, 255, 0.24); }
  .dkey.up { top: 8px; left: 50%; transform: translateX(-50%); }
  .dkey.down { bottom: 8px; left: 50%; transform: translateX(-50%); }
  .dkey.left { left: 8px; top: 50%; transform: translateY(-50%); }
  .dkey.right { right: 8px; top: 50%; transform: translateY(-50%); }
  .dkey.up:active { transform: translateX(-50%) scale(0.92); }
  .dkey.down:active { transform: translateX(-50%) scale(0.92); }
  .dkey.left:active { transform: translateY(-50%) scale(0.92); }
  .dkey.right:active { transform: translateY(-50%) scale(0.92); }
  .dkey.ok {
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: 72px;
    height: 72px;
    border-radius: 50%;
    background: var(--tv-blue-soft);
    border: 1px solid rgba(90, 156, 255, 0.45);
    color: #dceaff;
    font-family: inherit;
    font-size: 15px;
    font-weight: 700;
  }
  .dkey.ok:hover { background: rgba(90, 156, 255, 0.24); }
  .dkey.ok:active { transform: translate(-50%, -50%) scale(0.94); }

  .media-row {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 8px;
  }
  .media-btn {
    height: 44px;
    border-radius: 11px;
    border: 1px solid var(--tv-line);
    background: var(--tv-surface);
    color: var(--tv-ink);
    display: grid;
    place-items: center;
    cursor: pointer;
    transition: border-color 0.12s, background 0.12s, transform 0.08s;
  }
  .media-btn:hover { border-color: var(--tv-line-hi); background: var(--tv-panel); }
  .media-btn:active { transform: scale(0.95); }
  .media-btn svg { width: 17px; height: 17px; }

  .ch-row { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }

  /* Apps pane */
  .search-row { flex: 0 0 auto; display: flex; gap: 6px; margin-bottom: 10px; }
  .tv-input {
    flex: 1;
    min-width: 0;
    height: 38px;
    border-radius: 10px;
    border: 1px solid var(--tv-line);
    background: var(--tv-surface);
    color: var(--tv-ink);
    padding: 0 12px;
    font-family: inherit;
    font-size: 13px;
    outline: none;
    user-select: text;
  }
  .tv-input:focus { border-color: var(--tv-line-hi); }
  .send-btn {
    height: 38px;
    padding: 0 14px;
    border-radius: 10px;
    border: 1px solid rgba(90, 156, 255, 0.4);
    background: var(--tv-blue-soft);
    color: #cfe1ff;
    font-family: inherit;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
  }
  .send-btn:hover { background: rgba(90, 156, 255, 0.24); }
  .send-btn.ghost {
    border-color: var(--tv-line);
    background: var(--tv-surface);
    color: var(--tv-mute);
  }
  .send-btn.ghost:hover { color: var(--tv-ink); border-color: var(--tv-line-hi); }

  .sources-strip {
    flex: 0 0 auto;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 10px;
  }
  .src-pill {
    height: 30px;
    padding: 0 12px;
    border-radius: 999px;
    border: 1px solid var(--tv-line);
    background: var(--tv-surface);
    color: var(--tv-ink);
    font-family: inherit;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
  }
  .src-pill:hover { border-color: var(--tv-line-hi); background: var(--tv-panel); }
  .src-pill.active {
    border-color: rgba(90, 156, 255, 0.55);
    background: var(--tv-blue-soft);
    color: #d5e5ff;
  }

  .apps-grid {
    flex: 1 1 auto;
    min-height: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
    grid-auto-rows: min-content;
    gap: 8px;
    overflow-y: auto;
    padding-right: 2px;
    margin-bottom: 10px;
    -webkit-overflow-scrolling: touch;
  }
  .apps-grid::-webkit-scrollbar { width: 5px; }
  .apps-grid::-webkit-scrollbar-thumb { background: rgba(255, 255, 255, 0.14); border-radius: 4px; }
  .apps-empty {
    grid-column: 1 / -1;
    padding: 24px 12px;
    text-align: center;
    font-size: 12.5px;
    color: var(--tv-mute);
    background: var(--tv-surface);
    border: 1px dashed var(--tv-line);
    border-radius: 12px;
  }
  .app-tile {
    border: 1px solid var(--tv-line);
    background: var(--tv-surface);
    border-radius: 12px;
    padding: 10px 6px 8px;
    color: var(--tv-ink);
    font-family: inherit;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    transition: border-color 0.12s, background 0.12s, transform 0.08s;
  }
  .app-tile:hover { border-color: var(--tv-line-hi); background: var(--tv-panel); }
  .app-tile:active { transform: scale(0.95); }
  .app-tile.active {
    border-color: rgba(90, 156, 255, 0.6);
    background: var(--tv-blue-soft);
  }
  .app-ico {
    width: 38px;
    height: 38px;
    border-radius: 10px;
    display: grid;
    place-items: center;
    font-size: 11px;
    font-weight: 800;
    color: #fff;
    background: #2b364a;
    overflow: hidden;
    flex-shrink: 0;
  }
  .app-ico img { width: 100%; height: 100%; object-fit: cover; display: block; }
  .app-lbl {
    font-size: 10.5px;
    color: var(--tv-mute);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 100%;
    padding: 0 2px;
  }
  .app-tile.active .app-lbl { color: #d5e5ff; font-weight: 600; }

  .apps-footer {
    flex: 0 0 auto;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }

  /* Touchpad pane */
  .pad {
    position: relative;
    flex: 1 1 auto;
    min-height: 220px;
    border-radius: 14px;
    border: 1px solid rgba(90, 156, 255, 0.3);
    background:
      radial-gradient(circle at 50% 50%, rgba(90, 156, 255, 0.09), transparent 65%),
      linear-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255, 255, 255, 0.03) 1px, transparent 1px),
      var(--tv-surface);
    background-size: auto, 28px 28px, 28px 28px, auto;
    overflow: hidden;
    cursor: crosshair;
    margin-bottom: 10px;
    touch-action: none;
  }
  .pad-hint {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-size: 13px;
    color: var(--tv-mute);
    pointer-events: none;
    text-align: center;
    padding: 0 20px;
    transition: opacity 0.2s;
  }
  .cursor-dot {
    position: absolute;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--tv-blue);
    box-shadow: 0 0 0 5px rgba(90, 156, 255, 0.24), 0 0 16px rgba(90, 156, 255, 0.85);
    transform: translate(-50%, -50%);
    left: 50%;
    top: 50%;
    pointer-events: none;
  }
  .pad-actions {
    flex: 0 0 auto;
    display: grid;
    grid-template-columns: 1fr 1fr 1fr 1fr;
    gap: 6px;
    margin-bottom: 10px;
  }
  .input-row { flex: 0 0 auto; display: flex; gap: 6px; margin-bottom: 8px; }
  .input-row:last-child { margin-bottom: 0; }

  /* Settings pane */
  .settings-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
    margin-bottom: 12px;
  }
  .stat-box {
    background: var(--tv-surface);
    border: 1px solid var(--tv-line);
    border-radius: 12px;
    padding: 10px 12px;
    min-width: 0;
  }
  .stat-k {
    font-size: 10px;
    color: var(--tv-mute);
    text-transform: uppercase;
    letter-spacing: 0.05em;
  }
  .stat-v {
    margin-top: 3px;
    font-size: 14px;
    font-weight: 600;
    color: var(--tv-ink);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .diag {
    background: var(--tv-surface);
    border: 1px solid var(--tv-line);
    border-radius: 12px;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    gap: 7px;
    font-size: 12px;
    margin-bottom: 12px;
  }
  .diag-row { display: flex; justify-content: space-between; gap: 8px; }
  .diag-k { color: var(--tv-mute); }
  .diag-v { font-weight: 600; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; }
  .diag-v.ok { color: var(--tv-green); }
  .diag-v.warn { color: var(--tv-amber); }

  .toast {
    flex: 0 0 auto;
    margin-top: 8px;
    font-size: 11px;
    color: var(--tv-mute);
    text-align: center;
    min-height: 16px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  /* ---- DESKTOP WIDESCREEN FULLSCREEN ---- */
  @media (min-width: 860px) {
    ha-card {
      padding: 20px 24px 16px;
    }
    .top-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(300px, 420px);
      gap: 14px;
      align-items: center;
      margin-bottom: 14px;
      flex: 0 0 auto;
    }
    .head { margin-bottom: 0; padding-right: 0; }
    .status-bar { margin-bottom: 0; margin-right: 46px; }
    .tabs { display: none; }
    .deck {
      display: grid;
      grid-template-columns: minmax(290px, 340px) minmax(0, 1fr) minmax(300px, 360px);
      grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
      gap: 14px;
    }
    .pane {
      display: flex !important;
      background: var(--tv-surface);
      border: 1px solid var(--tv-line);
      border-radius: 16px;
      padding: 14px;
      overflow-y: auto;
    }
    .pane-title {
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: var(--tv-mute);
      margin: 0 0 10px 2px;
      flex: 0 0 auto;
    }
    .pane[data-pane="remote"] { grid-column: 1; grid-row: 1 / 3; }
    .pane[data-pane="apps"] { grid-column: 2; grid-row: 1 / 3; }
    .pane[data-pane="touchpad"] { grid-column: 3; grid-row: 1; }
    .pane[data-pane="settings"] { grid-column: 3; grid-row: 2; }

    .pane .vol-row,
    .pane .pill-key,
    .pane .media-btn,
    .pane .tv-input,
    .pane .src-pill,
    .pane .app-tile,
    .pane .stat-box,
    .pane .diag,
    .pane .pad,
    .pane .apps-empty {
      background-color: var(--tv-panel);
    }
    .pane .icon-btn { background: var(--tv-panel-2); }
    .pane .dpad { width: 196px; height: 196px; margin: 0 auto; }
    .pane .pad { min-height: 120px; }
    .pane .apps-grid { grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); }
    .pane .pill-key { height: 38px; }
    .pane .media-btn { height: 38px; }
  }
`;

function monogram(name) {
  const words = String(name || "?").trim().split(/\s+/);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return String(name || "?").replace(/[^a-zA-Z0-9]/g, "").slice(0, 3).toUpperCase() || "?";
}

function appHue(id) {
  let h = 0;
  const s = String(id || "");
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) % 360;
  return `hsl(${h} 58% 40%)`;
}

function fmtTime(iso) {
  if (!iso || iso === "unknown" || iso === "unavailable") return "Not refreshed";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

class TvConsoleCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tipCtl = cardTip(this, this.shadowRoot);
    this._built = false;
    this._tab = "remote";
    this._appsData = null;
    this._appsLoading = false;
    this._appsError = null;
    this._appsFetchedAt = 0;
    this._appsKey = "";
    this._sourcesKey = "";
    this._settingsKey = "";
    this._badgeKey = "";
    this._volDragging = false;
    this._toastTimer = null;
    this._ptr = { active: false, moved: false, x: 0, y: 0, dx: 0, dy: 0, timer: null };
    this._gen = 0;
    this._lastHassKey = null;
    this._deferredRender = false;
    this._onVisibility = () => this._onVis();
  }

  _hassKey() {
    if (!this._config || !this._hass) return "";
    const ids = [
      this._config.entity,
      this._entityId("sensor", "current_app"),
      this._entityId("sensor", "tv_settings"),
      this._entityId("binary_sensor", "energy_saving_tv_menu"),
      this._entityId("binary_sensor", "developer_mode"),
      this._entityId("sensor", "developer_host"),
      this._entityId("binary_sensor", "samstream_app"),
      this._entityId("binary_sensor", "local_control"),
      this._entityId("update", "samstream_tv_app"),
    ];
    const prev = this._lastRefs;
    if (this._built && this._lastHassKey && prev && prev.length === ids.length) {
      let same = true;
      for (let i = 0; i < ids.length; i++) {
        const st = this._st(ids[i]);
        const p = prev[i];
        if (st !== p.ref || (st && (st.state !== p.state || st.last_updated !== p.upd || st.attributes !== p.attr))) {
          same = false;
          break;
        }
      }
      if (same) return this._lastHassKey;
    }
    this._lastRefs = ids.map((id) => {
      const st = this._st(id);
      return st
        ? { ref: st, state: st.state, upd: st.last_updated, attr: st.attributes }
        : { ref: null, state: null, upd: null, attr: null };
    });
    return JSON.stringify(ids.map((id) => {
      const st = this._st(id);
      return st ? [st.state, st.attributes] : null;
    }));
  }

  _onVis() {
    if (typeof document !== "undefined" && document.hidden) return;
    if (this.isConnected === false) return;
    if (this._deferredRender && this._config && this._hass) {
      this._deferredRender = false;
      const key = this._hassKey();
      if (!this._built || key !== this._lastHassKey) {
        this._lastHassKey = key;
        this._render();
      }
    }
    if (this._hass && !this._appsData && !this._appsLoading) {
      this._fetchApps(false);
    }
  }

  connectedCallback() {
    if (this._tipCtl) this._tipCtl.connect();
    if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
      document.addEventListener("visibilitychange", this._onVisibility);
    }
    if (this._hass && !this._appsData && !this._appsLoading && !(typeof document !== "undefined" && document.hidden)) {
      this._fetchApps(false);
    }
  }

  disconnectedCallback() {
    this._gen += 1;
    if (this._toastTimer != null) {
      clearTimeout(this._toastTimer);
      this._toastTimer = null;
    }
    if (this._ptr && this._ptr.timer != null) {
      clearTimeout(this._ptr.timer);
      this._ptr.timer = null;
    }
    if (this._ptr) {
      this._ptr.active = false;
      this._ptr.dx = 0;
      this._ptr.dy = 0;
    }
    if (this._tipCtl) this._tipCtl.disconnect();
    if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
      document.removeEventListener("visibilitychange", this._onVisibility);
    }
  }

  setConfig(config) {
    this._config = {
      entity: DEFAULT_ENTITY,
      prefix: DEFAULT_PREFIX,
      name: "Samsung TV",
      subtitle: "Living room · Samstream",
      ip: "",
      mac: "",
      ...config,
    };
    this._lastHassKey = null;
    this._render();
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (typeof document !== "undefined" && document.hidden) {
      this._deferredRender = true;
      return;
    }
    const key = this._hassKey();
    if (!this._built || key !== this._lastHassKey) {
      this._lastHassKey = key;
      this._render();
    }
    if (first && this.isConnected !== false) this._fetchApps(false);
  }

  getCardSize() {
    return 6;
  }

  _entityId(domain, suffix) {
    return `${domain}.${this._config.prefix}_${suffix}`;
  }

  _st(entityId) {
    return this._hass?.states?.[entityId] || null;
  }

  _toast(msg) {
    if (!this._els?.toast) return;
    this._els.toast.textContent = msg;
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      if (this._els?.toast) this._els.toast.textContent = "";
    }, 2400);
  }

  _call(domain, service, data = {}) {
    if (!this._hass) return;
    this._hass.callService(domain, service, data);
    this._toast(`${domain}.${service}`);
  }

  _sendKey(key) {
    this._call("samstream", "send_keys", {
      entity_id: this._config.entity,
      keys: [key],
    });
  }

  _pressBtn(suffix) {
    const entityId = this._entityId("button", suffix);
    if (!this._st(entityId)) {
      this._toast(`Unavailable: ${suffix}`);
      return;
    }
    this._call("button", "press", { entity_id: entityId });
  }

  async _fetchApps(force = false) {
    if (!this._hass || this._appsLoading) return;
    if (this.isConnected === false || (typeof document !== "undefined" && document.hidden)) return;
    if (!force && this._appsData && Date.now() - this._appsFetchedAt < 30000) {
      this._renderApps();
      return;
    }
    const gen = this._gen;
    this._appsLoading = true;
    this._appsError = null;
    this._renderApps();
    try {
      const res = await this._hass.callWS({
        type: "samstream/apps",
        entity_id: this._config.entity,
      });
      if (gen !== this._gen || this.isConnected === false) return;
      this._appsData = res || { home: "Home", sources: [], current: null, apps: [] };
      this._appsFetchedAt = Date.now();
    } catch (err) {
      if (gen !== this._gen || this.isConnected === false) return;
      this._appsError = err?.message || "Could not load apps from samstream/apps";
    } finally {
      if (gen === this._gen && this.isConnected !== false) {
        this._appsLoading = false;
        this._renderApps();
      }
    }
  }

  _flushPointer() {
    let moveX = Math.max(-1920, Math.min(1920, Math.round(this._ptr.dx)));
    let moveY = Math.max(-1080, Math.min(1080, Math.round(this._ptr.dy)));
    this._ptr.dx = 0;
    this._ptr.dy = 0;
    if (!moveX && !moveY) return;
    this._call("samstream", "pointer", {
      entity_id: this._config.entity,
      move_x: moveX,
      move_y: moveY,
    });
  }

  _pointerClick(button = "left") {
    this._call("samstream", "pointer", {
      entity_id: this._config.entity,
      click: button,
    });
  }

  _pointerScroll(direction) {
    this._call("samstream", "pointer", {
      entity_id: this._config.entity,
      scroll: direction,
      scroll_steps: 3,
    });
  }

  _setTab(tab) {
    this._tab = tab;
    for (const btn of this._els.tabs) {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    }
    for (const [key, pane] of Object.entries(this._els.panes)) {
      pane.classList.toggle("active", key === tab);
    }
    if (tab === "apps") this._fetchApps(false);
  }

  _build() {
    const root = this.shadowRoot;
    root.innerHTML = `<style>${STYLE}</style>
      <ha-card>
        <div class="top-row">
          <div class="head">
            <div class="title-wrap">
              <div class="title-row">
                <span class="dot"></span>
                <h3 class="title" data-el="title"></h3>
              </div>
              <p class="sub" data-el="sub"></p>
            </div>
            <button class="power-btn" type="button" data-el="powerBtn" data-tip="">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v8"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/></svg>
              <span data-el="powerLabel">On</span>
            </button>
          </div>

          <div class="status-bar">
            <div class="app-now">
              <div class="app-badge" data-el="appBadge">TV</div>
              <div class="app-meta">
                <div class="app-name" data-el="appName">TV</div>
                <div class="app-state">
                  <span class="state-chip" data-el="stateChip">OFF</span>
                  <span data-el="stateDetail"></span>
                </div>
              </div>
            </div>
            <div class="vol-chip" data-el="volChip">—</div>
          </div>
        </div>

        <div class="tabs" role="tablist">
          <button class="tab active" type="button" data-tab="remote">Remote</button>
          <button class="tab" type="button" data-tab="apps">Apps</button>
          <button class="tab" type="button" data-tab="touchpad">Touchpad</button>
          <button class="tab" type="button" data-tab="settings">Settings</button>
        </div>

        <div class="deck">
          <div class="pane active dim-off" data-pane="remote">
            <div class="pane-title"><span>Remote</span><span>D-pad &amp; Volume</span></div>
            <div class="vol-row">
              <button class="icon-btn" type="button" data-el="muteBtn" data-tip="Toggle mute">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>
              </button>
              <button class="icon-btn" type="button" data-el="volDown" data-tip="Volume down">−</button>
              <input class="vol-slider" type="range" min="0" max="100" value="0" data-el="volSlider">
              <button class="icon-btn" type="button" data-el="volUp" data-tip="Volume up">+</button>
            </div>

            <div class="remote-center">
              <div class="dpad-wrap">
                <div class="side-col">
                  <button class="pill-key" type="button" data-key="KEY_RETURN">Back</button>
                  <button class="pill-key" type="button" data-key="KEY_HOME">Home</button>
                </div>
                <div class="dpad">
                  <button class="dkey up" type="button" data-key="KEY_UP" aria-label="Up">▲</button>
                  <button class="dkey down" type="button" data-key="KEY_DOWN" aria-label="Down">▼</button>
                  <button class="dkey left" type="button" data-key="KEY_LEFT" aria-label="Left">◄</button>
                  <button class="dkey right" type="button" data-key="KEY_RIGHT" aria-label="Right">►</button>
                  <button class="dkey ok" type="button" data-key="KEY_ENTER">OK</button>
                </div>
                <div class="side-col">
                  <button class="pill-key" type="button" data-key="KEY_MENU">Menu</button>
                  <button class="pill-key" type="button" data-key="KEY_SOURCE">Source</button>
                </div>
              </div>

              <div class="media-row">
                <button class="media-btn" type="button" data-key="KEY_REWIND" data-tip="Rewind">
                  <svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 18V6l-8.5 6 8.5 6zm.5-6 8.5 6V6l-8.5 6z"/></svg>
                </button>
                <button class="media-btn" type="button" data-key="KEY_PLAY" data-tip="Play">
                  <svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
                </button>
                <button class="media-btn" type="button" data-key="KEY_PAUSE" data-tip="Pause">
                  <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>
                </button>
                <button class="media-btn" type="button" data-key="KEY_STOP" data-tip="Stop">
                  <svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h12v12H6z"/></svg>
                </button>
                <button class="media-btn" type="button" data-key="KEY_FF" data-tip="Fast forward">
                  <svg viewBox="0 0 24 24" fill="currentColor"><path d="m4 18 8.5-6L4 6v12zm9-12v12l8.5-6L13 6z"/></svg>
                </button>
              </div>

              <div class="ch-row">
                <button class="pill-key" type="button" data-key="KEY_CHDOWN">CH −</button>
                <button class="pill-key" type="button" data-btn="channel_list">Channels</button>
                <button class="pill-key" type="button" data-key="KEY_CHUP">CH +</button>
              </div>
            </div>
          </div>

          <div class="pane" data-pane="apps">
            <div class="pane-title"><span>Apps &amp; Sources</span><span>ws: samstream/apps</span></div>
            <div class="search-row">
              <input class="tv-input" type="search" placeholder="Search installed apps..." data-el="appSearch">
              <button class="send-btn ghost" type="button" data-el="reloadAppsBtn" data-tip="Reload app list from samstream/apps">↻</button>
            </div>
            <div class="sec-row">
              <span class="sec-label">Sources</span>
            </div>
            <div class="sources-strip" data-el="sourcesStrip"></div>
            <div class="sec-row">
              <span class="sec-label">Installed apps</span>
              <span class="sec-meta" data-el="appsCount">—</span>
            </div>
            <div class="apps-grid" data-el="appsGrid"></div>
            <div class="apps-footer">
              <button class="pill-key danger" type="button" data-el="closeAppBtn">Close current</button>
              <button class="pill-key" type="button" data-btn="download_app_logos">Download logos</button>
            </div>
          </div>

          <div class="pane dim-off" data-pane="touchpad">
            <div class="pane-title"><span>Touchpad &amp; Input</span><span>Pointer</span></div>
            <div class="pad" data-el="touchpad">
              <div class="pad-hint" data-el="padHint">Drag to move TV pointer<br>Tap for left click</div>
              <div class="cursor-dot" data-el="cursorDot"></div>
            </div>
            <div class="pad-actions">
              <button class="pill-key" type="button" data-el="leftClickBtn">Left</button>
              <button class="pill-key" type="button" data-el="rightClickBtn">Right</button>
              <button class="pill-key" type="button" data-el="scrollUpBtn">▲ Scroll</button>
              <button class="pill-key" type="button" data-el="scrollDownBtn">▼ Scroll</button>
            </div>
            <div class="input-row">
              <input class="tv-input" type="text" placeholder="Type text into TV keyboard..." data-el="textInput">
              <button class="send-btn" type="button" data-el="sendTextBtn">Send</button>
            </div>
            <div class="input-row">
              <input class="tv-input" type="url" placeholder="YouTube or web URL..." data-el="urlInput">
              <button class="send-btn" type="button" data-el="sendUrlBtn">Open</button>
            </div>
          </div>

          <div class="pane" data-pane="settings">
            <div class="pane-title"><span>Settings</span><span data-el="settingsTimeTitle">—</span></div>
            <div class="sec-row">
              <span class="sec-label">Quick settings</span>
              <span class="sec-meta" data-el="settingsTime">—</span>
            </div>
            <div class="settings-grid" data-el="settingsGrid"></div>
            <div class="sec-row">
              <span class="sec-label">Connection &amp; app</span>
            </div>
            <div class="diag" data-el="diag"></div>
            <div class="apps-footer">
              <button class="send-btn" type="button" data-btn="refresh_tv_settings" style="height:38px">↻ Refresh settings</button>
              <button class="pill-key" type="button" data-btn="install_samstream_app" style="height:38px">Install app</button>
            </div>
          </div>
        </div>

        <div class="toast" data-el="toast"></div>
      </ha-card>`;

    const q = (sel) => root.querySelector(sel);
    this._els = {
      card: q("ha-card"),
      title: q('[data-el="title"]'),
      sub: q('[data-el="sub"]'),
      powerBtn: q('[data-el="powerBtn"]'),
      powerLabel: q('[data-el="powerLabel"]'),
      appBadge: q('[data-el="appBadge"]'),
      appName: q('[data-el="appName"]'),
      stateChip: q('[data-el="stateChip"]'),
      stateDetail: q('[data-el="stateDetail"]'),
      volChip: q('[data-el="volChip"]'),
      muteBtn: q('[data-el="muteBtn"]'),
      volDown: q('[data-el="volDown"]'),
      volUp: q('[data-el="volUp"]'),
      volSlider: q('[data-el="volSlider"]'),
      appSearch: q('[data-el="appSearch"]'),
      reloadAppsBtn: q('[data-el="reloadAppsBtn"]'),
      sourcesStrip: q('[data-el="sourcesStrip"]'),
      appsCount: q('[data-el="appsCount"]'),
      appsGrid: q('[data-el="appsGrid"]'),
      closeAppBtn: q('[data-el="closeAppBtn"]'),
      touchpad: q('[data-el="touchpad"]'),
      padHint: q('[data-el="padHint"]'),
      cursorDot: q('[data-el="cursorDot"]'),
      leftClickBtn: q('[data-el="leftClickBtn"]'),
      rightClickBtn: q('[data-el="rightClickBtn"]'),
      scrollUpBtn: q('[data-el="scrollUpBtn"]'),
      scrollDownBtn: q('[data-el="scrollDownBtn"]'),
      textInput: q('[data-el="textInput"]'),
      sendTextBtn: q('[data-el="sendTextBtn"]'),
      urlInput: q('[data-el="urlInput"]'),
      sendUrlBtn: q('[data-el="sendUrlBtn"]'),
      settingsTime: q('[data-el="settingsTime"]'),
      settingsTimeTitle: q('[data-el="settingsTimeTitle"]'),
      settingsGrid: q('[data-el="settingsGrid"]'),
      diag: q('[data-el="diag"]'),
      toast: q('[data-el="toast"]'),
      tabs: Array.from(root.querySelectorAll(".tab")),
      panes: {
        remote: q('[data-pane="remote"]'),
        apps: q('[data-pane="apps"]'),
        touchpad: q('[data-pane="touchpad"]'),
        settings: q('[data-pane="settings"]'),
      },
    };

    this._els.powerBtn.addEventListener("click", () => {
      const st = this._st(this._config.entity);
      const isOff = !st || st.state === "off" || st.state === "unavailable";
      this._call("media_player", isOff ? "turn_on" : "turn_off", {
        entity_id: this._config.entity,
      });
    });

    this._els.muteBtn.addEventListener("click", () => {
      const st = this._st(this._config.entity);
      const muted = Boolean(st?.attributes?.is_volume_muted);
      this._call("media_player", "volume_mute", {
        entity_id: this._config.entity,
        is_volume_muted: !muted,
      });
    });
    this._els.volDown.addEventListener("click", () => {
      this._call("media_player", "volume_down", { entity_id: this._config.entity });
    });
    this._els.volUp.addEventListener("click", () => {
      this._call("media_player", "volume_up", { entity_id: this._config.entity });
    });
    this._els.volSlider.addEventListener("input", () => {
      this._volDragging = true;
      const pct = Number(this._els.volSlider.value);
      this._els.volSlider.style.setProperty("--pct", `${pct}%`);
      this._els.volChip.textContent = `${pct}%`;
    });
    this._els.volSlider.addEventListener("change", () => {
      const pct = Number(this._els.volSlider.value);
      this._volDragging = false;
      this._call("media_player", "volume_set", {
        entity_id: this._config.entity,
        volume_level: Number((pct / 100).toFixed(2)),
      });
    });

    for (const btn of this._els.tabs) {
      btn.addEventListener("click", () => this._setTab(btn.dataset.tab));
    }
    for (const btn of root.querySelectorAll("[data-key]")) {
      btn.addEventListener("click", () => this._sendKey(btn.dataset.key));
    }
    for (const btn of root.querySelectorAll("[data-btn]")) {
      btn.addEventListener("click", () => this._pressBtn(btn.dataset.btn));
    }

    this._els.appSearch.addEventListener("input", () => this._renderApps());
    this._els.reloadAppsBtn.addEventListener("click", () => this._fetchApps(true));
    this._els.closeAppBtn.addEventListener("click", () => {
      const curId = this._appsData?.current;
      if (!curId) {
        this._toast("No active app id reported");
        return;
      }
      this._call("samstream", "close_app", {
        entity_id: this._config.entity,
        app_id: curId,
      });
    });

    const pad = this._els.touchpad;
    pad.addEventListener("pointerdown", (e) => {
      pad.setPointerCapture?.(e.pointerId);
      this._ptr.active = true;
      this._ptr.moved = false;
      this._ptr.x = e.clientX;
      this._ptr.y = e.clientY;
      this._els.padHint.style.opacity = "0.2";
    });
    pad.addEventListener("pointermove", (e) => {
      const r = pad.getBoundingClientRect();
      const px = Math.max(8, Math.min(r.width - 8, e.clientX - r.left));
      const py = Math.max(8, Math.min(r.height - 8, e.clientY - r.top));
      this._els.cursorDot.style.left = `${px}px`;
      this._els.cursorDot.style.top = `${py}px`;
      if (!this._ptr.active) return;
      const dx = (e.clientX - this._ptr.x) * 2;
      const dy = (e.clientY - this._ptr.y) * 2;
      if (Math.abs(dx) + Math.abs(dy) >= 4) {
        this._ptr.moved = true;
        this._ptr.x = e.clientX;
        this._ptr.y = e.clientY;
        this._ptr.dx += dx;
        this._ptr.dy += dy;
        if (!this._ptr.timer) {
          this._ptr.timer = setTimeout(() => {
            this._ptr.timer = null;
            this._flushPointer();
          }, 110);
        }
      }
    });
    const endPtr = () => {
      if (!this._ptr.active) return;
      this._ptr.active = false;
      if (this._ptr.timer) {
        clearTimeout(this._ptr.timer);
        this._ptr.timer = null;
      }
      if (this._ptr.moved) {
        this._flushPointer();
      } else {
        this._pointerClick("left");
      }
    };
    pad.addEventListener("pointerup", endPtr);
    pad.addEventListener("pointercancel", endPtr);

    this._els.leftClickBtn.addEventListener("click", () => this._pointerClick("left"));
    this._els.rightClickBtn.addEventListener("click", () => this._pointerClick("right"));
    this._els.scrollUpBtn.addEventListener("click", () => this._pointerScroll("up"));
    this._els.scrollDownBtn.addEventListener("click", () => this._pointerScroll("down"));

    this._els.sendTextBtn.addEventListener("click", () => {
      const text = this._els.textInput.value.trim();
      if (!text) return;
      this._call("samstream", "send_text", { entity_id: this._config.entity, text });
      this._els.textInput.value = "";
    });
    this._els.textInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") this._els.sendTextBtn.click();
    });
    this._els.sendUrlBtn.addEventListener("click", () => {
      const url = this._els.urlInput.value.trim();
      if (!url) return;
      this._call("samstream", "open_url", { entity_id: this._config.entity, url });
      this._els.urlInput.value = "";
    });
    this._els.urlInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") this._els.sendUrlBtn.click();
    });

    this._built = true;
  }

  _renderApps() {
    if (!this._built) return;
    const strip = this._els.sourcesStrip;
    const grid = this._els.appsGrid;
    const countEl = this._els.appsCount;
    const data = this._appsData;

    if (this._appsLoading && !data) {
      if (this._appsKey !== "__loading__") {
        this._appsKey = "__loading__";
        countEl.textContent = "Loading...";
        grid.innerHTML = `<div class="apps-empty">Loading apps from samstream/apps...</div>`;
      }
      return;
    }
    if (this._appsError && !data) {
      const errKey = `__err__:${this._appsError}`;
      if (this._appsKey !== errKey) {
        this._appsKey = errKey;
        countEl.textContent = "Error";
        grid.innerHTML = `<div class="apps-empty">${this._appsError}</div>`;
      }
      return;
    }
    if (!data) {
      if (this._appsKey !== "__empty__") {
        this._appsKey = "__empty__";
        countEl.textContent = "—";
        grid.innerHTML = `<div class="apps-empty">Loading installed apps...</div>`;
      }
      return;
    }

    const activeSource = this._st(this._config.entity)?.attributes?.source || "";
    const sources = [data.home || "Home", ...(data.sources || [])];
    const nextSourcesKey = sources.join("\0");
    if (nextSourcesKey !== this._sourcesKey) {
      this._sourcesKey = nextSourcesKey;
      strip.innerHTML = "";
      for (const src of sources) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "src-pill";
        b.dataset.source = src;
        b.textContent = src;
        b.addEventListener("click", () => {
          this._call("media_player", "select_source", {
            entity_id: this._config.entity,
            source: src,
          });
        });
        strip.appendChild(b);
      }
    }
    for (const b of strip.children) {
      b.classList.toggle("active", b.dataset.source === activeSource);
    }

    const q = this._els.appSearch.value.trim().toLowerCase();
    const allApps = data.apps || [];
    const filtered = q ? allApps.filter((a) => (a.name || "").toLowerCase().includes(q)) : allApps;
    countEl.textContent = q ? `${filtered.length} / ${allApps.length}` : `${allApps.length} apps`;

    const nextAppsKey = filtered.map((a) => `${a.id}:${a.name || ""}:${a.logo || ""}`).join("|");
    if (nextAppsKey !== this._appsKey) {
      this._appsKey = nextAppsKey;
      grid.innerHTML = "";
      if (!filtered.length) {
        grid.innerHTML = `<div class="apps-empty">No matching apps.</div>`;
      } else {
        for (const app of filtered) {
          const tile = document.createElement("button");
          tile.type = "button";
          tile.className = "app-tile";
          tile.dataset.appId = app.id;
          tile.dataset.tip = `${app.name}\nApp ID: ${app.id}\nTap to launch.`;

          const ico = document.createElement("span");
          ico.className = "app-ico";
          if (app.logo) {
            const img = document.createElement("img");
            img.src = app.logo;
            img.alt = "";
            img.decoding = "async";
            img.onerror = () => {
              ico.style.background = appHue(app.id);
              ico.textContent = monogram(app.name);
            };
            ico.appendChild(img);
          } else {
            ico.style.background = appHue(app.id);
            ico.textContent = monogram(app.name);
          }

          const lbl = document.createElement("span");
          lbl.className = "app-lbl";
          lbl.textContent = app.name || app.id;

          tile.appendChild(ico);
          tile.appendChild(lbl);
          tile.addEventListener("click", () => {
            this._call("samstream", "launch_app", {
              entity_id: this._config.entity,
              app_id: app.id,
            });
          });
          grid.appendChild(tile);
        }
      }
    }

    const curId = data.current;
    for (const tile of grid.children) {
      if (tile.dataset?.appId !== undefined) {
        tile.classList.toggle("active", Boolean(curId && tile.dataset.appId === curId));
      }
    }
  }

  _renderSettings() {
    if (!this._built) return;
    const settingsSt = this._st(this._entityId("sensor", "tv_settings"));
    const attrs = settingsSt?.attributes || {};
    const energy = this._st(this._entityId("binary_sensor", "energy_saving_tv_menu"));
    const devMode = this._st(this._entityId("binary_sensor", "developer_mode"));
    const devHost = this._st(this._entityId("sensor", "developer_host"));
    const appInstalled = this._st(this._entityId("binary_sensor", "samstream_app"));
    const localCtrl = this._st(this._entityId("binary_sensor", "local_control"));
    const appUpd = this._st(this._entityId("update", "samstream_tv_app"));

    const key = JSON.stringify({
      s: settingsSt?.state,
      a: SETTING_FIELDS.map(([k]) => attrs[k] ?? null),
      e: energy?.state,
      dm: devMode?.state,
      dh: devHost?.state,
      ai: appInstalled?.state,
      lc: localCtrl?.state,
      iv: appUpd?.attributes?.installed_version,
    });
    if (key === this._settingsKey) return;
    this._settingsKey = key;

    const timeLabel = fmtTime(settingsSt?.state);
    this._els.settingsTime.textContent = timeLabel;
    this._els.settingsTimeTitle.textContent = timeLabel;

    const grid = this._els.settingsGrid;
    grid.innerHTML = "";
    let shown = 0;
    for (const [fKey, label] of SETTING_FIELDS) {
      if (attrs[fKey] === undefined || attrs[fKey] === null || attrs[fKey] === "") continue;
      shown += 1;
      const box = document.createElement("div");
      box.className = "stat-box";
      box.innerHTML = `<div class="stat-k">${label}</div><div class="stat-v">${String(attrs[fKey])}</div>`;
      grid.appendChild(box);
    }

    if (!shown) {
      const msg = document.createElement("div");
      msg.className = "apps-empty";
      msg.style.gridColumn = "1 / -1";
      msg.textContent = energy && energy.state !== "unknown" && energy.state !== "unavailable"
        ? `Energy saving: ${energy.state}. Press Refresh settings to read Quick Settings.`
        : "No Quick Settings read yet. Turn the TV on and press Refresh settings.";
      grid.appendChild(msg);
    }

    const rows = [
      [
        "Developer mode",
        devMode?.state === "on"
          ? `On${devHost?.state && devHost.state !== "unknown" ? ` (${devHost.state})` : ""}`
          : devMode?.state || "Unknown",
        devMode?.state === "on" ? "ok" : "warn",
      ],
      [
        "Samstream app",
        appInstalled?.state === "on"
          ? (appUpd?.attributes?.installed_version ? `v${appUpd.attributes.installed_version}` : "Installed")
          : "Not installed",
        appInstalled?.state === "on" ? "ok" : "warn",
      ],
      [
        "Local control",
        localCtrl?.state === "on" ? "Connected" : "Disconnected",
        localCtrl?.state === "on" ? "ok" : "warn",
      ],
    ];
    if (this._config.mac) rows.push(["Wake-on-LAN", this._config.mac, "ok"]);

    this._els.diag.innerHTML = rows
      .map(
        ([k, v, cls]) =>
          `<div class="diag-row"><span class="diag-k">${k}</span><span class="diag-v ${cls}">${v}</span></div>`
      )
      .join("");
  }

  _patch() {
    const st = this._st(this._config.entity);
    const curApp = this._st(this._entityId("sensor", "current_app"));
    const state = st?.state || "unavailable";
    const isOff = state === "off" || state === "unavailable" || state === "unknown";
    const isMuted = Boolean(st?.attributes?.is_volume_muted);
    const volLevel = st?.attributes?.volume_level;
    const hasVol = typeof volLevel === "number" && Number.isFinite(volLevel);
    const pct = hasVol ? Math.round(volLevel * 100) : 0;

    this._els.card.classList.toggle("is-off", isOff);
    this._els.title.textContent = this._config.name || st?.attributes?.friendly_name || "Samsung TV";
    this._els.sub.textContent = this._config.subtitle || this._config.entity;
    this._els.powerLabel.textContent = isOff ? "Wake" : "On";
    this._els.powerBtn.dataset.tip = isOff
      ? "Turn TV on (Wake-on-LAN)."
      : "Turn TV off.";

    this._els.stateChip.textContent = state.toUpperCase();
    this._els.stateDetail.textContent = this._config.ip || st?.attributes?.source || "";

    const appText = isOff
      ? "Standby"
      : (curApp?.state && curApp.state !== "unknown" && curApp.state !== "unavailable"
          ? curApp.state
          : st?.attributes?.app_name || st?.attributes?.source || "TV");
    this._els.appName.textContent = appText;

    const appObj = this._appsData?.apps?.find(
      (a) => (this._appsData?.current && a.id === this._appsData.current) || a.name === appText
    );
    const nextBadgeKey = !isOff && appObj?.logo ? `img:${appObj.logo}` : `txt:${isOff ? "Zz" : monogram(appText)}`;
    if (nextBadgeKey !== this._badgeKey) {
      this._badgeKey = nextBadgeKey;
      const badge = this._els.appBadge;
      if (!isOff && appObj?.logo) {
        badge.innerHTML = `<img src="${appObj.logo}" alt="">`;
      } else {
        badge.textContent = isOff ? "Zz" : monogram(appText);
      }
    }

    if (!this._volDragging) {
      this._els.volSlider.value = String(pct);
      this._els.volSlider.style.setProperty("--pct", `${pct}%`);
      this._els.volSlider.disabled = !hasVol;
      if (isMuted) {
        this._els.volChip.textContent = "MUTED";
        this._els.volChip.classList.add("muted");
      } else {
        this._els.volChip.textContent = hasVol ? `${pct}%` : "—";
        this._els.volChip.classList.remove("muted");
      }
    }
    this._els.muteBtn.classList.toggle("is-active", isMuted);

    this._renderApps();
    this._renderSettings();
  }

  _render() {
    if (!this._config || !this._hass) return;
    if (!this._built) this._build();
    this._patch();
  }
}

if (!customElements.get(CARD)) {
  customElements.define(CARD, TvConsoleCard);
}
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD)) {
  window.customCards.push({
    type: CARD,
    name: "TV Console",
    description: "Fullscreen remote, Samstream WebSocket app list, touchpad, and Quick Settings viewer.",
  });
}
console.info(`%c ${CARD} %c ${VERSION} `, "background:#5a9cff;color:#000", "");
