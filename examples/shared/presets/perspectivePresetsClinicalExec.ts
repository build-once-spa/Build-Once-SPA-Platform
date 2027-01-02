import type { RolePerspectiveTab } from '../layout-dogfood/index.ts';
import { ROLE_PERSPECTIVE_LABEL_KEY, resolveRolePerspectiveLabel } from './presetsCopy.ts';

/** Executive & academic role perspectives for the Regulated Clinical & HIPAA ABAC Portal. */
export const CLINICAL_EXEC_PERSPECTIVES: ReadonlyArray<RolePerspectiveTab> = [
  {
    id: 'cto',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.CTO),
    focusTag: 'Private Cloud Residency · Unit Economics',
    headline: '100% In-Account HIPAA Residency at $0–$1.50/mo Instead of $30K–$54K/yr PaaS',
    bullets: [
      '<strong>Zero Third-Party SaaS Transit:</strong> Private Origin Gate + Edge Functions keep 100% of TLS, WAF, logs, and clinical assets inside your own cloud account.',
      '<strong>Zero NAT Gateways & Zero Per-Seat Tax:</strong> Replaces $30K–$54K/yr Enterprise PaaS + HIPAA BAA add-ons with pennies-per-month serverless edge delivery.',
      '<strong>Polyglot [0, 1] AI Governance:</strong> Govern JS, TS, Python, C#, and C++ repos across a continuous strictness dial with SARIF 2.1.0 ingestion and zero flaky LLM judges.',
      '<strong>Conservative 3-Year ROI (12-Eng Baseline):</strong> Retains ~$105K–$190K direct cash and reclaims ~5,150+ engineering hours across CI, hosting, staging, and PR governance.',
    ],
    metrics: [
      {
        label: 'Hosting Cost Floor',
        value: '$0.05–$1.50/mo',
        delta: 'vs. $2,500–$4,500/mo Enterprise PaaS + BAA',
      },
      {
        label: 'Year-1 Direct Savings',
        value: '$35K–$63K/yr',
        delta: '12-eng baseline ($100/hr blended, 5 envs)',
      },
      {
        label: 'Data Residency',
        value: '100% Private',
        delta: '0 external SaaS hosts · 14d preview auto-expiry',
      },
    ],
  },
  {
    id: 'founder-ceo',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.FOUNDER_CEO),
    focusTag: 'Enterprise Deals · Runway Preservation',
    headline: 'Pass Hospital Security Questionnaires on Day 1 Without Burning Seed Runway',
    bullets: [
      '<strong>Unblock Regulated Enterprise Contracts:</strong> Answer "Where does patient data live?" with 100% single-tenant private cloud residency + provable row-prefix ABAC isolation instead of 6-month PaaS BAA delays.',
      '<strong>Zero Per-Seat Vendor Escalation:</strong> Scaling from 5 to 50 engineers adds $0 in frontend hosting seat taxes, keeping gross margins > 85% from Seed to Series B.',
      '<strong>Live Customer-Ready Proof:</strong> Share isolated /previews/pr-N/ links with hospital champions under time-limited tokens to close pilots weeks faster.',
      '<strong>Built-In Technical Due Diligence:</strong> Automated SHA provenance, 100/100 RFC scorecards, and live post-deploy regression checks de-risk SOC 2 / HIPAA audits.',
    ],
    metrics: [
      {
        label: 'Runway Retained (3 yr)',
        value: '$105K–$190K',
        delta: 'Direct PaaS + BAA + NAT spend avoided',
      },
      {
        label: 'Enterprise Deal Risk',
        value: '0 SaaS Hops',
        delta: 'Instant in-account HIPAA residency answer',
      },
      {
        label: 'Seat Tax Scaling',
        value: '$0 / seat',
        delta: 'Flat serverless edge cost as team grows',
      },
    ],
  },
  {
    id: 'academic-researcher',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.ACADEMIC_RESEARCHER),
    focusTag: 'Formal Invariants · Monotone Lattices',
    headline: 'Executable Formal Contracts: ABAC Predicates, SHA Provenance & Monotone Rule Lattices',
    bullets: [
      '<strong>Cryptographic Artifact Equivalence:</strong> Decouples build-time asset graphs from mount topology so one digest H(bundle) holds invariant across arbitrary path prefixes.',
      '<strong>Capability-Based Row Isolation:</strong> Models row-prefix ABAC as a decidable predicate P(principal, resource, action) evaluated prior to application memory access.',
      '<strong>Continuous [0, 1] Monotone Filtration:</strong> Governance rules activate monotonically by threshold tau <= effectiveLevel(path), forming a partial order over monorepo zones with lookahead horizons.',
      '<strong>Reproducible Empirical Verification:</strong> Zero mocked metrics—every browser SHA-256 digest, containment sweep, and 7-probe matrix executes deterministically in open source.',
    ],
    metrics: [
      {
        label: 'Proof Model',
        value: '7/7 Decidable',
        delta: 'Deterministic ABAC & mount-invariance probes',
      },
      {
        label: 'Strictness Lattice',
        value: 'tau in [0, 1]',
        delta: 'Monotone rule filtration + ratchet floor',
      },
      {
        label: 'Reproducibility',
        value: '100% Open',
        delta: 'MIT licensed · zero proprietary datasets',
      },
    ],
  },
];
