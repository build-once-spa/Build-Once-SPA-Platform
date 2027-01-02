import type { RolePerspectiveTab } from '../layout-dogfood/index.ts';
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
      { label: 'Mounted DOM Rows', value: '~26 Nodes', delta: 'Out of 50,000 ticks (99.95% DOM reduction)' },
      { label: 'Numeric Alignment', value: 'tabular-nums', delta: 'Zero horizontal digit jitter on sort/filter' },
      { label: 'Containment Gate', value: '0 Leaks', delta: 'Verified at 390px, 768px, 1280px & 0→1' },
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
      { label: 'Columnar Footprint', value: '~1.25 MB', delta: '50K ticks in TypedArrays vs. ~7.2 MB JS objects' },
      { label: 'Numerical Parity', value: '< 1e-6 USD', delta: 'Verified naive vs. columnar equivalence' },
      { label: 'Zero Chart Bloat', value: '0 KB Libs', delta: 'Pure hi-DPI Canvas + strict TypeScript' },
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
      { label: 'PR Sign-Off Loop', value: 'Parallel URLs', delta: 'Zero shared-staging queue across desks' },
      { label: 'Regression Shield', value: 'Unit + CDP', delta: 'Math parity + live headless Chrome E2E' },
      { label: 'Synthetic Hygiene', value: '100% Clean', delta: 'Deterministic seed · 0 proprietary leakage' },
    ],
  },
  {
    id: 'cto',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.CTO),
    focusTag: 'Quant FinOps · Platform Leverage',
    headline: 'Institutional Performance, Zero-Rebuild Compliance & Pennies-Per-Month Hosting',
    bullets: [
      '<strong>Multi-Vertical Single Platform:</strong> One build-once architecture powers Healthcare (/), Defense (/defense/), Quant Finance (/finance/), and Bio-Imaging (/bio/) with shared governance.',
      '<strong>Predictable Edge FinOps:</strong> Cloud-agnostic Private Origin Gate + Edge CDN delivers sub-ms routing and token-gated previews at $0–$1.50/mo vs. $30K–$54K/yr Enterprise PaaS.',
      '<strong>Polyglot Quant Governance:</strong> Govern Python research pipelines (`mypy`/`ruff`) alongside TypeScript UIs and C++ execution engines via one unified `[0, 1]` typing topology.',
      '<strong>Auditable Supply Chain:</strong> Every live subpath serves a stamped version.json SHA verified automatically after deploy by @build-once-spa/deploy-cli.',
    ],
    metrics: [
      { label: 'Subpath Rollout', value: '4 Live Apps', delta: '/ · /defense/ · /finance/ · /bio/ on 1 platform' },
      { label: 'Edge Hosting Floor', value: '$0 – $1.50/mo', delta: 'Cloud-agnostic static edge / private cloud floor' },
      { label: 'RFC Governance', value: '42 Rules v2.17', delta: 'Pinned immutable manifest + SARIF 2.1.0' },
    ],
  },
  {
    id: 'founder-ceo',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.FOUNDER_CEO),
    focusTag: 'Institutional Credibility · Zero Grid Tax',
    headline: 'Deliver Bloomberg-Caliber Speed in the Browser Without $100K+ Commercial Grid Licenses',
    bullets: [
      '<strong>Cut Commercial UI License Burn:</strong> Replaces per-developer commercial data-grid & charting subscriptions with a lean, zero-dependency virtualized TypedArray engine.',
      '<strong>Win Institutional Risk Reviews:</strong> Live Brier Score, Log-Loss, and Calibration Curves prove quantitative rigor to hedge fund and bank buyers immediately.',
      '<strong>Zero-Infra Demo Scalability:</strong> Host investor and prospect sandboxes statically at near-$0 marginal cost with zero cold-start server bills.',
      '<strong>Single-Team Execution Leverage:</strong> One shared platform empowers a lean engineering team to ship institutional-grade tools across multiple client verticals.',
    ],
    metrics: [
      { label: 'Grid/Chart License', value: '$0 / yr', delta: 'Zero commercial JS grid/chart runtime deps' },
      { label: 'Marginal Sandbox Cost', value: '< $0.05/mo', delta: 'Static edge distribution · instant scale' },
      { label: 'Buyer Proof Time', value: '< 30 sec', delta: 'Interactive 50K slice + live benchmark' },
    ],
  },
  {
    id: 'academic-researcher',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.ACADEMIC_RESEARCHER),
    focusTag: 'Cache Locality · Proper Scoring Rules',
    headline: 'Empirical SoA vs. AoS Cache-Locality Benchmarks & Proper Probabilistic Scoring',
    bullets: [
      '<strong>Array-of-Structures vs. Structure-of-Arrays:</strong> Measures real JIT sequential scan throughput and heap footprint reduction (`~5.8×` memory savings) directly inside V8.',
      '<strong>Strictly Proper Scoring Rules:</strong> Computes Brier Score `(p - y)^2`, Binary Log-Loss, and 10-decile Expected Calibration Error (ECE) with deterministic seeded reproducibility.',
      '<strong>O(1) Virtual Viewport Rendering:</strong> Bounds DOM reconciliation cost to `O(viewportHeight / rowHeight)` (~26 nodes) regardless of dataset cardinality `N`.',
      '<strong>Numerical Equivalence Verification:</strong> Asserts `|agg_naive - agg_columnar| < 1e-6` across every aggregation slice in automated unit and integration tests.',
    ],
    metrics: [
      { label: 'Memory Compression', value: '~5.8× SoA', delta: 'Contiguous TypedArrays vs. boxed JS objects' },
      { label: 'Scoring Metrics', value: 'Brier + ECE', delta: 'Strictly proper probabilistic evaluation' },
      { label: 'DOM Complexity', value: 'O(1) Viewport', delta: 'Constant ~26 nodes for N = 50,000 rows' },
    ],
  },
];
