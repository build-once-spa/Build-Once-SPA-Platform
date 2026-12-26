import type {
  ChangesetFileDiff,
  ChangesetFinding,
  ChangesetInput,
  ChangesetReport,
} from '../changeset/changesetTypes.ts';
import { DEFAULT_PR_POLICY } from '../config/defaults.ts';
import type { ResolvedGovernanceConfig } from '../config/types.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';
import { buildDiffSizeRemediation, formatDiffSizeGuidance } from './diffRemediation.ts';
import { validateOperationalChecklist } from './operationalChecklist.ts';
import { validatePrTemplateContent } from './prContract.ts';
import { evaluatePreviewTesting } from './previewTestingCheck.ts';
import { extractClosingTicketRefs, resolveTicketExemption } from './ticketPolicy.ts';
import { evaluateVisualEvidence } from './visualEvidenceCheck.ts';
export { extractClosingTicketRefs };

/** @deprecated Use `ChangesetFileDiff` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrChangedFileInput = ChangesetFileDiff;

/** @deprecated Use `ChangesetInput` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrGateInput = ChangesetInput;

/** @deprecated Use `ChangesetFinding` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrGateFinding = ChangesetFinding;

/** @deprecated Use `ChangesetReport` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrGateReport = ChangesetReport;

function checkConventionalTitle(
  title: string,
  cfg: ResolvedGovernanceConfig['prPolicy']['conventionalTitle'],
): PrGateFinding | null {
  if (!cfg.enabled) return null;

  const typesGroup = cfg.types.join('|');
  const scopePart = cfg.requireScope ? '\\([a-z0-9_.,/-]+\\)' : '(?:\\([a-z0-9_.,/-]+\\))?';
  const re = new RegExp(`^(?:${typesGroup})${scopePart}!?:\\s+.+`);

  if (re.test(title.trim())) return null;

  return {
    code: 'INVALID_CONVENTIONAL_TITLE',
    severity: 'error',
    message: `PR title "${title}" must follow Conventional Commits (${cfg.types.slice(0, 6).join('|')}${cfg.requireScope ? '(scope)' : '(scope?)'}: summary).`,
  };
}

function checkChangedFiles(
  changedFiles: readonly PrChangedFileInput[],
  labels: readonly string[],
  policy: ResolvedGovernanceConfig['prPolicy'],
  findings: PrGateFinding[],
): { readonly countedLines: number; readonly remediation?: ReturnType<typeof buildDiffSizeRemediation> } {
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
    const triggerCode = exemptLabel ? 'DIFF_SIZE_WARN' : 'DIFF_SIZE_MAX';
    remediation = buildDiffSizeRemediation(triggerCode, countedLines, policy.diffSizeBudget.maxLines);

    findings.push(
      exemptLabel
        ? {
            code: 'DIFF_SIZE_WARN',
            severity: 'warn',
            message: `PR diff size (${countedLines} lines) exceeds ceiling (${policy.diffSizeBudget.maxLines}), downgraded to warning via exempt label "${exemptLabel}". ${formatDiffSizeGuidance(remediation)}`,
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
}

/** Evaluates a provider-agnostic changeset (GitHub PR, GitLab MR, or local git diff) against governance policy. */
export function evaluateChangeset(
  input: ChangesetInput,
  policy: ResolvedGovernanceConfig['prPolicy'] = DEFAULT_PR_POLICY,
): ChangesetReport {
  const findings: ChangesetFinding[] = [];
  const sectionCheck = validatePrTemplateContent(input.body, policy.requiredPrBodySections);

  if (!sectionCheck.ok) {
    findings.push({
      code: 'MISSING_BODY_SECTIONS',
      severity: 'error',
      message: `PR body missing required sections: ${sectionCheck.missingSections.join(', ')}.`,
    });
  }

  const titleFinding = checkConventionalTitle(input.title, policy.conventionalTitle);
  if (titleFinding) findings.push(titleFinding);

  const parsedRefs = extractClosingTicketRefs(
    input.body,
    policy.ticketPolicy.closingKeywords,
    policy.ticketPolicy.allowCrossRepo,
  );
  const detectedTicketRefs = [
    ...new Set([
      ...(input.linkedTicketRefs ?? []),
      ...(input.linkedIssueRefs ?? []),
      ...parsedRefs,
    ]),
  ];

  const ticketExemption = resolveTicketExemption(input, policy.ticketPolicy);
  const ticketExemptReason = ticketExemption.reason;

  if (policy.ticketPolicy.required && ticketExemption.invalidLabel !== null) {
    findings.push({
      code: 'UNJUSTIFIED_TICKET_EXEMPTION',
      severity: 'error',
      message: `Exemption label "${ticketExemption.invalidLabel}" is a human-applied narrow exemption requiring a "Refs #<N>" reference or an explicit "Exemption justification: <reason>" / "Hotfix justification: <reason>" line.`,
    });
  } else if (policy.ticketPolicy.required && !ticketExemptReason && detectedTicketRefs.length === 0) {
    findings.push({
      code: 'MISSING_TICKET_LINK',
      severity: 'error',
      message: `Changeset must link a ticket using a closing keyword (e.g. "Closes #123", "Closes PROJ-123"); ${policy.ticketPolicy.exemptLabels.join(', ')} are human-applied exemptions requiring Refs #<N> or explicit justification.`,
    });
  }

  const changedFiles = input.changedFiles ?? [];
  const changedPaths = changedFiles.map((f) => f.path);
  const diffResult = checkChangedFiles(changedFiles, input.labels ?? [], policy, findings);
  const countedDiffLines = diffResult.countedLines;

  findings.push(...evaluateVisualEvidence({ body: input.body, labels: input.labels, changedPaths, changedFiles }, policy.visualEvidence));
  findings.push(...evaluatePreviewTesting({ body: input.body, author: input.author, labels: input.labels, changedPaths }, policy.previewTesting));
  findings.push(...validateOperationalChecklist(input.body, changedPaths, policy.operationalChecklist).findings);

  const ok = !findings.some((f) => f.severity === 'error');

  return {
    ok,
    ticketExemptReason,
    detectedTicketRefs,
    countedDiffLines,
    findings,
    ...(diffResult.remediation === undefined ? {} : { remediation: diffResult.remediation }),
  };
}

/**
 * Evaluates a pull request against governance policy rules.
 * @deprecated Use `evaluateChangeset` (scheduled for removal in `@build-once-spa/governance@0.2.0`).
 */
export function evaluatePullRequest(
  input: PrGateInput,
  policy: ResolvedGovernanceConfig['prPolicy'] = DEFAULT_PR_POLICY,
): PrGateReport {
  return evaluateChangeset(input, policy);
}
