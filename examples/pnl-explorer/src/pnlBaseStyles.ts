/** Shared obsidian financial-terminal base layout, elevation tokens, focus discipline, and drawer CSS. */
export const PNL_BASE_STYLES = `
  :root {
    color-scheme: dark;
    --bg: #090a0f;
    --surface: #11131a;
    --surface-inset: #0c0e14;
    --surface-hover: #171a24;
    --rim: rgba(255, 255, 255, 0.08);
    --rim-strong: rgba(255, 255, 255, 0.16);
    --rim-specular: inset 0 1px 0 rgba(255, 255, 255, 0.08);
    --text: #f8fafc;
    --text-muted: #94a3b8;
    --text-dim: #64748b;
    --accent: #10b981;
    --accent-soft: rgba(16, 185, 129, 0.12);
    --danger: #f43f5e;
    --danger-soft: rgba(244, 63, 94, 0.09);
    --z-base: 1;
    --z-sticky: 40;
    --z-overlay: 80;
    --z-modal: 100;
    --z-skip: 200;
  }
  *, *::before, *::after { box-sizing: border-box; }
  html {
    scroll-behavior: smooth; overflow-x: clip;
    scrollbar-width: thin; scrollbar-color: rgba(148, 163, 184, 0.28) transparent;
  }
  body {
    margin: 0; overflow-x: clip;
    background: var(--bg);
    background-image: radial-gradient(ellipse 80% 42% at 50% -8%, rgba(16, 185, 129, 0.07), transparent 68%);
    color: var(--text);
    font: 400 15px/1.6 -apple-system, BlinkMacSystemFont, 'Inter', 'Segoe UI', sans-serif;
    -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility;
  }
  [id] { scroll-margin-top: 76px; }
  :focus:not(:focus-visible) { outline: none; }
  button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible, [tabindex]:focus-visible {
    outline: 2px solid transparent;
    box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--accent);
  }
  .skip-link {
    position: fixed; top: -100px; left: 16px; z-index: var(--z-skip);
    display: inline-flex; align-items: center; min-height: 40px; padding: 0.5rem 1rem; border-radius: 10px;
    background: #f8fafc; color: #090a0f; font-weight: 600; font-size: 0.85rem; text-decoration: none;
  }
  .skip-link:focus-visible { top: 12px; }
  .topbar {
    position: sticky; top: 0; z-index: var(--z-sticky);
    background: rgba(9, 10, 15, 0.84); box-shadow: var(--rim-specular);
    backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
    border-bottom: 1px solid var(--rim);
  }
  .topbar-inner {
    width: min(1248px, 100% - 32px); margin: 0 auto; min-height: 58px;
    display: flex; align-items: center; justify-content: space-between; gap: 0.65rem; min-width: 0;
  }
  .brand {
    display: inline-flex; align-items: center; gap: 0.55rem; min-height: 40px;
    font-weight: 600; font-size: 0.9rem; letter-spacing: -0.01em; color: var(--text); text-decoration: none;
    white-space: nowrap; flex-shrink: 0;
  }
  .brand-mark {
    width: 28px; height: 28px; flex-shrink: 0; border-radius: 8px; display: grid; place-items: center;
    background: var(--surface); border: 1px solid var(--rim-strong); box-shadow: var(--rim-specular); color: var(--accent);
  }
  .topnav { display: flex; align-items: center; gap: 0.18rem; flex-wrap: nowrap; min-width: 0; }
  .topnav a {
    display: inline-flex; align-items: center; min-height: 36px; padding: 0.3rem 0.5rem; border-radius: 8px;
    color: var(--text-muted); text-decoration: none; font-size: 0.8rem; font-weight: 500;
    white-space: nowrap; flex-shrink: 0; transition: color 160ms ease, background 160ms ease;
  }
  .topnav a:hover { color: var(--text); background: var(--demo-w-050, rgba(255, 255, 255, 0.05)); }
  .topbar-actions { display: inline-flex; align-items: center; gap: 0.45rem; flex-shrink: 0; }
  .nav-toggle { display: none; padding: 0.45rem 0.6rem; min-width: 40px; justify-content: center; }
  .drawer-backdrop {
    position: fixed; inset: 0; z-index: var(--z-overlay); background: rgba(4, 6, 12, 0.72);
    backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
  }
  .mobile-drawer {
    position: fixed; top: 0; right: 0; bottom: 0; width: min(300px, 86vw); z-index: var(--z-modal);
    background: var(--surface); border-inline-start: 1px solid var(--rim-strong); box-shadow: var(--rim-specular);
    padding: 1rem 1.15rem; display: grid; align-content: start; gap: 0.85rem;
  }
  .drawer-backdrop[hidden], .mobile-drawer[hidden] { display: none; }
  .drawer-head { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
  .drawer-nav { display: grid; gap: 0.35rem; }
  .drawer-nav a {
    display: flex; align-items: center; min-height: 44px; padding: 0.5rem 0.75rem; border-radius: 9px;
    color: var(--text); text-decoration: none; font-weight: 500; font-size: 0.9rem;
    background: var(--surface-inset); border: 1px solid var(--rim);
  }
  .wrap { width: min(1180px, 100% - 32px); margin: 0 auto; padding: 1.7rem 0 4.5rem; display: grid; gap: 1.25rem; min-width: 0; }
  .banner { padding: 0 0 1.2rem; border-bottom: 1px solid var(--rim); min-width: 0; display: flex; justify-content: space-between; align-items: flex-end; flex-wrap: wrap; gap: 1rem; }
  .kicker { display: inline-flex; align-items: center; gap: 0.45rem; font: 600 0.71rem/1.3 ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: 0.14em; text-transform: uppercase; color: var(--accent); margin-bottom: 0.5rem; }
  h1, h2, h3 { text-wrap: balance; }
  h1 { margin: 0 0 0.42rem; font-size: clamp(1.52rem, 2.9vw, 2.25rem); font-weight: 700; letter-spacing: -0.03em; line-height: 1.12; }
  .sub { margin: 0; color: var(--text-muted); max-width: 740px; font-size: 0.93rem; line-height: 1.6; text-wrap: pretty; }
  .sub strong { color: var(--text); font-weight: 600; }
  .panel { background: var(--surface); border: 1px solid var(--rim); box-shadow: var(--rim-specular); border-radius: 16px; padding: 1.2rem 1.35rem; display: grid; gap: 0.95rem; min-width: 0; }
  .panel h2 { margin: 0; font-size: 1.05rem; font-weight: 600; letter-spacing: -0.015em; color: var(--text); }
  .subhead-row { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.6rem; min-width: 0; }
  .btn-row { display: flex; flex-wrap: wrap; gap: 0.45rem; align-items: center; overflow: visible; }
  button {
    display: inline-flex; align-items: center; gap: 0.4rem; min-height: 40px; padding: 0.48rem 0.86rem; border-radius: 9px;
    border: 1px solid var(--rim-strong); background: var(--demo-w-035, rgba(255, 255, 255, 0.035)); color: var(--text); font-weight: 500; font-size: 0.82rem; cursor: pointer; touch-action: manipulation;
    transition: background 160ms ease, border-color 160ms ease;
  }
  button:hover { background: var(--surface-hover); border-color: var(--demo-w-240, rgba(255, 255, 255, 0.24)); }
  button.active, button.primary { background: #f8fafc; color: #090a0f; border-color: #f8fafc; font-weight: 600; }
  button.active:hover, button.primary:hover { background: #e2e8f0; border-color: #e2e8f0; }
  .ui-ico { width: 15px; height: 15px; flex-shrink: 0; }
  .problem-note { margin: 0; padding: 0.7rem 0.92rem; border-radius: 10px; text-wrap: pretty; background: var(--surface-inset); border: 1px solid var(--rim); border-inline-start: 2px solid var(--accent); color: var(--text-muted); font-size: 0.84rem; min-width: 0; }
  .problem-note strong { color: var(--text); }
  .pill, .http-pill {
    display: inline-flex; align-items: center; gap: 0.35rem; border-radius: 999px;
    font: 600 0.71rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums;
    padding: 0.26rem 0.68rem; text-decoration: none; max-width: 100%;
  }
  .pill { background: var(--accent-soft); border: 1px solid rgba(16, 185, 129, 0.28); color: #6ee7b7; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .http-pill { background: var(--demo-w-060, rgba(255, 255, 255, 0.06)); border: 1px solid var(--rim); color: var(--text-muted); border-radius: 6px; white-space: normal; overflow-wrap: anywhere; }
  a { color: #6ee7b7; text-decoration-color: rgba(110, 231, 183, 0.35); text-underline-offset: 3px; }
  a:hover { color: #a7f3d0; }
  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.88em; color: #e2e8f0; }
`;
