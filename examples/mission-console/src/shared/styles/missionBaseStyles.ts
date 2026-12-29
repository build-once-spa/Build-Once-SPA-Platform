import { DEMO_OBSIDIAN_SHELL_CSS } from '#shared';

/** Shared obsidian layout, elevation tokens, focus discipline, drawer, and accessibility CSS for Defense FMV Console. */
export const MISSION_BASE_STYLES = `${DEMO_OBSIDIAN_SHELL_CSS}
  :root { --accent: #d4a843; --accent-soft: rgba(212, 168, 67, 0.12); }
  body { background-image: radial-gradient(ellipse 80% 42% at 50% -8%, rgba(212, 168, 67, 0.07), transparent 68%); }
  .hero { padding: 0 0 1.25rem; border-bottom: 1px solid var(--rim); min-width: 0; display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 1rem; }
  .status-pill {
    display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.34rem 0.78rem; border-radius: 999px;
    font: 600 0.72rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums;
    background: var(--ok-soft); border: 1px solid rgba(16, 185, 129, 0.28); color: #6ee7b7; text-decoration: none; white-space: nowrap;
  }
  .panel-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.65rem; min-width: 0; }
  select {
    display: inline-flex; align-items: center; gap: 0.42rem; min-height: 40px; padding: 0.5rem 0.9rem; border-radius: 9px;
    border: 1px solid var(--rim-strong); background: var(--demo-w-035, rgba(255, 255, 255, 0.035)); color: var(--text); font-weight: 500; font-size: 0.83rem; cursor: pointer; touch-action: manipulation;
    transition: background 180ms ease, border-color 180ms ease, transform 180ms cubic-bezier(0.22, 1, 0.36, 1);
  }
  select:hover { border-color: var(--demo-w-240, rgba(255, 255, 255, 0.24)); background: var(--surface-hover); }
  button.secondary-cta { background: var(--accent-soft); border-color: rgba(212, 168, 67, 0.35); color: #f5d07a; }
  button.secondary-cta:hover { background: rgba(212, 168, 67, 0.2); border-color: rgba(212, 168, 67, 0.5); }
`;
