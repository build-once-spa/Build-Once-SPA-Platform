/** Shared obsidian styles for the dismissible RFC-005 §2.5 Interactive Guided Walkthrough Quest Bar. */
export const GUIDED_TOUR_STYLES = `
  .tour-restore-row { display: flex; justify-content: flex-end; }
  .tour-restore-btn {
    min-height: 36px; padding: 0.34rem 0.72rem; font-size: 0.76rem;
    background: var(--demo-w-030, rgba(255, 255, 255, 0.03)); border-color: var(--rim-strong); color: var(--text-muted);
  }
  .tour-bar {
    background: linear-gradient(180deg, rgba(18, 22, 32, 0.94), rgba(11, 13, 20, 0.94));
    border: 1px solid rgba(56, 189, 248, 0.28); box-shadow: var(--rim-specular);
    border-radius: 14px; padding: 0.9rem 1.05rem; display: grid; gap: 0.72rem; min-width: 0; max-width: 100%;
  }
  .tour-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.55rem; min-width: 0; }
  .tour-title-wrap { display: grid; gap: 0.16rem; min-width: 0; }
  .tour-kicker {
    display: inline-flex; align-items: center; gap: 0.38rem;
    font: 600 0.68rem ui-monospace, SFMono-Regular, Menlo, monospace;
    text-transform: uppercase; letter-spacing: 0.08em; color: #7dd3fc;
  }
  .tour-title { font-size: 0.9rem; color: var(--text); overflow-wrap: anywhere; }
  .tour-actions { display: flex; align-items: center; flex-wrap: wrap; gap: 0.45rem; min-width: 0; max-width: 100%; }
  .tour-actions .http-pill { max-width: 100%; white-space: normal; overflow-wrap: anywhere; }
  .tour-hide-btn { min-height: 36px; padding: 0.32rem 0.72rem; font-size: 0.76rem; }
  .tour-steps {
    list-style: none; margin: 0; padding: 0;
    display: grid; grid-template-columns: repeat(auto-fit, minmax(min(210px, 100%), 1fr));
    gap: 0.6rem; min-width: 0;
  }
  .tour-step {
    background: rgba(9, 10, 15, 0.72); border: 1px solid var(--rim); border-radius: 10px;
    padding: 0.65rem 0.75rem; display: grid; gap: 0.36rem; align-content: start; min-width: 0; max-width: 100%;
  }
  .tour-step.current { border-color: rgba(56, 189, 248, 0.55); background: rgba(14, 165, 233, 0.08); }
  .tour-step.done { border-color: rgba(16, 185, 129, 0.48); background: rgba(16, 185, 129, 0.09); }
  .tour-step-head { display: flex; align-items: flex-start; gap: 0.48rem; min-width: 0; }
  .tour-badge {
    width: 22px; height: 22px; flex: 0 0 22px; border-radius: 999px;
    display: inline-flex; align-items: center; justify-content: center;
    font: 700 0.7rem ui-monospace, SFMono-Regular, Menlo, monospace;
    border: 1px solid var(--rim-strong); color: var(--text-muted); background: var(--demo-w-040, rgba(255, 255, 255, 0.04));
  }
  .tour-step.done .tour-badge { border-color: rgba(16, 185, 129, 0.7); background: rgba(16, 185, 129, 0.22); color: #6ee7b7; }
  .tour-step-prompt { font-size: 0.8rem; font-weight: 600; color: var(--text); line-height: 1.32; overflow-wrap: anywhere; }
  .tour-step-why { margin: 0; font-size: 0.75rem; color: var(--text-muted); line-height: 1.42; overflow-wrap: anywhere; }
  .tour-jump-btn {
    justify-self: start; min-height: 36px; padding: 0.24rem 0.62rem; font-size: 0.74rem;
    border-color: rgba(56, 189, 248, 0.36); color: #bae6fd; background: rgba(56, 189, 248, 0.08);
  }
`;
