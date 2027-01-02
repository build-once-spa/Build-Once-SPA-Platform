import type { RolePerspectiveTab } from '../layout-dogfood/index.ts';
import { ROLE_PERSPECTIVE_LABEL_KEY, resolveRolePerspectiveLabel } from './presetsCopy.ts';

/** Executive & academic role perspectives for the Global Financial PnL & Forecast Time-Series Explorer. */
export const FINANCE_EXEC_PERSPECTIVES: ReadonlyArray<RolePerspectiveTab> = [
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
      {
        label: 'Subpath Rollout',
        value: '4 Live Apps',
        delta: '/ · /defense/ · /finance/ · /bio/ on 1 platform',
      },
      {
        label: 'Edge Hosting Floor',
        value: '$0 – $1.50/mo',
        delta: 'Cloud-agnostic static edge / private cloud floor',
      },
      {
        label: 'RFC Governance',
        value: '42 Rules v2.17',
        delta: 'Pinned immutable manifest + SARIF 2.1.0',
      },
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
      {
        label: 'Grid/Chart License',
        value: '$0 / yr',
        delta: 'Zero commercial JS grid/chart runtime deps',
      },
      {
        label: 'Marginal Sandbox Cost',
        value: '< $0.05/mo',
        delta: 'Static edge distribution · instant scale',
      },
      {
        label: 'Buyer Proof Time',
        value: '< 30 sec',
        delta: 'Interactive 50K slice + live benchmark',
      },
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
      {
        label: 'Memory Compression',
        value: '~5.8× SoA',
        delta: 'Contiguous TypedArrays vs. boxed JS objects',
      },
      {
        label: 'Scoring Metrics',
        value: 'Brier + ECE',
        delta: 'Strictly proper probabilistic evaluation',
      },
      {
        label: 'DOM Complexity',
        value: 'O(1) Viewport',
        delta: 'Constant ~26 nodes for N = 50,000 rows',
      },
    ],
  },
];
