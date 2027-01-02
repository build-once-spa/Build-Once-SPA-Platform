import {
  ACTION_FEEDBACK_STYLES,
  DEMO_LIGHT_THEME_STYLES,
  DISPLAY_MATRIX_STYLES,
  LAYOUT_DOGFOOD_STYLES,
} from '#shared';
import { BIO_BASE_STYLES } from './bioBaseStyles.ts';

/** Complete Bio-Imaging & 2-Bit Genetic Codec Workbench stylesheet. */
export const BIO_IMAGING_STYLES = `${BIO_BASE_STYLES}
  .bio-split-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.9rem; min-width: 0; }
  .bio-card {
    background: var(--surface-inset); border: 1px solid var(--rim); border-radius: 13px;
    padding: 0.95rem 1.05rem; display: grid; gap: 0.72rem; align-content: start; min-width: 0; max-width: 100%;
  }
  .canvas-frame {
    background: #06080d; border: 1px solid var(--rim-strong); border-radius: 12px;
    padding: 0.55rem; display: flex; justify-content: center; align-items: center; min-width: 0; overflow: hidden;
  }
  .bio-canvas {
    width: 100%; max-width: 340px; aspect-ratio: 1 / 1; height: auto; border-radius: 8px; display: block;
    background: #04060b;
  }
  .helix-canvas {
    width: 100%; max-width: 440px; aspect-ratio: 7 / 5; height: auto; border-radius: 8px; display: block;
    background: #07090f; cursor: grab; touch-action: none;
  }
  .helix-canvas:active { cursor: grabbing; }
  .slider-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(170px, 100%), 1fr)); gap: 0.6rem; min-width: 0; }
  .slider-box {
    background: rgba(9, 10, 15, 0.72); border: 1px solid var(--rim); border-radius: 10px;
    padding: 0.62rem 0.72rem; display: grid; gap: 0.35rem; min-width: 0;
  }
  .slider-box label {
    display: flex; justify-content: space-between; gap: 0.4rem;
    font: 600 0.72rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; color: var(--text-muted);
  }
  .slider-box input[type="range"] {
    width: 100%; min-height: 36px; accent-color: var(--accent); cursor: pointer; touch-action: pan-y;
  }
  .slider-scale {
    display: flex; justify-content: space-between; gap: 0.3rem;
    font: 500 0.6rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums;
    color: var(--text-dim); letter-spacing: 0.02em;
  }
  .control-group-label {
    display: inline-flex; align-items: center; gap: 0.38rem;
    font: 600 0.7rem ui-monospace, SFMono-Regular, Menlo, monospace;
    text-transform: uppercase; letter-spacing: 0.08em; color: #7dd3fc;
  }
  .kv-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(185px, 100%), 1fr)); gap: 0.65rem; min-width: 0; }
  .kv-box, .metric-card, .readout {
    background: var(--surface-inset); border: 1px dashed rgba(148, 163, 184, 0.24); border-radius: 10px;
    padding: 0.66rem 0.8rem; display: grid; gap: 0.18rem; min-width: 0; max-width: 100%;
    box-shadow: none; cursor: default; user-select: text;
  }
  .kv-label {
    display: flex; align-items: center; justify-content: space-between; gap: 0.35rem;
    font: 600 0.65rem ui-monospace, SFMono-Regular, Menlo, monospace; text-transform: uppercase;
    letter-spacing: 0.08em; color: var(--text-dim); overflow-wrap: anywhere;
  }
  .readout-tag {
    font: 600 0.58rem ui-monospace, SFMono-Regular, Menlo, monospace; letter-spacing: 0.08em;
    color: var(--text-dim); opacity: 0.78; flex-shrink: 0;
  }
  .kv-val { font: 600 0.92rem ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; color: var(--text); overflow-wrap: anywhere; }
  .codon-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(84px, 100%), 1fr)); gap: 0.45rem; min-width: 0; }
  .codon-chip {
    background: rgba(9, 10, 15, 0.8); border: 1px solid var(--rim); border-radius: 9px;
    padding: 0.48rem 0.5rem; display: grid; gap: 0.12rem; text-align: center;
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums;
  }
  .codon-chip.mutated { border-color: rgba(245, 158, 11, 0.8); background: rgba(245, 158, 11, 0.14); }
  .codon-chip.stop { border-color: rgba(244, 63, 94, 0.72); background: rgba(244, 63, 94, 0.14); }
  .codon-dna { font-size: 0.78rem; font-weight: 700; color: #7dd3fc; }
  .codon-aa { font-size: 0.72rem; font-weight: 600; color: var(--text); }
  .mutation-banner {
    padding: 0.72rem 0.88rem; border-radius: 10px; border: 1px solid var(--rim-strong);
    background: rgba(56, 189, 248, 0.08); font-size: 0.82rem; color: var(--text); line-height: 1.45; overflow-wrap: anywhere;
  }
  .mutation-banner.silent { border-color: rgba(16, 185, 129, 0.55); background: rgba(16, 185, 129, 0.11); color: #a7f3d0; }
  .mutation-banner.missense { border-color: rgba(245, 158, 11, 0.6); background: rgba(245, 158, 11, 0.11); color: #fde68a; }
  .mutation-banner.nonsense { border-color: rgba(244, 63, 94, 0.65); background: rgba(244, 63, 94, 0.12); color: #fecdd3; }
  .diff-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.7rem; min-width: 0; }
  .diff-card { background: rgba(9, 10, 15, 0.74); border: 1px solid var(--rim); border-radius: 11px; padding: 0.78rem 0.9rem; display: grid; gap: 0.35rem; font-size: 0.8rem; color: var(--text-muted); min-width: 0; }
  .diff-pass { border-color: rgba(16, 185, 129, 0.42); }
  .diff-fail { border-color: rgba(244, 63, 94, 0.42); }
  .diff-title { display: inline-flex; align-items: center; gap: 0.4rem; font-weight: 650; color: var(--text); }
  .diff-code { font: 600 0.74rem ui-monospace, SFMono-Regular, Menlo, monospace; color: #bae6fd; overflow-wrap: anywhere; }
  .legend-row { display: flex; flex-wrap: wrap; gap: 0.65rem; font-size: 0.75rem; color: var(--text-muted); }
  .legend-dot { width: 10px; height: 10px; border-radius: 999px; display: inline-block; margin-right: 0.32rem; vertical-align: middle; }
  .bio-good { color: #6ee7b7; }
  @media (max-width: 880px) { .bio-split-grid, .diff-grid { grid-template-columns: minmax(0, 1fr); } }
  ${ACTION_FEEDBACK_STYLES}
  ${DISPLAY_MATRIX_STYLES}
  ${LAYOUT_DOGFOOD_STYLES}
  ${DEMO_LIGHT_THEME_STYLES}
  :root[data-theme="light"] .control-group-label { color: #0369a1; }
  :root[data-theme="light"] .btn, :root[data-theme="light"] .colormap-btn, :root[data-theme="light"] .mutation-btn {
    background: linear-gradient(180deg, #ffffff 0%, #eef6ff 100%);
    border-color: rgba(2, 132, 199, 0.42); color: #0c4a6e;
    box-shadow: inset 0 1px 0 #ffffff, 0 2px 5px rgba(15, 23, 42, 0.08);
  }
  :root[data-theme="light"] .btn:hover, :root[data-theme="light"] .colormap-btn:hover, :root[data-theme="light"] .mutation-btn:hover {
    background: #e0f2fe; border-color: #0284c7; color: #082f49;
  }
  :root[data-theme="light"] button.primary, :root[data-theme="light"] .race-btn,
  :root[data-theme="light"] .colormap-btn.active, :root[data-theme="light"] .mutation-btn.active {
    background: #0284c7; border-color: #0369a1; color: #ffffff;
    box-shadow: 0 3px 10px rgba(2, 132, 199, 0.28);
  }
  :root[data-theme="light"] .kv-box, :root[data-theme="light"] .metric-card, :root[data-theme="light"] .readout {
    background: #f1f5f9; border: 1px dashed rgba(15, 23, 42, 0.2); box-shadow: none;
  }
`;
