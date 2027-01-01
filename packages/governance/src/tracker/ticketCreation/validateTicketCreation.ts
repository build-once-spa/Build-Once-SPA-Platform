import { RULE_MODE, RULE_SEVERITY } from '#config/ruleModeEnums.ts';
import { computePriorityScore } from '../priority/priorityScorePolicy.ts';
import { resolveRequiredProjectMemberships } from './projectMapping.ts';
import { evaluateTaskSoftCap } from './taskSoftCap.ts';
import type {
  TicketBoardFieldsInput,
  TicketCreationFinding,
  TicketCreationFloor,
  TicketCreationInput,
  TicketCreationPolicy,
  TicketCreationValidationReport,
} from './types.ts';

/** Default required label category prefixes enforced on ticket creation. */
export const DEFAULT_TICKET_LABEL_PREFIXES: Readonly<Record<'type' | 'priority' | 'effort' | 'track', string>> = {
  type: 'type:', priority: 'priority:', effort: 'effort:', track: 'track:',
};

/** Default Markdown headings required in ticket bodies under `standard`/`all` floors. */
export const DEFAULT_TICKET_BODY_SECTIONS: readonly string[] = ['## Summary', '## Acceptance Criteria', '## Verification'];

const checkLabels = (
  labels: readonly string[],
  prefixes: Readonly<Record<'type' | 'priority' | 'effort' | 'track', string>>,
  categories: ReadonlyArray<'type' | 'priority' | 'effort' | 'track'>,
  findings: TicketCreationFinding[],
): void => {
  const lowered = labels.map((l) => l.trim().toLowerCase()).filter(Boolean);
  for (const cat of categories) {
    const prefix = prefixes[cat].toLowerCase();
    if (!lowered.some((label) => label.startsWith(prefix) && label.length > prefix.length)) {
      findings.push({ code: `MISSING_LABEL_${cat.toUpperCase()}`, severity: RULE_SEVERITY.ERROR, message: `Missing required "${prefix}<value>" label for category "${cat}".` });
    }
  }
};

const checkBodySections = (body: string, sections: readonly string[], findings: TicketCreationFinding[]): void => {
  const trimmed = body.trim();
  if (!trimmed) {
    findings.push({ code: 'EMPTY_TICKET_BODY', severity: RULE_SEVERITY.ERROR, message: 'Ticket body must not be empty.' });
    return;
  }

  for (const section of sections) {
    const escaped = section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp(`^${escaped}\\s*$`, 'im').test(trimmed)) {
      findings.push({ code: 'MISSING_BODY_SECTION', severity: RULE_SEVERITY.ERROR, message: `Ticket body missing required section "${section}".` });
    }
  }
};

const checkBoardFields = (
  fields: TicketBoardFieldsInput | undefined,
  expectedStatus: string,
  decimals: number,
  findings: TicketCreationFinding[],
): number | undefined => {
  if (!fields) {
    findings.push({ code: 'MISSING_BOARD_FIELDS', severity: RULE_SEVERITY.ERROR, message: 'Board metadata fields (Status, Priority, Roadmap Track, Effort, ROI, Effort Points) are required.' });
    return undefined;
  }

  if ((fields.status ?? '').trim() !== expectedStatus) {
    findings.push({ code: 'INVALID_BOARD_STATUS', severity: RULE_SEVERITY.ERROR, message: `Board Status must be "${expectedStatus}", got "${fields.status ?? ''}".` });
  }

  for (const [key, val] of [['Priority', fields.priority], ['Roadmap Track', fields.roadmapTrack], ['Effort', fields.effort]] as const) {
    if (!val || val.trim().length === 0) {
      findings.push({ code: 'MISSING_BOARD_FIELD', severity: RULE_SEVERITY.ERROR, message: `Board field "${key}" is required.` });
    }
  }

  const computed = computePriorityScore(fields.roi, fields.effortPoints, decimals);
  if (!computed.ok || computed.score === undefined) {
    const reason = computed.ok ? 'invalid inputs' : computed.reason;
    findings.push({ code: 'INVALID_PRIORITY_SCORE_INPUTS', severity: RULE_SEVERITY.ERROR, message: `Cannot compute Priority Score (${reason}): ROI and positive Effort Points are required.` });
    return undefined;
  }
  if (fields.priorityScore !== undefined && Math.abs(fields.priorityScore - computed.score) > 10 ** -(decimals + 1)) {
    findings.push({ code: 'PRIORITY_SCORE_MISMATCH', severity: RULE_SEVERITY.ERROR, message: `Provided Priority Score (${fields.priorityScore}) does not match computed ROI / Effort Points (${computed.score}).` });
  }
  return computed.score;
};

/** Validates ticket creation labels, body sections, board fields, computed Priority Score, assignee policy, and ProjectV2 memberships. */
export const validateTicketCreation = (
  input: TicketCreationInput,
  policy: TicketCreationPolicy = {},
): TicketCreationValidationReport => {
  const floor: TicketCreationFloor = policy.floor ?? 'all';
  const findings: TicketCreationFinding[] = [];

  if (floor === RULE_MODE.OFF) {
    return { ok: true, floor, repo: input.repo, requiredProjectIds: [], missingProjectIds: [], findings };
  }

  if (!input.title.trim()) {
    findings.push({ code: 'EMPTY_TICKET_TITLE', severity: RULE_SEVERITY.ERROR, message: 'Ticket title must not be empty.' });
  }

  if (!policy.allowAssignees && (input.assignees?.length ?? 0) > 0) {
    findings.push({ code: 'UNASSIGNED_BY_DEFAULT_VIOLATION', severity: RULE_SEVERITY.ERROR, message: 'Newly created tickets must remain unassigned until implementation begins (RFC-001 §10.4).' });
  }

  const prefixes = policy.requiredLabelPrefixes ?? DEFAULT_TICKET_LABEL_PREFIXES;
  const labelCats: ReadonlyArray<'type' | 'priority' | 'effort' | 'track'> =
    floor === 'minimal' ? ['type', 'priority'] : ['type', 'priority', 'effort', 'track'];
  checkLabels(input.labels, prefixes, labelCats, findings);

  if (floor === 'minimal') {
    if (!input.body.trim()) findings.push({ code: 'EMPTY_TICKET_BODY', severity: RULE_SEVERITY.ERROR, message: 'Ticket body must not be empty.' });
    findings.push(...evaluateTaskSoftCap(input, policy.softCap));
    return { ok: !findings.some((f) => f.severity === RULE_SEVERITY.ERROR), floor, repo: input.repo, requiredProjectIds: [], missingProjectIds: [], findings };
  }

  checkBodySections(input.body, policy.requiredBodySections ?? DEFAULT_TICKET_BODY_SECTIONS, findings);

  const membership = resolveRequiredProjectMemberships({
    repo: input.repo,
    ...(input.touchedRepos === undefined ? {} : { touchedRepos: input.touchedRepos }),
    ...(input.projectIds === undefined ? {} : { actualProjectIds: input.projectIds }),
    ...(input.projectMembershipOverride === undefined ? {} : { projectMembershipOverride: input.projectMembershipOverride }),
    ...(policy.repoProjectRules === undefined ? {} : { repoProjectRules: policy.repoProjectRules }),
    ...(policy.allowUnmappedRepo === undefined ? {} : { allowUnmappedRepo: policy.allowUnmappedRepo }),
  });

  if (!policy.allowUnmappedRepo && membership.unmappedRepos.length > 0) {
    findings.push({ code: 'UNMAPPED_PROJECT_REPO', severity: RULE_SEVERITY.ERROR, message: `Repository "${membership.unmappedRepos.join(', ')}" has no ProjectV2 mapping rule; add mapping or set allowUnmappedRepo.` });
  }
  if (membership.missingProjectIds.length > 0) {
    findings.push({ code: 'MISSING_PROJECT_MEMBERSHIP', severity: RULE_SEVERITY.ERROR, message: `Missing required ProjectV2 board membership(s): ${membership.missingProjectIds.join(', ')}.` });
  }

  const computedPriorityScore = floor === 'all'
    ? checkBoardFields(input.boardFields, policy.expectedStatus ?? 'Backlog', policy.decimals ?? 2, findings)
    : undefined;
  findings.push(...evaluateTaskSoftCap(input, policy.softCap));

  return {
    ok: !findings.some((f) => f.severity === RULE_SEVERITY.ERROR),
    floor,
    repo: input.repo,
    requiredProjectIds: membership.requiredProjectIds,
    missingProjectIds: membership.missingProjectIds,
    ...(computedPriorityScore === undefined ? {} : { computedPriorityScore }),
    findings,
  };
};
