/** Cinema SbcVideoPlayer-parity overlay HUD, edge-to-edge fullscreen, auto-hide, and 390px mobile touch ergonomics. */
export const MISSION_FMV_STYLES = `
  .fmv-grid { display: grid; grid-template-columns: minmax(0, 1.45fr) minmax(0, 0.85fr); gap: 1rem; align-items: start; }
  .fmv-stage { display: grid; gap: 0.55rem; min-width: 0; }
  .viewport {
    position: relative; background: #020408; border: 1px solid var(--rim-strong); border-radius: 12px;
    overflow: hidden; aspect-ratio: 16 / 9; min-width: 0; max-width: 100%; user-select: none;
  }
  .viewport.drag-active { border-color: var(--accent); box-shadow: 0 0 0 2px rgba(212, 168, 67, 0.35); }
  .viewport:fullscreen, .viewport:-webkit-full-screen {
    width: 100vw; height: 100vh; max-width: none; border: 0; border-radius: 0; aspect-ratio: auto; background: #000;
  }
  canvas#fmv-canvas, video#fmv-video { width: 100%; height: 100%; display: block; background: #000; object-fit: contain; }
  .hidden { display: none !important; }
  .fmv-top-pill {
    position: absolute; top: 0.55rem; left: 0.6rem; right: 0.6rem; z-index: 4;
    display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; pointer-events: none;
    transition: opacity 220ms ease, transform 220ms ease;
  }
  .fmv-top-badge {
    display: inline-flex; align-items: center; gap: 0.4rem; padding: 0.22rem 0.58rem; border-radius: 999px;
    background: rgba(6, 8, 12, 0.72); border: 1px solid var(--demo-w-140, rgba(255, 255, 255, 0.14)); backdrop-filter: blur(8px);
    font: 600 0.7rem ui-monospace, SFMono-Regular, Menlo, monospace; color: #f3f5f8;
    max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
  }
  .fmv-live-dot { width: 7px; height: 7px; border-radius: 999px; background: #10b981; flex-shrink: 0; }
  .fmv-kbd-hint {
    padding: 0.2rem 0.5rem; border-radius: 6px; background: rgba(6, 8, 12, 0.65); border: 1px solid var(--demo-w-120, rgba(255, 255, 255, 0.12));
    font: 500 0.66rem ui-monospace, SFMono-Regular, Menlo, monospace; color: #cbd5e1; white-space: nowrap;
  }
  .fmv-hud {
    position: absolute; left: 0; right: 0; bottom: 0; z-index: 5;
    padding: 1.45rem 0.68rem 0.52rem; display: grid; gap: 0.3rem;
    background: linear-gradient(to top, rgba(6, 8, 12, 0.94), rgba(6, 8, 12, 0.58) 62%, transparent);
    transition: opacity 220ms ease, transform 220ms ease; min-width: 0;
  }
  .viewport.hud-idle .fmv-hud, .viewport.hud-idle .fmv-top-pill { opacity: 0; pointer-events: none; transform: translateY(6px); }
  .viewport.hud-idle { cursor: none; }
  .fmv-hud-scrub-row { display: flex; align-items: center; gap: 0.5rem; min-width: 0; }
  .scrubber.fmv-hud-scrubber {
    flex: 1 1 auto; min-width: 0; width: 100%; height: 22px; min-height: 22px; margin: 0;
    accent-color: var(--accent); cursor: pointer; touch-action: manipulation;
  }
  .fmv-timecode {
    flex-shrink: 0; font: 600 0.69rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums;
    color: #e2e8f0; white-space: nowrap;
  }
  .fmv-empty-state {
    position: absolute; inset: 0 0 74px 0; z-index: 3; display: grid; place-content: center;
    text-align: center; gap: 0.35rem; padding: 1rem 1.25rem; pointer-events: none;
    background: radial-gradient(circle at center, rgba(15, 23, 42, 0.72), rgba(2, 4, 8, 0.92));
    color: #e2e8f0; font-size: 0.82rem; line-height: 1.45;
  }
  .fmv-empty-state strong { font-size: 0.92rem; color: #f8fafc; letter-spacing: -0.01em; }
  .fmv-empty-state span { max-width: 44ch; color: #94a3b8; }
  .fmv-hud-controls {
    display: flex; align-items: center; justify-content: space-between; gap: 0.3rem; row-gap: 0.25rem; min-width: 0; flex-wrap: wrap;
  }
  .fmv-hud-group { display: flex; align-items: center; gap: 0.25rem; min-width: 0; flex-wrap: wrap; }
  .fmv-hud-btn {
    min-width: 34px; min-height: 34px; padding: 0.24rem 0.44rem; border-radius: 8px;
    border: 1px solid var(--demo-w-160, rgba(255, 255, 255, 0.16)); background: rgba(9, 12, 18, 0.74); color: #f8fafc;
    font: 600 0.71rem ui-monospace, SFMono-Regular, Menlo, monospace; display: inline-flex; align-items: center;
    justify-content: center; gap: 0.24rem; flex-shrink: 0; backdrop-filter: blur(6px);
  }
  .fmv-hud-btn:hover:not(:disabled) { background: rgba(212, 168, 67, 0.22); border-color: rgba(212, 168, 67, 0.7); }
  .fmv-hud-btn.primary { background: rgba(212, 168, 67, 0.92); border-color: rgba(253, 230, 138, 0.8); color: #0b0d12; }
  .fmv-hud-select {
    min-height: 34px; padding: 0.18rem 0.38rem; border-radius: 8px;
    border: 1px solid var(--demo-w-160, rgba(255, 255, 255, 0.16)); background: rgba(9, 12, 18, 0.78); color: #f8fafc;
    font: 600 0.71rem ui-monospace, SFMono-Regular, Menlo, monospace; cursor: pointer; flex-shrink: 0;
  }
  .fmv-hud button:disabled, .fmv-hud select:disabled, .fmv-hud input:disabled {
    opacity: 0.42; cursor: not-allowed; pointer-events: none;
  }
  .fmv-debrief-strip {
    display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.45rem;
    padding: 0.48rem 0.65rem; border-radius: 10px; background: var(--surface-inset); border: 1px solid var(--rim); min-width: 0;
  }
  .fmv-debrief-hint { font-size: 0.75rem; color: var(--text-dim); margin: 0; line-height: 1.38; }
  @media (max-width: 640px) {
    .fmv-kbd-hint, .fmv-hud-hide-sm { display: none; }
    .fmv-hud { padding: 0.95rem 0.45rem 0.36rem; gap: 0.22rem; }
    .fmv-hud-controls { gap: 0.22rem; }
    .fmv-hud-group { gap: 0.2rem; }
    .fmv-hud-btn { min-width: 36px; min-height: 36px; padding: 0.22rem 0.38rem; font-size: 0.69rem; }
    .fmv-hud-select { min-height: 36px; padding: 0.18rem 0.3rem; font-size: 0.69rem; }
    .fmv-timecode { font-size: 0.64rem; }
  }
  [data-layout-mode="mobile-compact"] .fmv-kbd-hint,
  [data-layout-mode="mobile-compact"] .fmv-hud-hide-sm { display: none; }
  [data-layout-mode="mobile-compact"] .fmv-hud { padding: 0.95rem 0.45rem 0.36rem; gap: 0.22rem; }
  [data-layout-mode="mobile-compact"] .fmv-hud-controls { gap: 0.22rem; }
  [data-layout-mode="mobile-compact"] .fmv-hud-group { gap: 0.2rem; }
  [data-layout-mode="mobile-compact"] .fmv-hud-btn { min-width: 36px; min-height: 36px; padding: 0.22rem 0.38rem; font-size: 0.69rem; }
  [data-layout-mode="mobile-compact"] .fmv-hud-select { min-height: 36px; padding: 0.18rem 0.3rem; font-size: 0.69rem; }
`;
