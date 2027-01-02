import type { RolePerspectiveTab } from '../layout-dogfood/index.ts';
import { CLINICAL_EXEC_PERSPECTIVES } from './perspectivePresetsClinicalExec.ts';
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
      {
        label: 'Time to Value',
        value: '< 30 sec',
        delta: 'Cold walk-in to verified 7/7 ABAC proof',
      },
      {
        label: 'Containment Floor',
        value: '0 Leaks',
        delta: 'Verified across 390px, 768px, 1280px & 0→1',
      },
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
      {
        label: 'CI Rebuilds / Env',
        value: '1 Build',
        delta: 'Down from 4–5 per-hospital rebuilds (–80% CI)',
      },
      {
        label: 'Cross-Tenant Blast',
        value: '0% Leak',
        delta: '7/7 live probes enforced at policy condition layer',
      },
      {
        label: 'RFC-001..007 Gate',
        value: '100 / 100',
        delta: 'Pinned engineering-rfcs@v2.29 (71 rules)',
      },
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
      {
        label: 'Staging Wait Reclaimed',
        value: '~55–65 hrs/mo',
        delta: 'Per 12-eng team via isolated PR previews',
      },
      {
        label: 'Canary Rollback MTTR',
        value: '< 2 min',
        delta: 'Instant pointer switch to immutable /releases/',
      },
      {
        label: 'Audit Prep Overhead',
        value: '–75% Time',
        delta: 'Auto-stamped SHA + 7-probe compliance log',
      },
    ],
  },
  ...CLINICAL_EXEC_PERSPECTIVES,
];
