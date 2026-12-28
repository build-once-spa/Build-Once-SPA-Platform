import { SBC_LIGHT_THEME_CSS } from '@openwebclient/ui-tokens/theme';

/** Shared theme-toggle button chrome and high-contrast Light Theme (`:root[data-theme="light"]`) overrides across all 4 demos. */
export const DEMO_LIGHT_THEME_STYLES = `${SBC_LIGHT_THEME_CSS}
  .theme-toggle-btn {
    min-width: 36px; width: 36px; min-height: 36px; height: 36px; padding: 0;
    border-radius: 9px; justify-content: center; align-items: center; flex-shrink: 0;
    border: 1px solid var(--rim-strong); background: var(--demo-w-050, rgba(255, 255, 255, 0.05)); color: var(--text-muted);
    cursor: pointer; display: inline-flex; transition: color 150ms ease, background 150ms ease, border-color 150ms ease;
  }
  .theme-toggle-btn:hover { color: var(--text); border-color: var(--accent); background: var(--accent-soft); }
  :root[data-theme="light"] {
    color-scheme: light;
    --bg: #f8fafc; --bg-elevated: #ffffff; --surface: #ffffff; --surface-inset: #f1f5f9; --surface-hover: #e2e8f0;
    --rim: rgba(15, 23, 42, 0.14); --rim-strong: rgba(15, 23, 42, 0.24);
    --rim-specular: inset 0 1px 0 rgba(255, 255, 255, 0.92), 0 1px 2px rgba(15, 23, 42, 0.05);
    --text: #0f172a; --text-muted: #475569; --text-dim: #64748b;
    --accent: #0284c7; --accent-soft: rgba(2, 132, 199, 0.11); --accent-rim: rgba(2, 132, 199, 0.42);
    --ok: #059669; --ok-soft: rgba(5, 150, 105, 0.11); --good: #059669;
    --warn: #b45309; --warn-soft: rgba(180, 83, 9, 0.11);
    --danger: #e11d48; --danger-soft: rgba(225, 29, 72, 0.09); --bad: #e11d48;
  }
  :root[data-theme="light"] body { background: var(--bg); background-image: none; color: var(--text); }
  :root[data-theme="light"] a { color: #0369a1; text-decoration-color: rgba(3, 105, 161, 0.35); }
  :root[data-theme="light"] a:hover { color: #075985; }
  :root[data-theme="light"] code { color: #0f172a; background: rgba(15, 23, 42, 0.06); padding: 0.05rem 0.28rem; border-radius: 4px; }
  :root[data-theme="light"] .skip-link { background: #0f172a; color: #f8fafc; }
  :root[data-theme="light"] .topbar { background: rgba(248, 250, 252, 0.92); border-bottom-color: var(--rim); box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06); }
  :root[data-theme="light"] .topnav a { color: #475569; }
  :root[data-theme="light"] .topnav a:hover { color: #0f172a; background: rgba(15, 23, 42, 0.06); }
  :root[data-theme="light"] .brand-mark { background: #e0f2fe; border-color: rgba(2, 132, 199, 0.32); color: #0369a1; }
  :root[data-theme="light"] .theme-toggle-btn,
  :root[data-theme="light"] .dogfood-trigger { background: #ffffff; border-color: var(--rim-strong); color: #334155; }
  :root[data-theme="light"] .theme-toggle-btn:hover,
  :root[data-theme="light"] .dogfood-trigger:hover { background: #e0f2fe; border-color: #0284c7; color: #0c4a6e; }
  :root[data-theme="light"] .banner { background: linear-gradient(135deg, #ffffff, #f1f5f9); border-color: var(--rim); }
  :root[data-theme="light"] .kicker { color: #0369a1; }
  :root[data-theme="light"] button, :root[data-theme="light"] select {
    background: #ffffff; border-color: var(--rim-strong); color: #0f172a;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.06);
  }
  :root[data-theme="light"] button:hover, :root[data-theme="light"] select:hover { background: #f1f5f9; border-color: rgba(2, 132, 199, 0.55); }
  :root[data-theme="light"] button.primary, :root[data-theme="light"] button.active {
    background: #0f172a; border-color: #0f172a; color: #ffffff; box-shadow: 0 2px 6px rgba(15, 23, 42, 0.18);
  }
  :root[data-theme="light"] button.primary:hover, :root[data-theme="light"] button.active:hover { background: #1e293b; border-color: #1e293b; }
  :root[data-theme="light"] button.secondary-cta { background: #fef3c7; border-color: rgba(180, 83, 9, 0.45); color: #92400e; }
  :root[data-theme="light"] .danger-btn { background: #ffe4e6; border-color: rgba(225, 29, 72, 0.45); color: #9f1239; }
  :root[data-theme="light"] .pill, :root[data-theme="light"] .status-pill {
    background: #ecfdf5; border-color: rgba(5, 150, 105, 0.32); color: #065f46;
  }
  :root[data-theme="light"] .http-pill, :root[data-theme="light"] .badge, :root[data-theme="light"] .badge-chip, :root[data-theme="light"] .pk-tag {
    background: #e2e8f0; border-color: rgba(15, 23, 42, 0.14); color: #334155;
  }
  :root[data-theme="light"] .badge.completed, :root[data-theme="light"] .audit-pass-badge, :root[data-theme="light"] .hit-yes { background: #d1fae5; color: #065f46; border-color: rgba(5, 150, 105, 0.35); }
  :root[data-theme="light"] .badge.protected, :root[data-theme="light"] .audit-protected-badge { background: #ccfbf1; color: #115e59; border-color: rgba(13, 148, 136, 0.35); }
  :root[data-theme="light"] .badge.pending { background: #fef3c7; color: #92400e; }
  :root[data-theme="light"] .badge.denied { background: #ffe4e6; color: #9f1239; }
  :root[data-theme="light"] .diff-card { background: #ffffff; border-color: var(--rim); }
  :root[data-theme="light"] .diff-fail { background: #fff1f2; border-color: rgba(225, 29, 72, 0.32); }
  :root[data-theme="light"] .diff-pass { background: #ecfdf5; border-color: rgba(5, 150, 105, 0.32); }
  :root[data-theme="light"] .diff-fail .diff-title, :root[data-theme="light"] .pnl-neg { color: #be123c; }
  :root[data-theme="light"] .diff-pass .diff-title, :root[data-theme="light"] .pnl-pos, :root[data-theme="light"] .bio-good, :root[data-theme="light"] .save-txt, :root[data-theme="light"] .case-id, :root[data-theme="light"] .role-metric-val { color: #047857; }
  :root[data-theme="light"] .diff-code { background: #f1f5f9; border-color: var(--rim); color: #0f172a; }
  :root[data-theme="light"] .tour-bar { background: linear-gradient(180deg, #ffffff, #f0f9ff); border-color: rgba(2, 132, 199, 0.32); }
  :root[data-theme="light"] .tour-kicker { color: #0369a1; }
  :root[data-theme="light"] .tour-step { background: #ffffff; border-color: var(--rim); }
  :root[data-theme="light"] .tour-step.current { background: #e0f2fe; border-color: #0284c7; }
  :root[data-theme="light"] .tour-step.done { background: #ecfdf5; border-color: #059669; }
  :root[data-theme="light"] .tour-step.done .tour-badge { background: #d1fae5; color: #065f46; border-color: #059669; }
  :root[data-theme="light"] .tour-jump-btn { background: #e0f2fe; border-color: rgba(2, 132, 199, 0.45); color: #0c4a6e; }
  :root[data-theme="light"] .dogfood-drawer { background: rgba(255, 255, 255, 0.97); box-shadow: 0 20px 50px rgba(15, 23, 42, 0.18); }
  :root[data-theme="light"] .dogfood-sweep-status.pass { background: #ecfdf5; color: #065f46; }
  :root[data-theme="light"] .dogfood-sweep-status.fail { background: #fff1f2; color: #9f1239; }
  :root[data-theme="light"] .role-metric, :root[data-theme="light"] .slider-box, :root[data-theme="light"] .kv-box, :root[data-theme="light"] .codon-chip { background: #f1f5f9; border-color: var(--rim); }
  :root[data-theme="light"] .hero-lens-strip { background: #ffffff; border-color: var(--rim); }
  :root[data-theme="light"] .hero-lens-btn { background: #f8fafc; border-color: var(--rim); color: #475569; box-shadow: none; }
  :root[data-theme="light"] .hero-lens-btn:hover { background: #e2e8f0; color: #0f172a; }
  :root[data-theme="light"] .hero-lens-btn.active { background: #e0f2fe; border-color: #0284c7; color: #0c4a6e; box-shadow: none; }
  :root[data-theme="light"] .codon-dna { color: #0369a1; }
  :root[data-theme="light"] .codon-chip.mutated { background: #fef3c7; border-color: #d97706; }
  :root[data-theme="light"] .codon-chip.stop { background: #ffe4e6; border-color: #e11d48; }
  :root[data-theme="light"] .mutation-banner.silent { background: #ecfdf5; border-color: #059669; color: #065f46; }
  :root[data-theme="light"] .mutation-banner.missense { background: #fef3c7; border-color: #d97706; color: #92400e; }
  :root[data-theme="light"] .mutation-banner.nonsense { background: #ffe4e6; border-color: #e11d48; color: #9f1239; }
  :root[data-theme="light"] .pm-scorecard, :root[data-theme="light"] .gate-box.pass-banner, :root[data-theme="light"] .gate-banner.pass-banner { background: #ecfdf5; border-color: rgba(5, 150, 105, 0.35); color: #065f46; }
  :root[data-theme="light"] .pm-scorecard-head, :root[data-theme="light"] .pm-scorecard-note { color: #065f46; }
  :root[data-theme="light"] .pm-scorecard-plain { background: #ffffff; color: #0f172a; }
  :root[data-theme="light"] .audit-impact { color: #334155; }
  :root[data-theme="light"] .blocked-row { background: #fff1f2; border-color: rgba(225, 29, 72, 0.25); }
  :root[data-theme="light"] .abac-verdict-banner.verdict-allow { background: #ecfdf5; border-color: rgba(5, 150, 105, 0.42); }
  :root[data-theme="light"] .abac-verdict-banner.verdict-deny { background: #fff1f2; border-color: rgba(225, 29, 72, 0.45); }
  :root[data-theme="light"] .glossary-term { color: #b45309; }
  :root[data-theme="light"] .vgrid-head { background: #e2e8f0; border-bottom-color: var(--rim-strong); }
  :root[data-theme="light"] .vgrid-row { border-bottom-color: rgba(15, 23, 42, 0.08); }
  :root[data-theme="light"] .vgrid-row:hover { background: rgba(15, 23, 42, 0.04); }
  :root[data-theme="light"] .vgrid-sort-btn { background: transparent; border: 0; box-shadow: none; color: #334155; }
  :root[data-theme="light"] .vgrid-sort-btn:hover, :root[data-theme="light"] .vgrid-sort-btn.active-sort { color: #047857; background: rgba(5, 150, 105, 0.1); }
  :root[data-theme="light"] .fmv-hud-btn, :root[data-theme="light"] .fmv-hud-select { background: rgba(9, 12, 18, 0.78); border-color: rgba(255, 255, 255, 0.18); color: #f8fafc; box-shadow: none; }
  :root[data-theme="light"] .fmv-hud-btn.primary { background: rgba(212, 168, 67, 0.94); border-color: rgba(253, 230, 138, 0.85); color: #0b0d12; }
`;
