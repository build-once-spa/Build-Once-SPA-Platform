import type {
  ChangesetFileDiff,
  ChangesetFinding,
  ChangesetInput,
  ChangesetReport,
} from '../changeset/types.ts';
import { DEFAULT_PR_POLICY } from '../config/defaults/changesetDefaults.ts';
import type { ResolvedGovernanceConfig } from '../config/types/resolved.ts';
import { GOVERNANCE_DEFAULTS } from '../tracker/governanceDefaults.ts';
import { resolveTransitiveSurfaceImpact } from './impact/transitiveSurfaceImpact.ts';
import { validateOperationalChecklist } from './operationalChecklist.ts';
import { checkChangesetPresence } from './changesetPresenceCheck.ts';
import { checkEscapeHatchAdditions } from './escapeHatch/escapeHatchCheck.ts';
import { detectEscapedNewlinesInPrBody } from './escapedNewline/escapedNewlineCheck.ts';
import { validatePrTemplateContent } from './prContract.ts';
import { checkChangedFiles, checkConventionalTitle } from './prDiffChecks.ts';
import { evaluatePreviewTesting } from './previewTestingCheck.ts';
import { evaluateStaleBaseBranch } from './staleBase/staleBaseBranchCheck.ts';
import { extractClosingTicketRefs, resolveTicketExemption } from './ticketPolicy.ts';
import { evaluateVisualEvidence } from './visualEvidenceCheck.ts';
import { hasCheckedUiSurfaceChecklistItem } from './visualEvidenceHelpers.ts';
import { detectWorkflowRulesetParityWarnings } from './workflowParityCheck.ts';

export { extractClosingTicketRefs };

/** @deprecated Use `ChangesetFileDiff` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrChangedFileInput = ChangesetFileDiff;

/** @deprecated Use `ChangesetInput` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrGateInput = ChangesetInput;

/** @deprecated Use `ChangesetFinding` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrGateFinding = ChangesetFinding;

/** @deprecated Use `ChangesetReport` (scheduled for removal in `@build-once-spa/governance@0.2.0`). */
export type PrGateReport = ChangesetReport;

/** Evaluates a provider-agnostic changeset (GitHub PR, GitLab MR, or local git diff) against governance policy. */
export const evaluateChangeset = (
  input: ChangesetInput,
  policy: ResolvedGovernanceConfig['prPolicy'] = DEFAULT_PR_POLICY,
): ChangesetReport => {
  const findings: ChangesetFinding[] = [];
  findings.push(...detectEscapedNewlinesInPrBody(input.body));
  const sectionCheck = validatePrTemplateContent(input.body, policy.requiredPrBodySections);

  if (!sectionCheck.ok) {
    findings.push({
      code: 'MISSING_BODY_SECTIONS',
      severity: policy.requiredBodySectionsMode ?? GOVERNANCE_DEFAULTS.defaultMode,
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

  const ticketSeverity = policy.ticketPolicy.mode ?? GOVERNANCE_DEFAULTS.defaultMode;

  if (policy.ticketPolicy.required && ticketExemption.invalidLabel !== null) {
    findings.push({
      code: 'UNJUSTIFIED_TICKET_EXEMPTION',
      severity: ticketSeverity,
      message: `Exemption label "${ticketExemption.invalidLabel}" is a human-applied narrow exemption requiring a "Refs #<N>" reference or an explicit "Exemption justification: <reason>" / "Hotfix justification: <reason>" line.`,
    });
  } else if (policy.ticketPolicy.required && !ticketExemptReason && detectedTicketRefs.length === 0) {
    findings.push({
      code: 'MISSING_TICKET_LINK',
      severity: ticketSeverity,
      message: `Changeset must link a ticket using a closing keyword (e.g. "Closes #123", "Closes PROJ-123"); ${policy.ticketPolicy.exemptLabels.join(', ')} are human-applied exemptions requiring Refs #<N> or explicit justification.`,
    });
  }

  const changedFiles = input.changedFiles ?? [];
  const changedPaths = changedFiles.map((f) => f.path);
  const diffResult = checkChangedFiles(changedFiles, input.labels ?? [], policy, findings);
  const countedDiffLines = diffResult.countedLines;

  const rootDir = input.rootDir ?? process.cwd();
  const transitivelyImpactedSurfaces =
    policy.visualEvidence.enabled && policy.visualEvidence.surfaces.length > 0 && changedPaths.length > 0
      ? resolveTransitiveSurfaceImpact({
        rootDir,
        changedPaths,
        policy: policy.visualEvidence,
      }).affectedSurfaces
      : [];

  const visualFindings = evaluateVisualEvidence(
    {
      body: input.body,
      ...(input.labels === undefined ? {} : { labels: input.labels }),
      changedPaths,
      changedFiles,
      transitivelyImpactedSurfaces,
    },
    policy.visualEvidence,
  );
  findings.push(...visualFindings);

  findings.push(...evaluatePreviewTesting({
    body: input.body,
    ...(input.author === undefined ? {} : { author: input.author }),
    ...(input.labels === undefined ? {} : { labels: input.labels }),
    changedPaths,
  }, policy.previewTesting));
  findings.push(...validateOperationalChecklist(input.body, changedPaths, policy.operationalChecklist).findings);

  if (visualFindings.some((f) => f.code === 'MISSING_VISUAL_EVIDENCE') && hasCheckedUiSurfaceChecklistItem(input.body)) {
    findings.push({
      code: 'OPERATIONAL_CHECKLIST_ERROR',
      severity: 'error',
      message: 'Operational Readiness Checklist marks "[x] UI Surface" as verified while MISSING_VISUAL_EVIDENCE is present; add Before & After visual evidence or uncheck UI Surface.',
    });
  }

  findings.push(...detectWorkflowRulesetParityWarnings(changedFiles));
  findings.push(...checkEscapeHatchAdditions(input));
  findings.push(...checkChangesetPresence({
    rootDir,
    changedFiles,
    body: input.body,
    ...(input.labels === undefined ? {} : { labels: input.labels }),
    ...(input.headBranch === undefined ? {} : { headBranch: input.headBranch }),
  }));

  const staleBaseFinding = evaluateStaleBaseBranch(input.baseFreshness, policy.staleBaseBranch);
  if (staleBaseFinding) findings.push(staleBaseFinding);

  const ok = !findings.some((f) => f.severity === 'error');

  return {
    ok,
    ticketExemptReason,
    detectedTicketRefs,
    countedDiffLines,
    findings,
    ...(diffResult.remediation === undefined ? {} : { remediation: diffResult.remediation }),
  };
};

/**
 * Evaluates a pull request against governance policy rules.
 * @deprecated Use `evaluateChangeset` (scheduled for removal in `@build-once-spa/governance@0.2.0`).
 */
export const evaluatePullRequest = (
  input: PrGateInput,
  policy: ResolvedGovernanceConfig['prPolicy'] = DEFAULT_PR_POLICY,
): PrGateReport => {
  return evaluateChangeset(input, policy);
};
