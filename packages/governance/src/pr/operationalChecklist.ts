import { DEFAULT_PR_POLICY } from '../config/defaults.ts';
import type {
  OperationalChecklistDomain,
  OperationalChecklistPolicyConfig,
} from '../config/types.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';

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

/** Finding emitted by `validateOperationalChecklist`. */
export interface OperationalChecklistFinding {
  readonly code: 'OPERATIONAL_CHECKLIST_WARN' | 'OPERATIONAL_CHECKLIST_ERROR';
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

const CHECKLIST_HEADING_RE = /^##\s+Operational\s+Readiness\s+Checklist\b.*$/mi;

/** Universal 4-item Operational Readiness Floor checked on every PR. */
export const UNIVERSAL_FLOOR_ITEMS: readonly OperationalChecklistItem[] = [
  {
    id: 'rollback',
    label: 'Rollback / Revert Path',
    prompt: 'Rollback: revert PR or roll back deployment/version cleanly without data loss',
    pattern: /\b(rollback|revert)\b/i,
  },
  {
    id: 'compatibility',
    label: 'Compatibility & SemVer',
    prompt: 'Backward compatibility: additive evolution, SemVer/changeset, or planned sunset verified',
    pattern: /\b(backwards?\s+compatibility|additive|sunset|semver)\b/i,
  },
  {
    id: 'monitoring',
    label: 'Monitoring & Post-Merge Verification',
    prompt: 'Monitoring: post-merge CI, live verification, or smoke checks green after merge',
    pattern: /\b(monitoring|post-merge|live verification|smoke)\b/i,
  },
  {
    id: 'safety',
    label: 'Deterministic Gates & Safety',
    prompt: 'Safety: deterministic gates, publish safety, post-edit verification, release notes, and AI-assisted review completed',
    pattern: /\b(deterministic gates|publish safety|post-edit|release notes|ai-assisted)\b/i,
  },
];

interface DomainRuleSpec extends OperationalChecklistItem {
  readonly domain: OperationalChecklistDomain;
  readonly globs: readonly string[];
}

const DOMAIN_RULES: readonly DomainRuleSpec[] = [
  {
    domain: 'ui-surface',
    id: 'ui-surface',
    label: 'UI Surface',
    globs: ['**/*.css', '**/index.html', '**/*Styles.ts', '**/*Render*.ts', 'packages/ui-*/**', 'examples/*/src/**'],
    prompt: 'UI Surface: zero console errors, responsive 0px overflow, and RFC-005 visual evidence verified',
    pattern: /\b(console errors?|overflow|responsive|visual evidence|ui surface|layout|a11y|accessibility)\b/i,
  },
  {
    domain: 'edge-or-routing',
    id: 'edge-or-routing',
    label: 'Edge / Routing',
    globs: ['packages/runtime-base-path/**', 'packages/deploy-cli/**', '**/*preview*', '**/*hosting*'],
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

function extractChecklistSection(body: string): string {
  const match = CHECKLIST_HEADING_RE.exec(body);
  if (!match || match.index === undefined) return '';

  const rest = body.slice(match.index + match[0].length);
  const nextHeading = /\n##\s+/.exec(rest);
  return nextHeading ? rest.slice(0, nextHeading.index) : rest;
}

/** Resolves the Universal Floor and diff-scoped Context Domain checklist items for `changedPaths`. */
export function resolveOperationalChecklist(
  changedPaths: readonly string[],
  _config?: OperationalChecklistPolicyConfig,
): ResolvedOperationalChecklist {
  const matched = DOMAIN_RULES.filter((rule) =>
    changedPaths.some((filePath) => matchesGlobPatterns(filePath, rule.globs)),
  );

  return {
    domains: matched.map((m) => m.domain),
    floorItems: UNIVERSAL_FLOOR_ITEMS,
    domainItems: matched,
  };
}

/** Validates a PR body's `## Operational Readiness Checklist` against the Universal Floor and triggered domains. */
export function validateOperationalChecklist(
  body: string,
  changedPaths: readonly string[],
  config: OperationalChecklistPolicyConfig = DEFAULT_PR_POLICY.operationalChecklist,
): OperationalChecklistValidationResult {
  const enabled = config.enabled ?? DEFAULT_PR_POLICY.operationalChecklist.enabled;
  const mode = config.mode ?? DEFAULT_PR_POLICY.operationalChecklist.mode;
  const resolved = resolveOperationalChecklist(changedPaths, config);

  if (!enabled) {
    return { ok: true, triggeredDomains: resolved.domains, missingFloorIds: [], missingDomains: [], findings: [] };
  }

  const section = extractChecklistSection(body);
  const missingFloorIds = resolved.floorItems.filter((item) => !item.pattern.test(section)).map((i) => i.id);
  const missingDomains = resolved.domainItems
    .filter((item) => !item.pattern.test(section))
    .map((item) => item.domain);

  const findings: OperationalChecklistFinding[] = [];
  const code = mode === 'error' ? 'OPERATIONAL_CHECKLIST_ERROR' : 'OPERATIONAL_CHECKLIST_WARN';

  if (missingFloorIds.length > 0 || missingDomains.length > 0) {
    const parts: string[] = [];
    if (missingFloorIds.length > 0) parts.push(`missing floor items (${missingFloorIds.join(', ')})`);
    if (missingDomains.length > 0) parts.push(`missing context domain checks (${missingDomains.join(', ')})`);
    findings.push({
      code,
      severity: mode,
      message: `Operational Readiness Checklist incomplete: ${parts.join('; ')}. Run "build-once-gov render-checklist" to generate the required items.`,
    });
  }

  return {
    ok: !findings.some((f) => f.severity === 'error'),
    triggeredDomains: resolved.domains,
    missingFloorIds,
    missingDomains,
    findings,
  };
}

/** Renders a copy-paste-ready Markdown `## Operational Readiness Checklist` for the given changed files. */
export function renderOperationalChecklistMarkdown(
  changedPaths: readonly string[],
  config?: OperationalChecklistPolicyConfig,
): string {
  const resolved = resolveOperationalChecklist(changedPaths, config);
  const lines = [
    '## Operational Readiness Checklist',
    '',
    '### Universal Floor',
    ...resolved.floorItems.map((item) => `- [ ] **${item.label}:** ${item.prompt}`),
  ];

  if (resolved.domainItems.length > 0) {
    lines.push('', '### Context Extensions');
    for (const item of resolved.domainItems) {
      lines.push(`- [ ] **${item.label}:** ${item.prompt}`);
    }
  }

  return `${lines.join('\n')}\n`;
}
