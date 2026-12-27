import { GUIDED_TOUR_STYLES } from '../guided-tour/guidedTourStyles.ts';

/** Styles for the progressively disclosed 4-Control Layout Dogfooding Drawer and active nav states. */
export const DOGFOOD_DRAWER_STYLES = `${GUIDED_TOUR_STYLES}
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
    font-size: 0.74rem; line-height: 1.42; color: var(--text-muted); padding: 0.4rem 0.55rem;
    border-radius: 8px; border: 1px dashed var(--rim-strong); background: var(--demo-w-030, rgba(255, 255, 255, 0.03));
  }
  .dogfood-drawer button[disabled],
  .dogfood-drawer input[disabled] {
    opacity: 0.44; cursor: not-allowed; pointer-events: none; filter: grayscale(0.35);
  }
  .topnav a[aria-current="location"],
  .topnav a.active,
  .drawer-nav a[aria-current="location"],
  .drawer-nav a.active {
    color: var(--text); background: var(--accent-soft); border-color: var(--accent);
  }
`;
