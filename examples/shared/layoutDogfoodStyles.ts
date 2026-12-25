import { GUIDED_TOUR_STYLES } from './guidedTourStyles.ts';

/** Shared obsidian styles for the progressively disclosed 4-Control Layout Dogfooding Drawer, Guided Tour, and 6-Role Switcher. */
export const LAYOUT_DOGFOOD_STYLES = `${GUIDED_TOUR_STYLES}
  .dogfood-trigger {
    min-height: 36px; padding: 0.34rem 0.68rem; font-size: 0.76rem;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: 0.02em;
    border-color: var(--rim-strong); background: var(--demo-w-030, rgba(255, 255, 255, 0.03)); color: var(--text-muted);
  }
  .dogfood-trigger:hover, .dogfood-trigger[aria-expanded="true"] {
    color: var(--text); border-color: var(--accent); background: var(--accent-soft);
  }
  .dogfood-drawer {
    position: fixed; left: 50%; bottom: 14px; transform: translateX(-50%);
    width: min(1040px, calc(100vw - 24px)); max-height: min(76vh, 520px); overflow-y: auto;
    z-index: var(--z-modal); background: rgba(15, 18, 26, 0.96);
    border: 1px solid var(--rim-strong); box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65), var(--rim-specular);
    backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
    border-radius: 16px; padding: 1rem 1.15rem; display: grid; gap: 0.75rem;
  }
  .dogfood-drawer[hidden] { display: none; }
  .dogfood-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.55rem; }
  .dogfood-title { display: inline-flex; align-items: center; gap: 0.45rem; font-size: 0.86rem; font-weight: 600; color: var(--text); }
  .dogfood-meta {
    font: 500 0.73rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums;
    color: var(--text-muted); display: flex; flex-wrap: wrap; gap: 0.45rem; align-items: center;
  }
  .dogfood-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 0.65rem; }
  .dogfood-card {
    background: var(--surface-inset); border: 1px solid var(--rim); border-radius: 11px;
    padding: 0.68rem 0.8rem; display: grid; gap: 0.48rem; align-content: start; min-width: 0;
  }
  .dogfood-label {
    font: 600 0.67rem ui-monospace, SFMono-Regular, Menlo, monospace; text-transform: uppercase;
    letter-spacing: 0.09em; color: var(--text-dim);
  }
  .dogfood-dims { display: flex; align-items: center; flex-wrap: wrap; gap: 0.4rem; }
  .dogfood-num {
    width: 78px; min-height: 36px; padding: 0.3rem 0.5rem; border-radius: 8px;
    border: 1px solid var(--rim-strong); background: var(--bg); color: var(--text);
    font: 600 0.78rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums;
  }
  .dogfood-scrubber-wrap { display: grid; gap: 0.25rem; }
  .dogfood-notches {
    position: relative; height: 1.15rem; font: 500 0.66rem ui-monospace, SFMono-Regular, Menlo, monospace;
    font-variant-numeric: tabular-nums; color: var(--text-dim);
  }
  .dogfood-notches span { position: absolute; top: 0; transform: translateX(-50%); white-space: nowrap; }
  .dogfood-notches span:first-child { transform: none; }
  .dogfood-notches span:last-child { transform: translateX(-100%); }
  .dogfood-sweep-status {
    font: 500 0.76rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums;
    padding: 0.45rem 0.65rem; border-radius: 8px; border: 1px solid var(--rim); background: var(--bg); color: var(--text-muted);
  }
  .dogfood-sweep-status.pass { border-color: rgba(16, 185, 129, 0.38); background: rgba(16, 185, 129, 0.09); color: #6ee7b7; }
  .dogfood-sweep-status.fail { border-color: rgba(244, 63, 94, 0.42); background: rgba(244, 63, 94, 0.1); color: #fda4af; }
  .dogfood-lock-note {
    font-size: 0.74rem;
    line-height: 1.42;
    color: var(--text-muted);
    padding: 0.4rem 0.55rem;
    border-radius: 8px;
    border: 1px dashed var(--rim-strong);
    background: var(--demo-w-030, rgba(255, 255, 255, 0.03));
  }
  .dogfood-drawer button[disabled],
  .dogfood-drawer input[disabled] {
    opacity: 0.44;
    cursor: not-allowed;
    pointer-events: none;
    filter: grayscale(0.35);
  }
  .topnav a[aria-current="location"],
  .topnav a.active,
  .drawer-nav a[aria-current="location"],
  .drawer-nav a.active {
    color: var(--text);
    background: var(--accent-soft);
    border-color: var(--accent);
  }
  .perspective-disclosure {
    padding: 0.85rem 1.15rem;
  }
  .perspective-summary,
  .glossary-summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.65rem;
    min-height: 44px;
    cursor: pointer;
    list-style: none;
    user-select: none;
    color: var(--text);
    font-size: 0.88rem;
    line-height: 1.4;
  }
  .perspective-summary::-webkit-details-marker,
  .glossary-summary::-webkit-details-marker {
    display: none;
  }
  .perspective-summary-copy,
  .glossary-summary-copy {
    min-width: 0;
    flex: 1 1 280px;
    color: var(--text-muted);
    overflow-wrap: anywhere;
  }
  .perspective-summary-copy strong,
  .glossary-summary-copy strong {
    color: var(--text);
    font-weight: 600;
  }
  .disclosure-collapse-label { display: none; }
  details[open] > summary .disclosure-expand-label { display: none; }
  details[open] > summary .disclosure-collapse-label { display: inline; }
  .perspective-body {
    display: grid;
    gap: 0.85rem;
    padding-top: 0.85rem;
    margin-top: 0.55rem;
    border-top: 1px solid var(--rim);
    min-width: 0;
  }
  .glossary-panel {
    padding: 0.85rem 1.15rem;
  }
  .glossary-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(260px, 100%), 1fr));
    gap: 0.65rem;
    padding-top: 0.85rem;
    margin-top: 0.55rem;
    border-top: 1px solid var(--rim);
    min-width: 0;
  }
  .glossary-card {
    background: var(--surface-inset);
    border: 1px solid var(--rim);
    border-radius: 10px;
    padding: 0.68rem 0.82rem;
    display: grid;
    gap: 0.24rem;
    min-width: 0;
  }
  .glossary-term {
    font-size: 0.82rem;
    color: var(--accent);
  }
  .glossary-formal {
    color: var(--text);
    font-weight: 500;
  }
  .glossary-plain {
    color: var(--text-muted);
    font-size: 0.78rem;
    line-height: 1.46;
    text-wrap: pretty;
  }
  .role-panel { display: grid; gap: 0.9rem; }
  .role-tabs { display: flex; flex-wrap: wrap; gap: 0.42rem; }
  .role-card {
    background: var(--surface-inset); border: 1px solid var(--rim); box-shadow: var(--rim-specular);
    border-radius: 13px; padding: 1rem 1.1rem; display: grid; gap: 0.8rem; min-width: 0; max-width: 100%;
  }
  .role-card > * { min-width: 0; max-width: 100%; }
  .role-head { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 0.5rem; min-width: 0; }
  .role-head h3 { margin: 0; font-size: 0.96rem; font-weight: 600; color: var(--text); min-width: 0; overflow-wrap: anywhere; }
  .role-head .pill { max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
  .role-bullets { margin: 0; padding-inline-start: 1.15rem; display: grid; gap: 0.42rem; font-size: 0.84rem; color: var(--text-muted); line-height: 1.52; min-width: 0; }
  .role-bullets li { text-wrap: pretty; min-width: 0; overflow-wrap: anywhere; word-break: break-word; }
  .role-bullets strong { color: var(--text); }
  .role-metrics-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0.68rem; min-width: 0; }
  .role-metric {
    background: rgba(9, 10, 15, 0.68); border: 1px solid var(--rim); border-radius: 10px;
    padding: 0.68rem 0.82rem; display: grid; gap: 0.18rem; min-width: 0; max-width: 100%;
  }
  .role-metric-label { font: 600 0.66rem ui-monospace, SFMono-Regular, Menlo, monospace; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-dim); overflow-wrap: anywhere; }
  .role-metric-val { font: 600 0.96rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; color: #6ee7b7; overflow-wrap: anywhere; }
  .role-metric-delta { font-size: 0.75rem; color: var(--text-muted); line-height: 1.38; overflow-wrap: anywhere; }
  .hero-lens-strip {
    background: var(--surface); border: 1px solid var(--rim); border-radius: 12px;
    padding: 0.62rem 0.85rem; display: grid; gap: 0.45rem; min-width: 0; max-width: 100%;
  }
  .hero-lens-row { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; min-width: 0; }
  .hero-lens-label {
    font: 600 0.7rem ui-monospace, SFMono-Regular, Menlo, monospace; text-transform: uppercase;
    letter-spacing: 0.08em; color: var(--text-dim); white-space: nowrap; flex-shrink: 0;
  }
  .hero-lens-pills { display: flex; align-items: center; gap: 0.34rem; flex-wrap: wrap; min-width: 0; }
  .hero-lens-btn {
    min-height: 32px; padding: 0.24rem 0.62rem; border-radius: 999px; font-size: 0.75rem; font-weight: 500;
    border: 1px solid var(--rim); background: var(--demo-w-030, rgba(255, 255, 255, 0.03)); color: var(--text-muted);
    box-shadow: none; white-space: nowrap;
  }
  .hero-lens-btn:hover { color: var(--text); border-color: var(--rim-strong); background: var(--demo-w-070, rgba(255, 255, 255, 0.07)); }
  .hero-lens-btn.active {
    background: var(--accent-soft); border-color: var(--accent); color: var(--text); font-weight: 650; box-shadow: none;
  }
  .hero-lens-callout {
    margin: 0; font-size: 0.81rem; color: var(--text-muted); line-height: 1.44;
    border-top: 1px solid var(--rim); padding-top: 0.42rem; text-wrap: pretty; overflow-wrap: anywhere;
  }
  .hero-lens-callout strong { color: var(--text); font-weight: 600; }
  [data-layout-mode="mobile-compact"] .hero-lens-btn { white-space: normal; }
  [data-layout-mode="mobile-compact"] .dogfood-trigger { display: none; }
  [data-layout-mode="mobile-compact"] .role-card { padding: 0.78rem; }
  @media (max-width: 720px) {
    .role-metrics-grid { grid-template-columns: minmax(0, 1fr); }
  }
`;
