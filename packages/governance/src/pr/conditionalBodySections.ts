import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';
import { GOVERNANCE_DEFAULTS } from '../tracker/governanceDefaults.ts';
import { validatePrTemplateContent } from './prContract.ts';
import type { ConditionalPrBodySectionConfig } from '../config/types/changesetPolicy.ts';

/** Changed-files and labels used to resolve context-triggered PR body sections. */
export interface ConditionalBodySectionInput { readonly changedPaths: readonly string[]; readonly labels?: readonly string[]; }

type SectionFinding = { readonly code: 'CONDITIONAL_BODY_SECTION_WARN' | 'CONDITIONAL_BODY_SECTION_ERROR'; readonly severity: 'warn' | 'error'; readonly section: string; readonly message: string };

const matchesRule = (rule: ConditionalPrBodySectionConfig, input: ConditionalBodySectionInput): boolean => {
  const pathGlobs = rule.changedFileGlobs ?? [];
  if (pathGlobs.length > 0 && input.changedPaths.some((filePath) => matchesGlobPatterns(filePath, pathGlobs))) return true;
  const wanted = (rule.labelsAny ?? []).map((label) => label.toLowerCase());
  const actual = (input.labels ?? []).map((label) => label.toLowerCase());
  return wanted.length > 0 && wanted.some((label) => actual.includes(label));
};

/** Resolves only the conditional PR body sections required by the current diff/labels context. */
export const resolveConditionalBodySections = (input: ConditionalBodySectionInput, config: readonly ConditionalPrBodySectionConfig[] = []): readonly ConditionalPrBodySectionConfig[] => {
  return config.filter((rule) => matchesRule(rule, input));
};

/** Validates that every context-triggered PR body section heading is present. */
export const validateConditionalBodySections = (body: string, input: ConditionalBodySectionInput, config: readonly ConditionalPrBodySectionConfig[] = []): { readonly ok: boolean; readonly triggeredSections: readonly string[]; readonly missingSections: readonly string[]; readonly findings: readonly SectionFinding[] } => {
  const triggered = resolveConditionalBodySections(input, config);
  const triggeredSections = triggered.map((rule) => rule.section);
  const missingSections = validatePrTemplateContent(body, triggeredSections).missingSections;
  const findings: SectionFinding[] = [];

  for (const rule of triggered) {
    if (!missingSections.includes(rule.section)) continue;
    const severity = rule.mode ?? GOVERNANCE_DEFAULTS.defaultMode;
    const code = severity === 'error' ? 'CONDITIONAL_BODY_SECTION_ERROR' : 'CONDITIONAL_BODY_SECTION_WARN';
    findings.push({
      code,
      severity,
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
};

/** Renders only context-triggered PR body sections as copy-paste-ready Markdown. */
export const renderConditionalBodySectionsMarkdown = (input: ConditionalBodySectionInput, config: readonly ConditionalPrBodySectionConfig[] = []): string => {
  return resolveConditionalBodySections(input, config)
    .map((rule) => `## ${rule.section}${rule.guidance?.trim() ? `\n\n<!-- ${rule.guidance.trim()} -->` : ''}`)
    .join('\n\n');
};
