import type { ChangesetFileDiff, ChangesetFinding } from '../changeset/types.ts';
import type { ResolvedGovernanceConfig } from '../config/types/resolved.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';
import { buildDiffSizeRemediation, formatDiffSizeGuidance } from './diffRemediation.ts';

/** Validates a changeset title against the configured Conventional Commits policy. */
export const checkConventionalTitle = (
  title: string,
  cfg: ResolvedGovernanceConfig['prPolicy']['conventionalTitle'],
): ChangesetFinding | null => {
  if (!cfg.enabled) return null;

  const typesGroup = cfg.types.join('|');
  const scopePart = cfg.requireScope ? '\\([a-z0-9_.,/-]+\\)' : '(?:\\([a-z0-9_.,/-]+\\))?';
  const re = new RegExp(`^(?:${typesGroup})${scopePart}!?:\\s+.+`);

  if (re.test(title.trim())) return null;

  return {
    code: 'INVALID_CONVENTIONAL_TITLE',
    severity: cfg.mode ?? 'warn',
    message: `PR title "${title}" must follow Conventional Commits (${cfg.types.slice(0, 6).join('|')}${cfg.requireScope ? '(scope)' : '(scope?)'}: summary).`,
  };
};

/** Evaluates publish safety rules and diff-size budgets across changed files. */
export const checkChangedFiles = (
  changedFiles: readonly ChangesetFileDiff[],
  labels: readonly string[],
  policy: ResolvedGovernanceConfig['prPolicy'],
  findings: ChangesetFinding[],
): { readonly countedLines: number; readonly remediation?: ReturnType<typeof buildDiffSizeRemediation> } => {
  let countedLines = 0;
  let remediation: ReturnType<typeof buildDiffSizeRemediation> | undefined;

  for (const file of changedFiles) {
    const excludedFromBudget = matchesGlobPatterns(file.path, policy.diffSizeBudget.excludeGlobs);
    if (!excludedFromBudget) {
      countedLines += (file.additions ?? 0) + (file.deletions ?? 0);
    }

    if (!policy.publishSafety.enabled) continue;

    if (matchesGlobPatterns(file.path, policy.publishSafety.forbiddenFiles)) {
      findings.push({
        code: 'FORBIDDEN_FILE',
        severity: 'error',
        message: `Publish safety violation: forbidden file "${file.path}" in PR diff.`,
      });
    }

    if (!file.patch) continue;

    const addedLines = file.patch
      .split('\n')
      .filter((line) => line.startsWith('+') && !line.startsWith('+++'))
      .join('\n');

    for (const pattern of policy.publishSafety.forbiddenContentPatterns) {
      if (new RegExp(pattern).test(addedLines)) {
        findings.push({
          code: 'FORBIDDEN_CONTENT',
          severity: 'error',
          message: `Publish safety violation: forbidden pattern (${pattern}) matched in "${file.path}".`,
        });
      }
    }
  }

  if (policy.diffSizeBudget.maxLines && countedLines > policy.diffSizeBudget.maxLines) {
    const lowerLabels = labels.map((l) => l.toLowerCase());
    const exemptLabel = policy.diffSizeBudget.exemptLabels.find((ex) =>
      lowerLabels.includes(ex.toLowerCase()),
    );
    const diffMode = policy.diffSizeBudget.mode ?? 'warn';
    const triggerCode = exemptLabel || diffMode === 'warn' ? 'DIFF_SIZE_WARN' : 'DIFF_SIZE_MAX';
    remediation = buildDiffSizeRemediation(triggerCode, countedLines, policy.diffSizeBudget.maxLines);

    findings.push(
      exemptLabel
        ? {
            code: 'DIFF_SIZE_WARN',
            severity: 'warn',
            message: `PR diff size (${countedLines} lines) exceeds ceiling (${policy.diffSizeBudget.maxLines}), downgraded to warning via exempt label "${exemptLabel}". ${formatDiffSizeGuidance(remediation)}`,
          }
        : diffMode === 'warn'
          ? {
              code: 'DIFF_SIZE_WARN',
              severity: 'warn',
              message: `PR diff size (${countedLines} lines) exceeds ceiling (${policy.diffSizeBudget.maxLines}). ${formatDiffSizeGuidance(remediation)}`,
            }
          : {
              code: 'DIFF_SIZE_MAX',
              severity: 'error',
              message: `PR diff size (${countedLines} lines) exceeds hard ceiling (${policy.diffSizeBudget.maxLines}). ${formatDiffSizeGuidance(remediation)}`,
            },
    );
  } else if (countedLines > policy.diffSizeBudget.warnLines) {
    remediation = buildDiffSizeRemediation('DIFF_SIZE_WARN', countedLines, policy.diffSizeBudget.warnLines);
    findings.push({
      code: 'DIFF_SIZE_WARN',
      severity: 'warn',
      message: `PR diff size (${countedLines} lines) exceeds recommended budget (${policy.diffSizeBudget.warnLines}). ${formatDiffSizeGuidance(remediation)}`,
    });
  }

  return { countedLines, ...(remediation === undefined ? {} : { remediation }) };
};
