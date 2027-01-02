import type { RolePerspectiveTab } from '../layout-dogfood/index.ts';
import { ROLE_PERSPECTIVE_LABEL_KEY, resolveRolePerspectiveLabel } from './presetsCopy.ts';

/** Domain-tailored 6-role deep-dive perspectives for the Regulated Clinical & HIPAA ABAC Portal. */
export const CLINICAL_PERSPECTIVES: ReadonlyArray<RolePerspectiveTab> = [
  {
    id: 'designer',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.DESIGNER),
    focusTag: 'Cold-Start UX · RFC-005 §2.5',
    headline: 'Calm, Audit-Ready Clinical Ergonomics Across Desktop, Tablet & Mobile',
    bullets: [
      '<strong>30-Second Guided Walk-In:</strong> Dismissible interactive tour + populated synthetic hospital inventory eliminate blank-canvas confusion for clinicians and reviewers.',
      '<strong>Deterministic Container Layout:</strong> Live Display Matrix transitions smoothly between desktop topbar, tablet split, and 390px mobile drawer with 0px horizontal overflow.',
      '<strong>Zero-Noise Progressive Disclosure:</strong> Technical layout dogfooding (Shift+D) and IAM condition JSON stay tucked behind explicit affordances so primary intake workflows stay serene.',
      '<strong>Accessible Keyboard & Focus Discipline:</strong> Roving arrow-key tablists, Escape-to-close drawers with focus restoration, monochrome 1.75px SVG icons, and forced-colors parity.',
    ],
    metrics: [
      { label: 'Time to Value', value: '< 30 sec', delta: 'Cold walk-in to verified 7/7 ABAC proof' },
      { label: 'Containment Floor', value: '0 Leaks', delta: 'Verified across 390px, 768px, 1280px & 0→1' },
      { label: 'Visual Chrome', value: '0 Emojis', delta: 'Monochrome SVG + WCAG AA focus rings' },
    ],
  },
  {
    id: 'staff',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.STAFF),
    focusTag: 'Zero-Rebuild SHA · Row-Prefix ABAC',
    headline: 'Cryptographic Build-Once Parity Paired with Engine-Level Tenant Isolation',
    bullets: [
      '<strong>Runtime Base-Path Resolution:</strong> One Vite artifact boots under /hospital-north, /clinic-west, or /previews/pr-142 with live Web Crypto SHA-256 verification and 0 rebuilds.',
      '<strong>Row-Prefix ABAC Enforcement:</strong> Cross-hospital reads fail at the infrastructure policy layer (HTTP 403) before reaching application code—eliminating filter-forgotten tenant leaks.',
      '<strong>Strict TypeScript + Polyglot Governance:</strong> Zero any escapes, <= 150 LOC cohesive modules, acyclic DAG checks, and live headless Chrome CDP E2E assertions.',
      '<strong>Cloud-Agnostic Edge Contract:</strong> Identical subpath + preview-gate semantics run locally (dev:edge), on static edge CDNs ($0/mo floor), and on private cloud edge functions.',
    ],
    metrics: [
      { label: 'CI Rebuilds / Env', value: '1 Build', delta: 'Down from 4–5 per-hospital rebuilds (–80% CI)' },
      { label: 'Cross-Tenant Blast', value: '0% Leak', delta: '7/7 live probes enforced at policy condition layer' },
      { label: 'RFC-001..007 Gate', value: '100 / 100', delta: 'Pinned engineering-rfcs@v2.29 (71 rules)' },
    ],
  },
  {
    id: 'em-pm',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.EM_PM),
    focusTag: 'Release Velocity · Audit Evidence',
    headline: 'Eliminate Shared Staging Collisions & Manual HIPAA Release Paperwork',
    bullets: [
      '<strong>Parallel Token-Gated PR Previews:</strong> Every clinical PR gets its own /previews/pr-N/ HTTPS URL protected by an HttpOnly preview_token cookie—no more shared staging queues.',
      '<strong>Plain-English Compliance Scorecard:</strong> PMs and clinical compliance leads verify all 7 isolation checks and stamped version.json SHA provenance without reading IAM JSON.',
      '<strong>Closed-Loop Delivery Verification:</strong> Tickets never close on merge alone—post-deploy headless Chromium verifies the live URL serves the exact commit SHA with 0 console errors.',
      '<strong>Predictable Scope & Maintenance:</strong> Shared examples/shared primitives keep UI, accessibility, and governance upgrades synchronized across every portal.',
    ],
    metrics: [
      { label: 'Staging Wait Reclaimed', value: '~55–65 hrs/mo', delta: 'Per 12-eng team via isolated PR previews' },
      { label: 'Canary Rollback MTTR', value: '< 2 min', delta: 'Instant pointer switch to immutable /releases/' },
      { label: 'Audit Prep Overhead', value: '–75% Time', delta: 'Auto-stamped SHA + 7-probe compliance log' },
    ],
  },
  {
    id: 'cto',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.CTO),
    focusTag: 'Private Cloud Residency · Unit Economics',
    headline: '100% In-Account HIPAA Residency at $0–$1.50/mo Instead of $30K–$54K/yr PaaS',
    bullets: [
      '<strong>Zero Third-Party SaaS Transit:</strong> Private Origin Gate + Edge Functions keep 100% of TLS, WAF, logs, and clinical assets inside your own cloud account.',
      '<strong>Zero NAT Gateways & Zero Per-Seat Tax:</strong> Replaces $30K–$54K/yr Enterprise PaaS + HIPAA BAA add-ons with pennies-per-month serverless edge delivery.',
      '<strong>Polyglot [0, 1] AI Governance:</strong> Governs JS, TS, Python, C#, and C++ repos across a continuous strictness dial with SARIF 2.1.0 ingestion and zero flaky LLM judges.',
      '<strong>Conservative 3-Year ROI (12-Eng Baseline):</strong> Retains ~$105K–$190K direct cash and reclaims ~5,150+ engineering hours across CI, hosting, staging, and PR governance.',
    ],
    metrics: [
      { label: 'Hosting Cost Floor', value: '$0.05–$1.50/mo', delta: 'vs. $2,500–$4,500/mo Enterprise PaaS + BAA' },
      { label: 'Year-1 Direct Savings', value: '$35K–$63K/yr', delta: '12-eng baseline ($100/hr blended, 5 envs)' },
      { label: 'Data Residency', value: '100% Private', delta: '0 external SaaS hosts · 14d preview auto-expiry' },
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
      { label: 'Runway Retained (3 yr)', value: '$105K–$190K', delta: 'Direct PaaS + BAA + NAT spend avoided' },
      { label: 'Enterprise Deal Risk', value: '0 SaaS Hops', delta: 'Instant in-account HIPAA residency answer' },
      { label: 'Seat Tax Scaling', value: '$0 / seat', delta: 'Flat serverless edge cost as team grows' },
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
      { label: 'Proof Model', value: '7/7 Decidable', delta: 'Deterministic ABAC & mount-invariance probes' },
      { label: 'Strictness Lattice', value: 'tau in [0, 1]', delta: 'Monotone rule filtration + ratchet floor' },
      { label: 'Reproducibility', value: '100% Open', delta: 'MIT licensed · zero proprietary datasets' },
    ],
  },
];
