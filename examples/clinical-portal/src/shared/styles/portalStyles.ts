import {
  ACTION_FEEDBACK_STYLES,
  DEMO_LIGHT_THEME_STYLES,
  DISPLAY_MATRIX_STYLES,
  LAYOUT_DOGFOOD_STYLES,
} from '#shared';
import { CLINICAL_BASE_STYLES } from './portalBaseStyles.ts';

/** Linear/Stripe-grade obsidian enterprise stylesheet for the regulated Clinical Portal demo. */
export const CLINICAL_PORTAL_STYLES = `${CLINICAL_BASE_STYLES}
  .kv-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: 0.72rem; }
  .kv-box {
    background: var(--surface-inset); border: 1px solid var(--rim); box-shadow: var(--rim-specular);
    border-radius: 11px; padding: 0.75rem 0.9rem; min-width: 0;
  }
  .kv-label {
    display: block; font: 600 0.68rem ui-monospace, SFMono-Regular, Menlo, monospace;
    text-transform: uppercase; letter-spacing: 0.09em; color: var(--text-dim); margin-bottom: 0.24rem;
  }
  .kv-val {
    font: 500 0.83rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums;
    color: var(--text); word-break: break-word; overflow-wrap: anywhere;
  }
  .gate-box {
    background: var(--warn-soft); border: 1px solid rgba(212, 168, 67, 0.3); box-shadow: var(--rim-specular); border-radius: 11px;
    padding: 0.82rem 1rem; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem; font-size: 0.85rem; min-width: 0;
  }
  .gate-box.pass-banner { background: rgba(16, 185, 129, 0.1); border-color: rgba(16, 185, 129, 0.35); color: #d1fae5; }
  .case-list { display: grid; gap: 0.52rem; min-width: 0; }
  .case-row {
    display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.65rem; min-width: 0;
    padding: 0.75rem 0.92rem; border-radius: 11px; background: var(--surface-inset); border: 1px solid var(--rim);
  }
  .case-id { font: 600 0.78rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; color: #6ee7b7; margin-inline-end: 0.55rem; }
  .badge {
    font: 600 0.7rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; padding: 0.2rem 0.56rem;
    border-radius: 999px; text-transform: uppercase; background: var(--demo-w-070, rgba(255, 255, 255, 0.07)); color: var(--text-muted);
  }
  .badge.completed { background: var(--accent-soft); color: #6ee7b7; }
  .badge.protected { background: rgba(20, 184, 166, 0.16); border: 1px solid rgba(20, 184, 166, 0.35); color: #5eead4; }
  .badge.pending { background: var(--warn-soft); color: #fcd34d; }
  .badge.denied { background: rgba(244, 63, 94, 0.16); color: #fda4af; }
  .http-pill {
    font: 600 0.68rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; padding: 0.18rem 0.48rem;
    border-radius: 6px; background: var(--demo-w-060, rgba(255, 255, 255, 0.06)); border: 1px solid var(--rim); color: var(--text-muted);
  }
  .subhead-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.65rem; min-width: 0; }
  .subhead-row h3 { margin: 0; font-size: 0.92rem; font-weight: 600; color: var(--text); }
  .hint-txt { margin: 0; font-size: 0.85rem; color: var(--text-muted); text-wrap: pretty; }
  .matrix-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(290px, 100%), 1fr)); gap: 0.72rem; }
  .matrix-card {
    background: var(--surface-inset); border: 1px solid var(--rim); box-shadow: var(--rim-specular); border-radius: 12px;
    padding: 0.88rem 0.98rem; display: grid; gap: 0.48rem; min-width: 0; transition: border-color 180ms ease;
  }
  .matrix-card:hover { border-color: var(--rim-strong); }
  .matrix-top { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem; font-size: 0.88rem; }
  .matrix-meta { font-size: 0.78rem; color: var(--text-muted); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
  .pk-tag {
    background: var(--demo-w-060, rgba(255, 255, 255, 0.06)); color: #cbd5e1; padding: 0.14rem 0.42rem; border-radius: 5px;
    font: 500 0.73rem ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  .policy-box {
    background: var(--surface-inset); border: 1px solid var(--rim-strong); box-shadow: var(--rim-specular);
    border-radius: 12px; padding: 0.92rem 1rem; display: grid; gap: 0.62rem; font-size: 0.85rem; min-width: 0;
  }
  .abac-verdict-banner {
    border-radius: 10px; padding: 0.72rem 0.9rem; display: grid; gap: 0.3rem; font-size: 0.82rem;
    border: 1px solid var(--rim-strong); min-width: 0;
  }
  .abac-verdict-banner.verdict-allow { background: rgba(16, 185, 129, 0.11); border-color: rgba(16, 185, 129, 0.42); border-inline-start: 3px solid var(--accent); }
  .abac-verdict-banner.verdict-deny { background: rgba(244, 63, 94, 0.11); border-color: rgba(244, 63, 94, 0.45); border-inline-start: 3px solid var(--danger); }
  .split-tables { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 0.85rem; }
  .partition-col { border-radius: 12px; padding: 0.92rem; display: grid; gap: 0.58rem; align-content: start; min-width: 0; }
  .partition-col h3 { margin: 0; font-size: 0.86rem; font-weight: 600; font-variant-numeric: tabular-nums; }
  .allow-col { background: rgba(16, 185, 129, 0.05); border: 1px solid rgba(16, 185, 129, 0.24); }
  .block-col { background: rgba(244, 63, 94, 0.05); border: 1px solid rgba(244, 63, 94, 0.24); }
  .blocked-row { border-color: rgba(244, 63, 94, 0.22); background: rgba(24, 12, 17, 0.72); }
  .danger-btn { border-color: rgba(244, 63, 94, 0.42); background: rgba(244, 63, 94, 0.14); color: #fecdd3; }
  .danger-btn:hover { background: rgba(244, 63, 94, 0.24); border-color: rgba(244, 63, 94, 0.6); }
  .audit-panel {
    background: var(--surface-inset); border: 1px solid var(--rim); box-shadow: var(--rim-specular);
    border-radius: 12px; padding: 0.92rem 1rem; display: grid; gap: 0.65rem; min-width: 0;
  }
  .pm-scorecard {
    background: rgba(16, 185, 129, 0.09); border: 1px solid rgba(16, 185, 129, 0.35); box-shadow: var(--rim-specular);
    border-radius: 12px; padding: 0.92rem 1.05rem; display: grid; gap: 0.5rem; min-width: 0;
  }
  .pm-scorecard-head { display: flex; flex-wrap: wrap; align-items: center; gap: 0.55rem; color: #6ee7b7; font-size: 0.94rem; font-variant-numeric: tabular-nums; }
  .pm-scorecard-plain {
    background: rgba(9, 10, 15, 0.65); border: 1px solid var(--rim); border-radius: 9px;
    padding: 0.65rem 0.85rem; color: var(--text); font-size: 0.84rem; line-height: 1.52; text-wrap: pretty;
  }
  .pm-scorecard-note { font-size: 0.78rem; color: #a7f3d0; text-wrap: pretty; }
  .audit-empty { font-size: 0.83rem; color: var(--text-muted); text-wrap: pretty; }
  .audit-row { border-radius: 10px; padding: 0.78rem 0.92rem; display: grid; gap: 0.32rem; font-size: 0.82rem; border: 1px solid var(--rim); min-width: 0; }
  .audit-allow { background: rgba(16, 185, 129, 0.07); border-inline-start: 3px solid var(--accent); }
  .audit-protected { background: rgba(20, 184, 166, 0.07); border-inline-start: 3px solid #14b8a6; }
  .audit-head { display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem; }
  .audit-scenario { color: var(--text); font-size: 0.83rem; }
  .audit-impact { color: #cbd5e1; font-size: 0.81rem; line-height: 1.48; text-wrap: pretty; }
  .audit-tech { color: var(--text-dim); font-size: 0.75rem; border-top: 1px solid var(--rim); padding-top: 0.32rem; margin-top: 0.1rem; word-break: break-word; overflow-wrap: anywhere; }
  .cold-start-strip {
    background: var(--surface); border: 1px solid var(--rim); box-shadow: var(--rim-specular);
    border-radius: 14px; padding: 0.85rem 1.15rem; display: grid; gap: 0.65rem; font-size: 0.83rem; min-width: 0;
  }
  .cold-steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(235px, 100%), 1fr)); gap: 0.6rem; }
  .cold-step { background: var(--surface-inset); border: 1px solid var(--rim); border-radius: 10px; padding: 0.65rem 0.8rem; color: var(--text-muted); line-height: 1.48; text-wrap: pretty; min-width: 0; }
  .cold-step strong { color: var(--text); }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.88em; color: #e2e8f0; }
  input[type="range"] { accent-color: var(--accent); min-height: 36px; touch-action: manipulation; }
  #p-tenants-val, #p-seats-val { font-variant-numeric: tabular-nums; }
  a { color: #6ee7b7; text-decoration-color: rgba(110, 231, 183, 0.35); text-underline-offset: 3px; touch-action: manipulation; }
  a:hover { color: #a7f3d0; }
  @media (max-width: 1023px) {
    .topnav { display: none; }
    .nav-toggle { display: inline-flex; }
  }
  @media (max-width: 860px) {
    .diff-grid, .split-tables { grid-template-columns: 1fr; }
    .panel { padding: 1rem; }
  }
  [data-layout-mode="mobile-compact"] .brand { font-size: 0.78rem; gap: 0.38rem; }
  [data-layout-mode="mobile-compact"] .brand-mark { width: 24px; height: 24px; }
  @media (prefers-reduced-motion: reduce) {
    html { scroll-behavior: auto; }
    *, *::before, *::after { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; }
  }
  @media (forced-colors: active) {
    .panel, .kv-box, .matrix-card, .policy-box, .audit-panel, .diff-card, .cold-start-strip, button, .pill, .badge { border: 1px solid CanvasText; box-shadow: none; }
    button:focus-visible, a:focus-visible, input:focus-visible { outline: 2px solid Highlight; outline-offset: 2px; box-shadow: none; }
  }
${ACTION_FEEDBACK_STYLES}
${DISPLAY_MATRIX_STYLES}
${LAYOUT_DOGFOOD_STYLES}
${DEMO_LIGHT_THEME_STYLES}
`;
