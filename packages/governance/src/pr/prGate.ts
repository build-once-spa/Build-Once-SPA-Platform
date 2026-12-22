import type {
  ChangesetFileDiff,
  ChangesetFinding,
  ChangesetInput,
  ChangesetReport,
} from '../changeset/changesetTypes.ts';
import { DEFAULT_PR_POLICY } from '../config/defaults.ts';
import type { ResolvedGovernanceConfig } from '../config/types.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';
import { validateOperationalChecklist } from './operationalChecklist.ts';
import { validatePrTemplateContent } from './prContract.ts';
import { evaluatePreviewTesting } from './previewTestingCheck.ts';
import { evaluateVisualEvidence } from './visualEvidenceCheck.ts';

/** @deprecated Use `ChangesetFileDiff` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrChangedFileInput = ChangesetFileDiff;

/** @deprecated Use `ChangesetInput` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrGateInput = ChangesetInput;

/** @deprecated Use `ChangesetFinding` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrGateFinding = ChangesetFinding;

/** @deprecated Use `ChangesetReport` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrGateReport = ChangesetReport;

const CROSS_REPO_REF_PATTERN = /^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)+[#!]\d+$/;

/** Extracts GitHub (`#123`, `owner/repo#123`), GitLab (`group/sub/repo#123`, `!123`), and Jira/Linear (`PROJ-123`) closing refs. */
export function extractClosingTicketRefs(
  body: string,
  closingKeywords: readonly string[] = DEFAULT_PR_POLICY.ticketPolicy.closingKeywords,
  allowCrossRepo = true,
): string[] {
  if (!body || closingKeywords.length === 0) return [];

  const kwPattern = closingKeywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const refTokenPattern = '(?:[a-zA-Z0-9_.-]+(?:\\/[a-zA-Z0-9_.-]+)+[#!][0-9]+|[#!][0-9]+|[A-Z][A-Z0-9_]{1,15}-[0-9]+)';
  const regex = new RegExp(`\\b(?:${kwPattern})\\s*:?\\s*(${refTokenPattern})`, 'gi');
  const refs = new Set<string>();

  let match = regex.exec(body);
  while (match) {
    const token = match[1];
    if (token && (allowCrossRepo || !CROSS_REPO_REF_PATTERN.test(token))) {
      refs.add(token);
    }
    match = regex.exec(body);
  }

  return [...refs];
}

function findTicketExemption(
  input: PrGateInput,
  ticketPolicy: ResolvedGovernanceConfig['prPolicy']['ticketPolicy'],
): string | null {
  const labels = (input.labels ?? []).map((l) => l.toLowerCase());
  const matchedLabel = ticketPolicy.exemptLabels.find((ex) => labels.includes(ex.toLowerCase()));
  if (matchedLabel) return `exempt label "${matchedLabel}"`;

  const author = (input.author ?? '').toLowerCase();
  const matchedActor = ticketPolicy.exemptActors.find((a) => a.toLowerCase() === author);
  if (matchedActor) return `exempt actor "${matchedActor}"`;

  if (input.headBranch && matchesGlobPatterns(input.headBranch, ticketPolicy.exemptBranches)) {
    return `exempt branch "${input.headBranch}"`;
  }

  return null;
}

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
): number {
  let countedLines = 0;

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

    findings.push(
      exemptLabel
        ? {
            code: 'DIFF_SIZE_WARN',
            severity: 'warn',
            message: `PR diff size (${countedLines} lines) exceeds ceiling (${policy.diffSizeBudget.maxLines}), downgraded to warning via exempt label "${exemptLabel}".`,
          }
        : {
            code: 'DIFF_SIZE_MAX',
            severity: 'error',
            message: `PR diff size (${countedLines} lines) exceeds hard ceiling (${policy.diffSizeBudget.maxLines}).`,
          },
    );
  } else if (countedLines > policy.diffSizeBudget.warnLines) {
    findings.push({
      code: 'DIFF_SIZE_WARN',
      severity: 'warn',
      message: `PR diff size (${countedLines} lines) exceeds recommended budget (${policy.diffSizeBudget.warnLines}). Consider splitting.`,
    });
  }

  return countedLines;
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
  const ticketExemptReason = findTicketExemption(input, policy.ticketPolicy);

  if (policy.ticketPolicy.required && !ticketExemptReason && detectedTicketRefs.length === 0) {
    findings.push({
      code: 'MISSING_TICKET_LINK',
      severity: 'error',
      message: `Changeset must link a ticket using a closing keyword (e.g. "Closes #123", "Closes PROJ-123") or carry an exempt label (${policy.ticketPolicy.exemptLabels.join(', ')}).`,
    });
  }

  const changedFiles = input.changedFiles ?? [];
  const changedPaths = changedFiles.map((f) => f.path);
  const countedDiffLines = checkChangedFiles(changedFiles, input.labels ?? [], policy, findings);

  findings.push(
    ...evaluateVisualEvidence(
      { body: input.body, labels: input.labels, changedPaths },
      policy.visualEvidence,
    ),
  );

  findings.push(
    ...evaluatePreviewTesting(
      { body: input.body, author: input.author, labels: input.labels, changedPaths },
      policy.previewTesting,
    ),
  );

  const checklistResult = validateOperationalChecklist(
    input.body,
    changedPaths,
    policy.operationalChecklist,
  );
  findings.push(...checklistResult.findings);

  const ok = !findings.some((f) => f.severity === 'error');

  return {
    ok,
    ticketExemptReason,
    detectedTicketRefs,
    countedDiffLines,
    findings,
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
