import { RULE_SEVERITY } from '#config/ruleModeEnums.ts';
import { hasSubstantiveMarker, isSubstantive, meaningfulWords } from './artifactText.ts';
import type { HandoffGateFinding } from './artifactText.ts';
import {
  extractQueueBlock,
  MERGE_QUEUE_HEADING,
  NO_QUEUE_REQUIRED,
  parseQueueItems,
  type QueueItem,
} from './mergeQueueParser.ts';

/** Outcome of the merge-queue rule pack evaluation. */
export interface MergeQueueEvaluation {
  readonly findings: readonly HandoffGateFinding[];
  readonly kind: 'merge-queue' | 'no-ordered-queue-required';
  readonly targets: readonly string[];
}

const RATIONALE = /rationale|depends on|must land before|before (?:downstream|consumers)|because|after .*(?:merg|lands?)/i;
const FILLER = /\b(?:tbd|todo|placeholder|lorem ipsum|fill (?:in|me))\b/i;

const validateQueueItems = (items: readonly QueueItem[], findings: HandoffGateFinding[]): string[] => {
  const targets: string[] = [];
  if (items.length < 2) {
    findings.push({
      code: 'merge-queue-targets-insufficient',
      severity: RULE_SEVERITY.ERROR,
      message: `Merge queue needs at least 2 numbered linked targets (found ${items.length}).`,
    });
    return targets;
  }

  const expected = items.map((_, index) => index + 1);
  if (items.some((item, index) => item.order !== expected[index])) {
    findings.push({
      code: 'merge-queue-order-invalid',
      severity: RULE_SEVERITY.ERROR,
      message: 'Merge queue numbered items must be contiguous starting at 1 in executable order.',
    });
  }

  for (const item of items) {
    if (item.linkedTarget === undefined) {
      findings.push({
        code: 'merge-queue-target-unlinked',
        severity: RULE_SEVERITY.ERROR,
        message: `Queue item ${item.order} has no linked PR/issue URL.`,
      });
      continue;
    }
    targets.push(item.linkedTarget);

    if (!isSubstantive(item.text, 6)) {
      findings.push({
        code: 'merge-queue-filler-detected',
        severity: RULE_SEVERITY.ERROR,
        message: `Queue item ${item.order} is too thin or placeholder-only to execute.`,
      });
    }
    if (!RATIONALE.test(item.text)) {
      findings.push({
        code: 'merge-queue-rationale-missing',
        severity: RULE_SEVERITY.ERROR,
        message: `Queue item ${item.order} is missing a dependency rationale.`,
      });
    }
  }

  return targets;
};

const validateExemptionRationale = (markdown: string): readonly HandoffGateFinding[] => {
  const exemptionLine = markdown.split('\n').find((line) => NO_QUEUE_REQUIRED.test(line)) ?? '';
  const rationale = exemptionLine
    .replace(/^.*?\bno (?:ordered )?merge queue (?:is )?required\b/i, '')
    .replace(/^[\s—–:-]+/, '')
    .trim();

  if (isSubstantive(rationale, 3) && meaningfulWords(rationale).length >= 3) return [];

  return [{
    code: 'merge-queue-exemption-rationale-missing',
    severity: RULE_SEVERITY.ERROR,
    message: 'Explicit "no ordered merge queue required" exemption needs a concrete rationale (>=3 meaningful words); technical independence alone does not exempt a multi-PR batch with overlapping files, shared cross-repo ticket closure, batched approvals, or post-merge tails.',
  }];
};

/** Evaluates persisted merge-queue semantics (`RFC-004 §4.10`). */
export const evaluateMergeQueue = (markdown: string): MergeQueueEvaluation => {
  if (NO_QUEUE_REQUIRED.test(markdown) && !MERGE_QUEUE_HEADING.test(markdown)) {
    const findings = validateExemptionRationale(markdown);
    return { findings, kind: 'no-ordered-queue-required', targets: [] };
  }

  const block = extractQueueBlock(markdown);
  if (block === null) {
    return {
      findings: [{
        code: 'merge-queue-missing',
        severity: RULE_SEVERITY.ERROR,
        message: 'No "Merge Queue" section found; for multi-target/dependent handoffs persist a numbered linked queue before reporting ready (or state "no ordered merge queue required").',
      }],
      kind: 'merge-queue',
      targets: [],
    };
  }

  const findings: HandoffGateFinding[] = [];
  const text = `${block.heading}\n${block.body}`;
  const items = parseQueueItems(block.body);
  const targets = validateQueueItems(items, findings);

  if (FILLER.test(text) || meaningfulWords(text).length < 35) {
    findings.push({
      code: 'merge-queue-filler-detected',
      severity: RULE_SEVERITY.ERROR,
      message: 'Merge queue block contains placeholder filler or too little executable detail.',
    });
  }

  const requiredMarkers: readonly { readonly code: string; readonly label: string; readonly marker: RegExp }[] = [
    {
      code: 'merge-queue-prerequisites-missing',
      label: 'prerequisites',
      marker: /\b(?:prerequisites?|prereqs?|pick-?up|preconditions?)\b/i,
    },
    {
      code: 'merge-queue-stop-conditions-missing',
      label: 'stop conditions',
      marker: /\b(?:stop conditions?|abort|halt|do not proceed|stop if)\b/i,
    },
    {
      code: 'merge-queue-post-verification-missing',
      label: 'post-step verification',
      marker: /\b(?:post-?merge|post-?step|after (?:the )?merge|exact-?sha|verify .*(?:green|live|parity))\b/i,
    },
  ];
  for (const requirement of requiredMarkers) {
    if (!hasSubstantiveMarker(text, requirement.marker)) {
      findings.push({
        code: requirement.code,
        severity: RULE_SEVERITY.ERROR,
        message: `Merge queue is missing substantive ${requirement.label}.`,
      });
    }
  }

  const hasPlanOnly = hasSubstantiveMarker(text, /\bplan[ -]only\b/i);
  const hasApprovalReminder = hasSubstantiveMarker(text, /\b(?:fresh\b[^.\n]{0,60}\bapproval|zone 1|explicit (?:human )?approval|per-action human approval)\b/i);
  if (!hasPlanOnly || !hasApprovalReminder) {
    findings.push({
      code: 'merge-queue-plan-only-reminder-missing',
      severity: RULE_SEVERITY.ERROR,
      message: 'Merge queue must state it is plan-only and every Zone 1 action still requires fresh per-action human approval.',
    });
  }

  return { findings, kind: 'merge-queue', targets };
};
