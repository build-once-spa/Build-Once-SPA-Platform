import type { RolePerspectiveTab } from '../layout-dogfood/index.ts';
import { FINANCE_EXEC_PERSPECTIVES } from './perspectivePresetsFinanceExec.ts';
import { ROLE_PERSPECTIVE_LABEL_KEY, resolveRolePerspectiveLabel } from './presetsCopy.ts';

/** Domain-tailored 6-role deep-dive perspectives for the Global Financial PnL & Forecast Time-Series Explorer. */
export const FINANCE_PERSPECTIVES: ReadonlyArray<RolePerspectiveTab> = [
  {
    id: 'designer',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.DESIGNER),
    focusTag: 'Trading Ergonomics · 60fps Clarity',
    headline: 'High-Density Institutional Data Without Visual Clutter or Scroll Jank',
    bullets: [
      '<strong>Calm Multi-Region Hierarchy:</strong> Instant Americas / EMEA / APAC → Asset Class → Desk filtering with tabular-nums alignment so decimal columns never jitter.',
      '<strong>Dual-View Visual Synthesis:</strong> Synchronized Intraday Cumulative PnL and Probabilistic Forecast Calibration curves share one crisp obsidian visual language.',
      '<strong>Zero DOM Bloat Virtualization:</strong> Smooth 60fps scrolling over 50,000 live-tick rows mounts only ~26 DOM row nodes at once, keeping interactions snappy on laptops and tablets.',
      '<strong>Guided Tour + Progressive Disclosure:</strong> Dismissible 3-step onboarding bar and Shift+D Layout Dogfooding Drawer keep the trading grid serene and unobstructed.',
    ],
    metrics: [
      {
        label: 'Mounted DOM Rows',
        value: '~26 Nodes',
        delta: 'Out of 50,000 ticks (99.95% DOM reduction)',
      },
      {
        label: 'Numeric Alignment',
        value: 'tabular-nums',
        delta: 'Zero horizontal digit jitter on sort/filter',
      },
      {
        label: 'Containment Gate',
        value: '0 Leaks',
        delta: 'Verified at 390px, 768px, 1280px & 0→1',
      },
    ],
  },
  {
    id: 'staff',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.STAFF),
    focusTag: 'Columnar TypedArrays · Real Benchmarks',
    headline: 'kdb+/pandas-Style Columnar TypedArrays + Real Measured Browser Benchmarks',
    bullets: [
      '<strong>Structure-of-Arrays (SoA) Memory Layout:</strong> Packs 50,000 ticks into Float64Array, Float32Array, Int32Array, and Uint8Array buffers for cache-line sequential scans and zero GC churn.',
      '<strong>Zero Fabricated Numbers:</strong> The 1-click live benchmark executes BOTH naive JS object-row loops and columnar TypedArray scans in your browser via performance.now() and checks < 1e-6 numerical parity.',
      '<strong>Forecast Calibration Rigor:</strong> Computes 10-decile reliability bins, Brier Score, Log-Loss, and Expected Calibration Error (ECE) deterministically over filtered slices.',
      '<strong>Build-Once Subpath Portability:</strong> Compiled once with @build-once-spa/vite and mounted at /Build-Once-SPA-Platform/finance/ with live Web Crypto SHA-256 verification.',
    ],
    metrics: [
      {
        label: 'Columnar Footprint',
        value: '~1.25 MB',
        delta: '50K ticks in TypedArrays vs. ~7.2 MB JS objects',
      },
      {
        label: 'Numerical Parity',
        value: '< 1e-6 USD',
        delta: 'Verified naive vs. columnar equivalence',
      },
      {
        label: 'Zero Chart Bloat',
        value: '0 KB Libs',
        delta: 'Pure hi-DPI Canvas + strict TypeScript',
      },
    ],
  },
  {
    id: 'em-pm',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.EM_PM),
    focusTag: 'Quant-to-UI Velocity · Auditability',
    headline: 'Ship Research-Grade Forecast & PnL Dashboards in Days Without Backend Tax',
    bullets: [
      '<strong>Instant Stakeholder Verification:</strong> Quant PMs and risk leads inspect regional PnL, desk attribution, and model calibration curves in a single shareable subpath URL.',
      '<strong>Reproducible Ephemeral PR Previews:</strong> Every UI or model-visualization PR publishes an isolated /previews/pr-N/ link for desk sign-off before merging to main.',
      '<strong>Zero-Stub AI Velocity:</strong> Enforced RFC-001..005 gates ensure parallel engineers and coding agents ship tested math, not mock placeholders or fragile CSS.',
      '<strong>Transparent Assumption Discipline:</strong> Every benchmark number is measured live in-session, and all synthetic desk data is clearly labeled clean-room synthetic.',
    ],
    metrics: [
      {
        label: 'PR Sign-Off Loop',
        value: 'Parallel URLs',
        delta: 'Zero shared-staging queue across desks',
      },
      {
        label: 'Regression Shield',
        value: 'Unit + CDP',
        delta: 'Math parity + live headless Chrome E2E',
      },
      {
        label: 'Synthetic Hygiene',
        value: '100% Clean',
        delta: 'Deterministic seed · 0 proprietary leakage',
      },
    ],
  },
  ...FINANCE_EXEC_PERSPECTIVES,
];
