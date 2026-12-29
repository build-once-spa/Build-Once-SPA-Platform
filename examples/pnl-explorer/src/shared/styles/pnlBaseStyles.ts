import { DEMO_OBSIDIAN_SHELL_CSS } from '#shared';

/** Shared obsidian financial-terminal base layout, elevation tokens, focus discipline, and drawer CSS. */
export const PNL_BASE_STYLES = `${DEMO_OBSIDIAN_SHELL_CSS}
  .wrap { width: min(1180px, 100% - 32px); }
  .http-pill {
    display: inline-flex; align-items: center; gap: 0.35rem; border-radius: 6px;
    font: 600 0.71rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums;
    padding: 0.26rem 0.68rem; text-decoration: none; max-width: 100%;
    background: var(--demo-w-060, rgba(255, 255, 255, 0.06)); border: 1px solid var(--rim); color: var(--text-muted);
    white-space: normal; overflow-wrap: anywhere;
  }
  a { color: #6ee7b7; text-decoration-color: rgba(110, 231, 183, 0.35); text-underline-offset: 3px; }
  a:hover { color: #a7f3d0; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.88em; color: #e2e8f0; }
`;
