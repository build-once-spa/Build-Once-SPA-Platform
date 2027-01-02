import type { OperationalChecklistDomain } from '../config/types/changesetPolicy.ts';

/** Single Universal Floor or Context Domain requirement in the Operational Readiness Checklist. */
export interface OperationalChecklistItem {
  readonly id: string;
  readonly label: string;
  readonly prompt: string;
  readonly pattern: RegExp;
}

/** Diff-scoped Context Domain item extending the Universal Floor. */
export interface OperationalChecklistDomainItem extends OperationalChecklistItem {
  readonly domain: OperationalChecklistDomain;
}

/** Resolved Universal Floor and diff-scoped Context Domain checklist items. */
export interface ResolvedOperationalChecklist {
  readonly domains: readonly OperationalChecklistDomain[];
  readonly floorItems: readonly OperationalChecklistItem[];
  readonly domainItems: readonly OperationalChecklistDomainItem[];
}

/** Closed-world Universal Floor item identifiers. */
export const OPERATIONAL_CHECKLIST_FLOOR_ID = /*#__PURE__*/ Object.freeze({
  ROLLBACK: 'rollback',
  COMPATIBILITY: 'compatibility',
  MONITORING: 'monitoring',
  SAFETY: 'safety',
} as const);

/** Union of closed-world Universal Floor item identifiers. */
export type OperationalChecklistFloorId =
  (typeof OPERATIONAL_CHECKLIST_FLOOR_ID)[keyof typeof OPERATIONAL_CHECKLIST_FLOOR_ID];

/** Closed-world finding codes emitted by `validateOperationalChecklist`. */
export const OPERATIONAL_CHECKLIST_CODE = /*#__PURE__*/ Object.freeze({
  WARN: 'OPERATIONAL_CHECKLIST_WARN',
  ERROR: 'OPERATIONAL_CHECKLIST_ERROR',
} as const);

/** Union of closed-world finding codes emitted by `validateOperationalChecklist`. */
export type OperationalChecklistCode =
  (typeof OPERATIONAL_CHECKLIST_CODE)[keyof typeof OPERATIONAL_CHECKLIST_CODE];

/** Finding emitted by `validateOperationalChecklist`. */
export interface OperationalChecklistFinding {
  readonly code: OperationalChecklistCode;
  readonly severity: 'warn' | 'error';
  readonly message: string;
}

/** Structured result returned by `validateOperationalChecklist`. */
export interface OperationalChecklistValidationResult {
  readonly ok: boolean;
  readonly triggeredDomains: readonly OperationalChecklistDomain[];
  readonly missingFloorIds: readonly string[];
  readonly missingDomains: readonly OperationalChecklistDomain[];
  readonly findings: readonly OperationalChecklistFinding[];
}

/** Universal 4-item Operational Readiness Floor checked on every PR. */
export const UNIVERSAL_FLOOR_ITEMS: readonly OperationalChecklistItem[] = [
  {
    id: OPERATIONAL_CHECKLIST_FLOOR_ID.ROLLBACK,
    label: 'Rollback / Revert Path',
    prompt: 'Rollback: revert PR or roll back deployment/version cleanly without data loss',
    pattern: /\b(rollback|revert)\b/i,
  },
  {
    id: OPERATIONAL_CHECKLIST_FLOOR_ID.COMPATIBILITY,
    label: 'Compatibility & SemVer',
    prompt: 'Backward compatibility: additive evolution, SemVer/changeset, or planned sunset verified',
    pattern: /\b(backwards?\s+compatibility|additive|sunset|semver)\b/i,
  },
  {
    id: OPERATIONAL_CHECKLIST_FLOOR_ID.MONITORING,
    label: 'Monitoring & Post-Merge Verification',
    prompt: 'Monitoring: post-merge CI, live verification, or smoke checks green after merge',
    pattern: /\b(monitoring|post-merge|live verification|smoke)\b/i,
  },
  {
    id: OPERATIONAL_CHECKLIST_FLOOR_ID.SAFETY,
    label: 'Deterministic Gates & Safety',
    prompt: 'Safety: deterministic gates, publish safety, post-edit verification, release notes, and AI-assisted review completed',
    pattern: /\b(deterministic gates|publish safety|post-edit|release notes|ai-assisted|safety\s*&\s*privacy|secrets|rfc-004)\b/i,
  },
];

/** Formats operational checklist items as Markdown task-list lines. */
export const formatOperationalChecklistLines = (
  items: readonly OperationalChecklistItem[],
): readonly string[] => items.map((item) => `- [ ] **${item.label}:** ${item.prompt}`);

/** Diff-scoped context domain rule entry. */
export interface DomainRuleSpec extends OperationalChecklistItem {
  readonly domain: OperationalChecklistDomain;
  readonly globs: readonly string[];
}

/** Built-in diff-scoped context domain rules extending the universal floor. */
export const DOMAIN_CHECKLIST_RULES: readonly DomainRuleSpec[] = [
  {
    domain: 'ui-surface',
    id: 'ui-surface',
    label: 'UI Surface',
    globs: [
      '**/*.css',
      '**/index.html',
      '**/*Styles.ts',
      '**/*Render*.ts',
      'packages/ui-*/**',
      'examples/*/src/**',
    ],
    prompt: 'UI Surface: zero console errors, responsive 0px overflow, and RFC-005 visual evidence verified',
    pattern: /\b(console errors?|overflow|responsive|visual evidence|ui surface|layout|a11y|accessibility)\b/i,
  },
  {
    domain: 'edge-or-routing',
    id: 'edge-or-routing',
    label: 'Edge / Routing',
    globs: [
      'packages/runtime-base-path/**',
      'packages/deploy-cli/**',
      '**/*preview*',
      '**/*hosting*',
    ],
    prompt: 'Edge / Routing: root & subpath deep-link parity, bare subpath 302, 404 static guardrail, and version.json provenance verified',
    pattern: /\b(deep-?link|subpath|version\.json|provenance|edge|routing|404|cache|preview)\b/i,
  },
  {
    domain: 'smart-tv-or-player',
    id: 'smart-tv-or-player',
    label: 'Smart TV / Player',
    globs: ['packages/ui-player/**', '**/platform/**', '**/*drm*', '**/*eme*', 'dist-legacy/**'],
    prompt: 'Smart TV / Player: ES2017 / file:// runtime safety, focus navigation, and DRM/EME or memory reclamation verified',
    pattern: /\b(smart tv|es2017|file:\/\/|webview|drm|eme|player|focus|memory|dist-legacy)\b/i,
  },
  {
    domain: 'cloud-iam-or-backend',
    id: 'cloud-iam-or-backend',
    label: 'Cloud IAM / Backend',
    globs: ['packages/cdk-*/**', '**/infra/**', '**/*iam*', '**/*kms*', '**/*security*'],
    prompt: 'Cloud IAM / Backend: least-privilege IAM/KMS policies, CDK synthesis/assertions (test:cdk), and security boundaries verified',
    pattern: /\b(iam|kms|cdk|least-privilege|security|backend|infra|policy|synth)\b/i,
  },
  {
    domain: 'published-package-or-config',
    id: 'published-package-or-config',
    label: 'Published Package / Config',
    globs: ['packages/*/package.json', 'packages/*/src/index.ts', '**/config/**'],
    prompt: 'Published Package / Config: SemVer changeset, exported API / config data contract, and release:check / publish safety verified',
    pattern: /\b(semver|changeset|package\.json|exports?|contract|changelog|publish|release:check|npm pack|config)\b/i,
  },
];
