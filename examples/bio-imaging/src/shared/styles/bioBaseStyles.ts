import { DEMO_OBSIDIAN_SHELL_CSS } from '#shared';

/** Obsidian Cinema-Grade base tokens, topbar, drawer, and responsive surface styles for `/bio/`. */
export const BIO_BASE_STYLES = `${DEMO_OBSIDIAN_SHELL_CSS}
  :root {
    --surface: #121621; --surface-inset: #0c0f17; --rim-strong: rgba(255, 255, 255, 0.14);
    --rim-specular: inset 0 1px 0 rgba(255, 255, 255, 0.07);
    --text: #f3f5f8; --text-muted: #98a2b3; --text-dim: #737f92;
    --accent: #38bdf8; --accent-soft: rgba(56, 189, 248, 0.14); --accent-rim: rgba(56, 189, 248, 0.45);
    --good: #10b981; --warn: #f59e0b; --bad: #f43f5e;
  }
  body { background-image: none; line-height: 1.5; }
  a { color: #7dd3fc; text-decoration: none; }
  a:hover { text-decoration: underline; }
  .brand-mark { background: var(--accent-soft); border-color: var(--accent-rim); color: #7dd3fc; display: inline-flex; }
  .wrap { max-width: 1260px; width: auto; padding: 1rem 1rem 2.75rem; }
  .banner { background: linear-gradient(135deg, rgba(18, 24, 38, 0.96), rgba(11, 14, 22, 0.96)); border: 1px solid var(--rim-strong); box-shadow: var(--rim-specular); border-radius: 18px; padding: 1.3rem 1.4rem; align-items: flex-start; }
  .kicker { font-size: 0.7rem; letter-spacing: 0.1em; color: #7dd3fc; margin-bottom: 0.35rem; }
  h1 { font-size: clamp(1.3rem, 2.2vw, 1.85rem); line-height: 1.2; }
  .sub { max-width: 78ch; font-size: 0.88rem; }
  .panel { padding: 1.15rem 1.25rem; gap: 0.88rem; }
  .problem-note { padding: 0; border-radius: 0; background: transparent; border: none; border-inline-start: none; font-size: 0.84rem; line-height: 1.5; }
  .pill, .http-pill { display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.24rem 0.62rem; border-radius: 999px; font: 600 0.72rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; background: var(--demo-w-040, rgba(255, 255, 255, 0.04)); border: 1px solid var(--rim-strong); color: var(--text-muted); max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
  button, .btn { padding: 0.48rem 0.88rem; border-radius: 10px; border: 1px solid rgba(125, 211, 252, 0.34); background: linear-gradient(180deg, #1d2638 0%, #161d2c 100%); box-shadow: inset 0 1px 0 var(--demo-w-140, rgba(255, 255, 255, 0.14)), 0 2px 6px rgba(0, 0, 0, 0.42); color: #e6f4ff; font: 600 0.8rem inherit; max-width: 100%; white-space: normal; text-align: left; }
  button:hover, .btn:hover { transform: translateY(-1px); border-color: rgba(125, 211, 252, 0.68); background: linear-gradient(180deg, rgba(56, 189, 248, 0.24) 0%, rgba(14, 165, 233, 0.16) 100%); box-shadow: inset 0 1px 0 var(--demo-w-220, rgba(255, 255, 255, 0.22)), 0 5px 14px rgba(2, 132, 199, 0.26); }
  button:active, .btn:active { transform: translateY(0); box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.35); }
  button.primary, .race-btn { background: linear-gradient(135deg, #38bdf8, #0ea5e9); border-color: rgba(186, 230, 253, 0.85); color: #04131f; font-weight: 700; box-shadow: inset 0 1px 0 var(--demo-w-550, rgba(255, 255, 255, 0.55)), 0 4px 16px rgba(14, 165, 233, 0.38); }
  button.primary:hover, .race-btn:hover { background: linear-gradient(135deg, #7dd3fc, #38bdf8); border-color: #e0f2fe; color: #04131f; }
  button.active, .colormap-btn.active, .mutation-btn.active { background: #f0f9ff; border-color: #7dd3fc; color: #051624; font-weight: 700; box-shadow: 0 2px 10px rgba(56, 189, 248, 0.34); }
  button.active:hover, .colormap-btn.active:hover, .mutation-btn.active:hover { background: #e0f2fe; color: #051624; }
  @media (max-width: 1023px) { .topnav { display: none; } .nav-toggle { display: inline-flex; } }
  [data-layout-mode="mobile-compact"] .brand { font-size: 0.78rem; gap: 0.38rem; }
  [data-layout-mode="mobile-compact"] .brand-mark { width: 24px; height: 24px; }
`;
