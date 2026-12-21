import { DEFAULT_PR_POLICY } from '../config/defaults.ts';
import type { ResolvedGovernanceConfig } from '../config/types.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';
import { validateOperationalChecklist } from './operationalChecklist.ts';
import { validatePrTemplateContent } from './prContract.ts';
import { evaluateVisualEvidence } from './visualEvidenceCheck.ts';

/** Changed file metadata evaluated for diff-size budgets and publish-safety hygiene. */
export interface PrChangedFileInput {
  readonly path: string;
  readonly additions?: number;
  readonly deletions?: number;
  readonly patch?: string;
}

/** Pull-request payload evaluated by `evaluatePullRequest`. */
export interface PrGateInput {
  readonly title: string;
  readonly body: string;
  readonly author?: string;
  readonly headBranch?: string;
  readonly labels?: readonly string[];
  readonly linkedIssueRefs?: readonly string[];
  readonly changedFiles?: readonly PrChangedFileInput[];
}

/** Individual check violation or warning emitted by `evaluatePullRequest`. */
export interface PrGateFinding {
  readonly code:
    | 'MISSING_BODY_SECTIONS'
    | 'INVALID_CONVENTIONAL_TITLE'
    | 'MISSING_TICKET_LINK'
    | 'DIFF_SIZE_WARN'
    | 'DIFF_SIZE_MAX'
    | 'FORBIDDEN_FILE'
    | 'FORBIDDEN_CONTENT'
    | 'MISSING_VISUAL_EVIDENCE'
    | 'RELATIVE_VISUAL_EVIDENCE_PATH'
    | 'OPERATIONAL_CHECKLIST_WARN'
    | 'OPERATIONAL_CHECKLIST_ERROR';
  readonly severity: 'error' | 'warn';
  readonly message: string;
}

/** Structured evaluation summary returned by `evaluatePullRequest`. */
export interface PrGateReport {
  readonly ok: boolean;
  readonly ticketExemptReason: string | null;
  readonly detectedTicketRefs: readonly string[];
  readonly countedDiffLines: number;
  readonly findings: readonly PrGateFinding[];
}

export function extractClosingTicketRefs(
  body: string,
  closingKeywords: readonly string[] = DEFAULT_PR_POLICY.ticketPolicy.closingKeywords,
  allowCrossRepo = true,
): string[] {
  if (!body || closingKeywords.length === 0) return [];

  const kwPattern = closingKeywords.map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const targetPattern = allowCrossRepo
    ? '(?:[a-zA-Z0-9_.-]+\\/[a-zA-Z0-9_.-]+)?#\\d+'
    : '#\\d+';
  const regex = new RegExp(`\\b(?:${kwPattern})\\s*:?\\s*(${targetPattern})`, 'gi');
  const refs = new Set<string>();

  let match = regex.exec(body);
  while (match) {
    if (match[1]) refs.add(match[1]);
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

/** Evaluates a PR against template sections, conventional title, ticket linkage, diff budget, and safety rules. */
export function evaluatePullRequest(
  input: PrGateInput,
  policy: ResolvedGovernanceConfig['prPolicy'] = DEFAULT_PR_POLICY,
): PrGateReport {
  const findings: PrGateFinding[] = [];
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
  const detectedTicketRefs = [...new Set([...(input.linkedIssueRefs ?? []), ...parsedRefs])];
  const ticketExemptReason = findTicketExemption(input, policy.ticketPolicy);

  if (policy.ticketPolicy.required && !ticketExemptReason && detectedTicketRefs.length === 0) {
    findings.push({
      code: 'MISSING_TICKET_LINK',
      severity: 'error',
      message: `PR must link a ticket using a closing keyword (e.g. "Closes #123") or carry an exempt label (${policy.ticketPolicy.exemptLabels.join(', ')}).`,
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
