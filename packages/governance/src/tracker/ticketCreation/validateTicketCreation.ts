import { RULE_SEVERITY } from '#config/ruleModeEnums.ts';
import { resolveRequiredProjectMemberships } from './projectMapping.ts';
import { evaluateTaskSoftCap } from './taskSoftCap.ts';
import {
  checkTicketBoardFields,
  checkTicketBodySections,
  checkTicketLabels,
} from './ticketCreationChecks.ts';
import { TICKET_CREATION_FLOOR } from './ticketCreationFloor.ts';
import type {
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

/** Validates ticket creation labels, body sections, board fields, computed Priority Score, assignee policy, and ProjectV2 memberships. */
export const validateTicketCreation = (
  input: TicketCreationInput,
  policy: TicketCreationPolicy = {},
): TicketCreationValidationReport => {
  const floor: TicketCreationFloor = policy.floor ?? TICKET_CREATION_FLOOR.ALL;
  const findings: TicketCreationFinding[] = [];

  if (floor === TICKET_CREATION_FLOOR.OFF) {
    return {
      ok: true,
      floor,
      repo: input.repo,
      requiredProjectIds: [],
      missingProjectIds: [],
      findings,
    };
  }

  if (!input.title.trim()) {
    findings.push({
      code: 'EMPTY_TICKET_TITLE',
      severity: RULE_SEVERITY.ERROR,
      message: 'Ticket title must not be empty.',
    });
  }

  if (!policy.allowAssignees && (input.assignees?.length ?? 0) > 0) {
    findings.push({
      code: 'UNASSIGNED_BY_DEFAULT_VIOLATION',
      severity: RULE_SEVERITY.ERROR,
      message: 'Newly created tickets must remain unassigned until implementation begins (RFC-001 §10.4).',
    });
  }

  const prefixes = policy.requiredLabelPrefixes ?? DEFAULT_TICKET_LABEL_PREFIXES;
  const labelCats: ReadonlyArray<'type' | 'priority' | 'effort' | 'track'> =
    floor === TICKET_CREATION_FLOOR.MINIMAL ? ['type', 'priority'] : [
      'type',
      'priority',
      'effort',
      'track',
    ];
  checkTicketLabels(input.labels, prefixes, labelCats, findings);

  if (floor === TICKET_CREATION_FLOOR.MINIMAL) {
    if (!input.body.trim()) findings.push({
      code: 'EMPTY_TICKET_BODY',
      severity: RULE_SEVERITY.ERROR,
      message: 'Ticket body must not be empty.',
    });

    findings.push(...evaluateTaskSoftCap(input, policy.softCap));
    return {
      ok: !findings.some((f) => f.severity === RULE_SEVERITY.ERROR),
      floor,
      repo: input.repo,
      requiredProjectIds: [],
      missingProjectIds: [],
      findings,
    };
  }

  checkTicketBodySections(input.body, policy.requiredBodySections ?? DEFAULT_TICKET_BODY_SECTIONS, findings);

  const membership = resolveRequiredProjectMemberships({
    repo: input.repo,
    ...(input.touchedRepos === undefined ? {} : { touchedRepos: input.touchedRepos }),
    ...(input.projectIds === undefined ? {} : { actualProjectIds: input.projectIds }),
    ...(input.projectMembershipOverride === undefined ? {} : { projectMembershipOverride: input.projectMembershipOverride }),
    ...(policy.repoProjectRules === undefined ? {} : { repoProjectRules: policy.repoProjectRules }),
    ...(policy.allowUnmappedRepo === undefined ? {} : { allowUnmappedRepo: policy.allowUnmappedRepo }),
  });

  if (!policy.allowUnmappedRepo && membership.unmappedRepos.length > 0) {
    findings.push({
      code: 'UNMAPPED_PROJECT_REPO',
      severity: RULE_SEVERITY.ERROR,
      message: `Repository "${membership.unmappedRepos.join(', ')}" has no ProjectV2 mapping rule; add mapping or set allowUnmappedRepo.`,
    });
  }
  if (membership.missingProjectIds.length > 0) {
    findings.push({
      code: 'MISSING_PROJECT_MEMBERSHIP',
      severity: RULE_SEVERITY.ERROR,
      message: `Missing required ProjectV2 board membership(s): ${membership.missingProjectIds.join(', ')}.`,
    });
  }

  const computedPriorityScore = floor === TICKET_CREATION_FLOOR.ALL
    ? checkTicketBoardFields(input.boardFields, policy.expectedStatus ?? 'Backlog', policy.decimals ?? 2, findings)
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
