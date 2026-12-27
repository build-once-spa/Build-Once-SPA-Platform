/** Minimal token-based busy/settled feedback styles shared by all demo surfaces. */
export const ACTION_FEEDBACK_STYLES = `
  .action-feedback-status {
    display: inline-flex; align-items: center; gap: 0.4rem; min-height: 28px; min-width: 0; max-width: 100%;
    font: 600 0.72rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums;
    color: var(--text-muted); overflow-wrap: anywhere;
  }
  .action-feedback-status[data-action-state="busy"] { color: var(--accent); }
  .action-feedback-status[data-action-state="settled"] { color: var(--ok, var(--accent)); }
  .action-feedback-status[data-action-state="error"] { color: var(--danger); }
  button[aria-busy="true"], button[aria-disabled="true"] { cursor: progress; opacity: 0.72; }
  button[data-action-state="error"] { border-color: var(--danger); }
  @media (forced-colors: active) {
    .action-feedback-status { color: CanvasText; }
    button[aria-busy="true"], button[aria-disabled="true"] { border-color: Highlight; }
  }
`;
