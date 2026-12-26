import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';
import { validatePrTemplateContent } from './prContract.ts';
import type { ConditionalPrBodySectionConfig } from '../config/changesetPolicyTypes.ts';

/** Changed-files and labels used to resolve context-triggered PR body sections. */
export interface ConditionalBodySectionInput {
  readonly changedPaths: readonly string[];
  readonly labels?: readonly string[];
}

/** Finding emitted when a context-triggered PR body section is missing. */
export interface ConditionalBodySectionFinding {
  readonly code: 'CONDITIONAL_BODY_SECTION_WARN' | 'CONDITIONAL_BODY_SECTION_ERROR';
  readonly severity: 'warn' | 'error';
  readonly section: string;
  readonly message: string;
}

/** Validation outcome for context-triggered PR body section presence. */
export interface ConditionalBodySectionValidationResult {
  readonly ok: boolean;
  readonly triggeredSections: readonly string[];
  readonly missingSections: readonly string[];
  readonly findings: readonly ConditionalBodySectionFinding[];
}

function matchesRule(rule: ConditionalPrBodySectionConfig, input: ConditionalBodySectionInput): boolean {
  const pathGlobs = rule.changedFileGlobs ?? [];
  if (pathGlobs.length > 0 && input.changedPaths.some((filePath) => matchesGlobPatterns(filePath, pathGlobs))) {
    return true;
  }

  const labels = rule.labelsAny ?? [];
  if (labels.length === 0) return false;

  const inputLabels = (input.labels ?? []).map((label) => label.toLowerCase());
  return labels.some((label) => inputLabels.includes(label.toLowerCase()));
}

/** Resolves only the conditional PR body sections required by the current diff/labels context. */
export function resolveConditionalBodySections(
  input: ConditionalBodySectionInput,
  config: readonly ConditionalPrBodySectionConfig[] = [],
): readonly ConditionalPrBodySectionConfig[] {
  return config.filter((rule) => matchesRule(rule, input));
}

/** Validates that every context-triggered PR body section heading is present. */
export function validateConditionalBodySections(
  body: string,
  input: ConditionalBodySectionInput,
  config: readonly ConditionalPrBodySectionConfig[] = [],
): ConditionalBodySectionValidationResult {
  const triggered = resolveConditionalBodySections(input, config);
  const triggeredSections = triggered.map((rule) => rule.section);
  const missingSections = validatePrTemplateContent(body, triggeredSections).missingSections;
  const findings: ConditionalBodySectionFinding[] = [];

  for (const rule of triggered) {
    if (!missingSections.includes(rule.section)) continue;
    const mode = rule.mode ?? 'error';
    const code = mode === 'error' ? 'CONDITIONAL_BODY_SECTION_ERROR' : 'CONDITIONAL_BODY_SECTION_WARN';
    findings.push({
      code,
      severity: mode,
      section: rule.section,
      message: `PR body missing context-triggered section "${rule.section}". Run "build-once-gov render-checklist" to generate required sections.`,
    });
  }

  return {
    ok: !findings.some((finding) => finding.severity === 'error'),
    triggeredSections,
    missingSections,
    findings,
  };
}

/** Renders only context-triggered PR body sections as copy-paste-ready Markdown. */
export function renderConditionalBodySectionsMarkdown(
  input: ConditionalBodySectionInput,
  config: readonly ConditionalPrBodySectionConfig[] = [],
): string {
  return resolveConditionalBodySections(input, config)
    .map((rule) => {
      const guidance = rule.guidance?.trim();
      const comment = guidance ? `\n\n<!-- ${guidance} -->` : '';
      return `## ${rule.section}${comment}`;
    })
    .join('\n\n');
}
