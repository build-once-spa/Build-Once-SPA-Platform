import { RULE_SEVERITY } from '#config/ruleModeEnums.ts';
import { computePriorityScore } from '../priority/priorityScorePolicy.ts';
import type { TicketBoardFieldsInput, TicketCreationFinding } from './types.ts';

/** Validates required ticket label category prefixes. */
export const checkTicketLabels = (
  labels: readonly string[],
  prefixes: Readonly<Record<'type' | 'priority' | 'effort' | 'track', string>>,
  categories: ReadonlyArray<'type' | 'priority' | 'effort' | 'track'>,
  findings: TicketCreationFinding[],
): void => {
  const lowered = labels.map((l) => l.trim().toLowerCase()).filter(Boolean);
  for (const cat of categories) {
    const prefix = prefixes[cat].toLowerCase();
    if (!lowered.some((label) => label.startsWith(prefix) && label.length > prefix.length)) {
      findings.push({
        code: `MISSING_LABEL_${cat.toUpperCase()}`,
        severity: RULE_SEVERITY.ERROR,
        message: `Missing required "${prefix}<value>" label for category "${cat}".`,
      });
    }
  }
};

/** Validates required Markdown headings in a ticket body. */
export const checkTicketBodySections = (body: string, sections: readonly string[], findings: TicketCreationFinding[]): void => {
  const trimmed = body.trim();
  if (!trimmed) {
    findings.push({
      code: 'EMPTY_TICKET_BODY',
      severity: RULE_SEVERITY.ERROR,
      message: 'Ticket body must not be empty.',
    });
    return;
  }

  for (const section of sections) {
    const escaped = section.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp(`^${escaped}\\s*$`, 'im').test(trimmed)) {
      findings.push({
        code: 'MISSING_BODY_SECTION',
        severity: RULE_SEVERITY.ERROR,
        message: `Ticket body missing required section "${section}".`,
      });
    }
  }
};

/** Validates board metadata fields and Priority Score calculation. */
export const checkTicketBoardFields = (
  fields: TicketBoardFieldsInput | undefined,
  expectedStatus: string,
  decimals: number,
  findings: TicketCreationFinding[],
): number | undefined => {
  if (!fields) {
    findings.push({
      code: 'MISSING_BOARD_FIELDS',
      severity: RULE_SEVERITY.ERROR,
      message: 'Board metadata fields (Status, Priority, Roadmap Track, Effort, ROI, Effort Points) are required.',
    });
    return undefined;
  }

  if ((fields.status ?? '').trim() !== expectedStatus) {
    findings.push({
      code: 'INVALID_BOARD_STATUS',
      severity: RULE_SEVERITY.ERROR,
      message: `Board Status must be "${expectedStatus}", got "${fields.status ?? ''}".`,
    });
  }

  for (const [key, val] of [['Priority', fields.priority], ['Roadmap Track', fields.roadmapTrack], ['Effort', fields.effort]] as const) {
    if (!val || val.trim().length === 0) {
      findings.push({
        code: 'MISSING_BOARD_FIELD',
        severity: RULE_SEVERITY.ERROR,
        message: `Board field "${key}" is required.`,
      });
    }
  }

  const computed = computePriorityScore(fields.roi, fields.effortPoints, decimals);
  if (!computed.ok || computed.score === undefined) {
    const reason = computed.ok ? 'invalid inputs' : computed.reason;
    findings.push({
      code: 'INVALID_PRIORITY_SCORE_INPUTS',
      severity: RULE_SEVERITY.ERROR,
      message: `Cannot compute Priority Score (${reason}): ROI and positive Effort Points are required.`,
    });
    return undefined;
  }

  if (fields.priorityScore !== undefined && Math.abs(fields.priorityScore - computed.score) > 10 ** -(decimals + 1)) {
    findings.push({
      code: 'PRIORITY_SCORE_MISMATCH',
      severity: RULE_SEVERITY.ERROR,
      message: `Provided Priority Score (${fields.priorityScore}) does not match computed ROI / Effort Points (${computed.score}).`,
    });
  }
  return computed.score;
};
