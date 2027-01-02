import { DEFAULT_PR_POLICY } from '../config/defaults/changesetDefaults.ts';
import type { OperationalChecklistDomain, OperationalChecklistPolicyConfig } from '../config/types/changesetPolicy.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';
import {
  DOMAIN_CHECKLIST_RULES,
  OPERATIONAL_CHECKLIST_CODE,
  UNIVERSAL_FLOOR_ITEMS,
  formatOperationalChecklistLines,
  type OperationalChecklistDomainItem,
  type OperationalChecklistFinding,
  type OperationalChecklistItem,
  type OperationalChecklistValidationResult,
  type ResolvedOperationalChecklist,
} from './operationalChecklistRules.ts';

export { UNIVERSAL_FLOOR_ITEMS };
export type {
  OperationalChecklistDomainItem,
  OperationalChecklistFinding,
  OperationalChecklistItem,
  OperationalChecklistValidationResult,
  ResolvedOperationalChecklist,
};

const CHECKLIST_HEADING_RE = /^##\s+Operational\s+Readiness\s+Checklist\b.*$/mi;

const extractChecklistSection = (body: string): string => {
  const match = CHECKLIST_HEADING_RE.exec(body);
  if (!match || match.index === undefined) return '';

  const rest = body.slice(match.index + match[0].length);
  const nextHeading = /\n##\s+/.exec(rest);
  return nextHeading ? rest.slice(0, nextHeading.index) : rest;
};

/** Resolves the Universal Floor and diff-scoped Context Domain checklist items for `changedPaths`. */
export const resolveOperationalChecklist = (
  changedPaths: readonly string[],
  _config?: OperationalChecklistPolicyConfig,
): ResolvedOperationalChecklist => {
  const matched = DOMAIN_CHECKLIST_RULES.filter((rule) =>
    changedPaths.some((filePath) => matchesGlobPatterns(filePath, rule.globs)),
  );

  return {
    domains: matched.map((m) => m.domain),
    floorItems: UNIVERSAL_FLOOR_ITEMS,
    domainItems: matched,
  };
};

/** Validates a PR body's `## Operational Readiness Checklist` against the Universal Floor and triggered domains. */
export const validateOperationalChecklist = (
  body: string,
  changedPaths: readonly string[],
  config: OperationalChecklistPolicyConfig = DEFAULT_PR_POLICY.operationalChecklist,
): OperationalChecklistValidationResult => {
  const enabled = config.enabled ?? DEFAULT_PR_POLICY.operationalChecklist.enabled;
  const mode = config.mode ?? DEFAULT_PR_POLICY.operationalChecklist.mode;
  const resolved = resolveOperationalChecklist(changedPaths, config);

  if (!enabled) {
    return {
      ok: true,
      triggeredDomains: resolved.domains,
      missingFloorIds: [],
      missingDomains: [],
      findings: [],
    };
  }

  const section = extractChecklistSection(body);
  const missingFloorIds = resolved.floorItems.filter((item) => !item.pattern.test(section)).map((i) => i.id);
  const missingDomains: OperationalChecklistDomain[] = resolved.domainItems
    .filter((item) => !item.pattern.test(section))
    .map((item) => item.domain);

  const findings: OperationalChecklistFinding[] = [];
  const code = mode === 'error' ? OPERATIONAL_CHECKLIST_CODE.ERROR : OPERATIONAL_CHECKLIST_CODE.WARN;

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
};

/** Renders a copy-paste-ready Markdown `## Operational Readiness Checklist` for the given changed files. */
export const renderOperationalChecklistMarkdown = (
  changedPaths: readonly string[],
  config?: OperationalChecklistPolicyConfig,
): string => {
  const resolved = resolveOperationalChecklist(changedPaths, config);
  const lines = [
    '## Operational Readiness Checklist',
    '',
    '### Universal Floor',
    ...formatOperationalChecklistLines(resolved.floorItems),
  ];

  if (resolved.domainItems.length > 0) {
    lines.push('', '### Context Extensions');
    lines.push(...formatOperationalChecklistLines(resolved.domainItems));
  }

  return `${lines.join('\n')}\n`;
};
