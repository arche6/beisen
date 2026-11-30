// Bundled with the content script so the shadow root can style itself on any supported page.
const beisenPanelStyles = `
  :host {
    all: initial;
    --ink: #241d35;
    --muted: #615971;
    --line: #e8e3ef;
    --surface: #f8f7fb;
    --accent: #5438c3;
    --accent-hover: #4228a6;
    --accent-soft: #eee9ff;
    --warning: #8b4408;
    --warning-soft: #fff6e6;
    display: block;
    position: fixed;
    z-index: 2147483647;
    inset: 18px 18px auto auto;
    width: min(420px, calc(100vw - 24px));
    max-height: calc(100vh - 36px);
    max-height: calc(100dvh - 36px);
    color: var(--ink);
    color-scheme: light;
    text-align: start;
    direction: ltr;
    font: 13px/1.5 "Segoe UI", "Microsoft YaHei UI", "PingFang SC", system-ui, sans-serif;
    font-variant-numeric: tabular-nums;
  }

  :host([data-collapsed]) {
    width: max-content;
    max-width: calc(100vw - 24px);
  }

  *, *::before, *::after { box-sizing: border-box; }
  [hidden] { display: none !important; }
  h2, h3, p { margin: 0; }

  .panel-shell {
    display: flex;
    flex-direction: column;
    height: 600px;
    max-height: inherit;
    border: 1px solid #ddd6e9;
    border-radius: 20px;
    overflow: hidden;
    background: #fff;
    box-shadow: 0 18px 60px #24153b29, 0 3px 12px #24153b14;
  }

  .panel-heading, .brand, .heading-actions, .data-scope, .scope-range,
  .stat-label, .record-heading, .record-title, .filter, .page-notice {
    display: flex;
    align-items: center;
  }

  .panel-heading, .data-scope, .record-heading, .filter {
    justify-content: space-between;
  }

  .panel-heading {
    flex: none;
    gap: 12px;
    padding: 15px 16px 13px;
    cursor: grab;
    touch-action: none;
    user-select: none;
  }

  .panel-heading:active { cursor: grabbing; }
  :host([data-collapsed]) .panel-heading { padding: 8px 9px; }
  :host([data-collapsed]) .panel-shell { height: auto; border-radius: 15px; }

  .brand { gap: 10px; }

  .brand-mark {
    display: grid;
    width: 36px;
    height: 36px;
    flex: none;
    place-items: center;
    border-radius: 11px;
    background: linear-gradient(145deg, #805cf2, #4d2aa9);
    color: #fff;
  }

  .brand-mark .icon { width: 22px; height: 22px; }
  :host([data-collapsed]) .brand-mark { width: 30px; height: 30px; border-radius: 9px; }
  :host([data-collapsed]) .brand-mark .icon { width: 18px; height: 18px; }
  .brand-title { font-size: 17px; line-height: 1.2; font-weight: 750; }
  :host([data-collapsed]) .brand-title { font-size: 13px; }
  .heading-actions { gap: 4px; }
  .icon { display: block; width: 16px; height: 16px; flex: none; }

  button, input, select {
    margin: 0;
    color: inherit;
    font: inherit;
  }

  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    min-height: 36px;
    padding: 7px 11px;
    border: 1px solid transparent;
    border-radius: 9px;
    background: transparent;
    font-weight: 650;
    cursor: pointer;
  }

  button:focus-visible, input:focus-visible, select:focus-visible, [tabindex]:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  button:disabled { cursor: default; }

  .icon-button {
    width: 34px;
    min-height: 34px;
    padding: 0;
    color: var(--muted);
  }

  .icon-button:hover, .tab:hover { background: var(--surface); color: var(--ink); }
  .icon-button .icon { width: 17px; height: 17px; }

  .panel-body, .view {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
  }

  .data-scope {
    flex: none;
    gap: 8px;
    margin: 0 16px 11px;
    padding: 7px 10px;
    border-radius: 8px;
    background: var(--surface);
    color: var(--muted);
    font-size: 12px;
  }

  .scope-range { gap: 7px; font-weight: 600; }
  .scope-range .icon { width: 14px; height: 14px; color: var(--accent); }
  .scope-count { white-space: nowrap; }

  .tab-list {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    flex: none;
    gap: 4px;
    padding: 0 16px 10px;
    border-bottom: 1px solid var(--line);
  }

  .tab {
    gap: 6px;
    min-width: 0;
    padding-inline: 4px;
    color: var(--muted);
    white-space: nowrap;
  }

  .tab[aria-selected="true"] {
    background: var(--accent-soft);
    color: var(--accent);
  }

  .tab .icon { width: 15px; height: 15px; }

  .view { background: var(--surface); }

  .panel-scroll {
    flex: 1;
    min-height: 0;
    padding: 14px 16px;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-width: thin;
    scrollbar-color: #c7bed8 transparent;
  }

  .page-notice {
    align-items: flex-start;
    gap: 8px;
    margin-bottom: 10px;
    padding: 9px 11px;
    border: 1px solid #f1d7b3;
    border-radius: 9px;
    background: var(--warning-soft);
    color: var(--warning);
    font-size: 12px;
  }

  .page-notice .icon { margin-top: 1px; }
  .panel-scroll:focus-visible { outline-offset: -2px; }
  .overview, .quick-stats { display: grid; gap: 9px; }
  .quick-stats { grid-template-columns: repeat(6, minmax(0, 1fr)); }

  .hero {
    padding: 14px 16px 13px;
    border-radius: 15px;
    background: radial-gradient(ellipse at 95% 0%, #7751dc 0%, transparent 64%),
      linear-gradient(133deg, #38217f, #5532ae);
    color: #fff;
  }

  .stat-label {
    align-items: flex-start;
    gap: 6px;
    color: var(--muted);
    font-size: 12px;
    font-weight: 600;
  }

  .stat-label .icon { width: 14px; height: 14px; margin-top: 2px; color: var(--accent); }
  .hero .stat-label, .hero .stat-label .icon { color: #f2eaff; }
  .stat-value { min-width: 0; margin-top: 3px; font-size: 20px; font-weight: 730; line-height: 1.25; }
  .hero-total .stat-value { margin-top: 1px; font-size: 38px; letter-spacing: -0.035em; }

  .stat-part { display: inline-block; white-space: nowrap; }
  .stat-unit { margin-left: 3px; font-size: 0.6em; font-weight: 600; letter-spacing: normal; }

  .hero-breakdown {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid #ffffff38;
  }

  .hero-breakdown .stat-value { font-size: 18px; }
  .hero-breakdown .stat + .stat { padding-left: 12px; border-left: 1px solid #ffffff38; }

  .quick-stats .stat {
    grid-column: span 2;
    min-width: 0;
    padding: 10px 10px 9px;
    border: 1px solid var(--line);
    border-radius: 11px;
    background: #fff;
  }

  .quick-stats .stat-wide { grid-column: span 3; }
  .quick-stats [data-warning] .stat-value, .quick-stats [data-warning] .icon { color: var(--warning); }

  .filter {
    flex: none;
    gap: 8px;
    padding: 10px 16px 9px;
    border-bottom: 1px solid var(--line);
    color: var(--muted);
  }

  .filter label { display: block; color: var(--ink); font-weight: 650; }
  .filter-controls {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
    margin-inline-start: 8px;
  }

  .filter-select { position: relative; }
  .filter-select::after {
    content: '';
    position: absolute;
    inset-block-start: 50%;
    inset-inline-end: 14px;
    width: 7px;
    height: 7px;
    border: solid currentColor;
    border-width: 0 1.5px 1.5px 0;
    transform: translateY(-65%) rotate(45deg);
    pointer-events: none;
  }

  .filter-count { flex: none; font-size: 12px; }

  input, select {
    width: 100%;
    min-height: 36px;
    padding: 6px 9px;
    border: 1px solid #cfc7dd;
    border-radius: 8px;
    background: #fff;
  }

  .filter select { appearance: none; padding-inline: 12px 31px; }
  input[aria-invalid="true"] { border-color: var(--warning); }

  .record-list {
    margin: 0;
    padding: 0 12px;
    border: 1px solid var(--line);
    border-radius: 11px;
    background: #fff;
    list-style: none;
  }

  .record-row { padding: 10px 0; }
  .record-row + .record-row { border-top: 1px solid var(--line); }
  .record-heading { align-items: flex-start; gap: 7px; }
  .record-title { flex-wrap: wrap; gap: 4px 7px; min-width: 0; font-weight: 700; }

  .shift-label {
    max-width: 100%;
    padding: 1px 6px;
    border-radius: 5px;
    background: var(--surface);
    color: var(--muted);
    font-size: 11px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .shift-label[data-shift-category="workday"] {
    background: #eaf2ff;
    color: #31558a;
  }

  .shift-label[data-shift-category="rest"] {
    background: #eaf5ee;
    color: #38634b;
  }

  .shift-label[data-shift-category="benefit"] {
    background: #fff1df;
    color: #85501c;
  }

  .record-time, .record-metrics { margin-top: 4px; color: var(--muted); font-size: 12px; }
  .record-metrics { display: flex; flex-wrap: wrap; gap: 3px 12px; }
  .record-metrics .warning { color: var(--warning); font-weight: 650; }
  .record-metrics .positive { color: var(--accent); font-weight: 650; }

  .record-action {
    flex: none;
    min-height: 26px;
    padding: 2px 6px;
    border-radius: 6px;
    background: var(--accent-soft);
    color: var(--accent);
    font-size: 11px;
  }

  .record-action:hover { background: #e4dcff; }

  .config-form {
    padding: 12px;
    border: 1px solid var(--line);
    border-radius: 11px;
    background: #fff;
  }

  .config-form h3 { font-size: 14px; }
  .config-fields { min-width: 0; margin: 10px 0 0; padding: 0; border: 0; }
  .config-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
  .config-grid label { display: grid; align-content: start; gap: 4px; font-size: 12px; font-weight: 650; }
  .config-grid input, .config-grid select { min-width: 0; font-weight: 500; font-size: 13px; }
  .config-hint { margin-top: 7px; color: var(--muted); font-size: 12px; }
  .config-feedback { min-height: 0; margin-top: 7px; color: var(--accent); font-size: 12px; font-weight: 650; }
  .config-feedback:empty { margin-top: 0; }
  .config-feedback[data-warning] { color: var(--warning); }
  .config-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 7px; margin-top: 10px; }

  .comp-time-history { display: grid; gap: 6px; }
  .config-form:not([hidden]) + .comp-time-history { margin-top: 10px; }
  .comp-time-history h3 { font-size: 14px; }
  .comp-time-history p { color: var(--muted); font-size: 12px; }

  .comp-time-row {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 4px 10px;
  }

  .comp-time-duration { color: var(--accent); font-weight: 650; }

  .rule-notice:empty { display: none; }
  .rule-form > .secondary { margin-top: 8px; }

  .rule-toggle {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin-top: 11px;
    font-size: 12px;
    font-weight: 650;
    cursor: pointer;
  }

  .rule-toggle input {
    flex: none;
    width: 16px;
    height: 16px;
    min-height: 0;
    margin-top: 1px;
    padding: 0;
    accent-color: var(--accent);
  }

  .primary { background: var(--accent); color: #fff; }
  .primary:hover:enabled { background: var(--accent-hover); }
  .primary:disabled { background: var(--accent-soft); color: var(--muted); }
  .secondary { background: #fff; border-color: #d9d1e7; color: var(--accent); }
  .secondary:hover:enabled { background: var(--accent-soft); }
  .secondary:disabled { color: var(--muted); }

  .empty-state {
    display: grid;
    justify-items: center;
    gap: 6px;
    padding: 26px 12px;
    text-align: center;
  }

  .state-icon {
    display: grid;
    width: 40px;
    height: 40px;
    margin-bottom: 3px;
    place-items: center;
    border-radius: 11px;
    background: var(--accent-soft);
    color: var(--accent);
  }

  .state-icon .icon { width: 20px; height: 20px; }
  .empty-state h3 { font-size: 14px; }
  .empty-state p { max-width: 30ch; color: var(--muted); }
  .empty-state button { margin-top: 4px; }

  @media (max-width: 480px) {
    :host {
      inset: 12px 12px auto auto;
      max-height: calc(100vh - 24px);
      max-height: calc(100dvh - 24px);
    }
  }

  @media (max-width: 400px) {
    .tab .icon { display: none; }
  }

  @media (max-width: 360px) {
    .panel-heading, .tab-list, .panel-scroll, .filter { padding-inline: 11px; }
    .data-scope { margin-inline: 11px; }
    .quick-stats { gap: 6px; }
    .quick-stats .stat { padding-inline: 7px; }
    .quick-stats .stat-label { gap: 4px; }
    .stat-value { font-size: 18px; }
    .hero-total .stat-value { font-size: 33px; }
    .hero-breakdown .stat-value { font-size: 16px; }
    .scope-range { gap: 4px; }
    .tab { white-space: normal; }
  }

  @media (forced-colors: active) {
    .tab[aria-selected="true"] { border-color: Highlight; }
    .primary, .brand-mark { border: 1px solid ButtonText; }
  }
`;
