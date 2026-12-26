import { hasSubstantiveMarker, isSubstantive, meaningfulWords, okFromFindings } from './gateTypes.ts';
import type { HandoffGateFinding } from './gateTypes.ts';

/** Result of validating a persisted merge-queue block (`RFC-004 §4.10`). */
export interface MergeQueueGateResult {
  readonly ok: boolean;
  readonly kind: 'merge-queue' | 'no-ordered-queue-required';
  readonly findings: readonly HandoffGateFinding[];
  readonly targets: readonly string[];
}

interface QueueBlock {
  readonly heading: string;
  readonly body: string;
  readonly startLine: number;
}

interface QueueItem {
  readonly order: number;
  readonly text: string;
  readonly linkedTarget?: string;
}

const NO_QUEUE_REQUIRED = /\bno (?:ordered )?merge queue (?:is )?required\b/i;
const MERGE_QUEUE_HEADING = /^(#{1,6})\s+.*\bmerge\s+queue\b/i;
const ORDERED_ITEM = /^\s{0,3}(\d+)[.)]\s+(.+)$/;
const LINK = /\[[^\]]+\]\((https?:\/\/[^)\s]+)\)/;
const TARGET_URL = /\/(?:pull|issues)\/\d+(?:$|[?#])/;
const RATIONALE = /rationale|depends on|must land before|before (?:downstream|consumers)|because|after .*(?:merg|lands?)/i;
const FILLER = /\b(?:tbd|todo|placeholder|lorem ipsum|fill (?:in|me))\b/i;

function extractQueueBlock(markdown: string): QueueBlock | null {
  const lines = markdown.split('\n');
  const startIndex = lines.findIndex((line) => MERGE_QUEUE_HEADING.test(line));
  if (startIndex < 0) return null;

  const level = (MERGE_QUEUE_HEADING.exec(lines[startIndex] ?? '')?.[1] ?? '#').length;
  const body: string[] = [];
  for (let index = startIndex + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    const heading = /^(#{1,6})\s+/.exec(line);
    if (heading && (heading[1] ?? '').length <= level) break;
    body.push(line);
  }

  return { heading: lines[startIndex] ?? '', body: body.join('\n'), startLine: startIndex + 1 };
}

interface MutableQueueItem {
  readonly order: number;
  readonly lines: string[];
}

function parseItems(body: string): QueueItem[] {
  const raw: MutableQueueItem[] = [];
  let current: MutableQueueItem | null = null;

  for (const line of body.split('\n')) {
    const match = ORDERED_ITEM.exec(line);
    if (match) {
      const order = Number(match[1]);
      if (Number.isSafeInteger(order)) {
        current = { order, lines: [match[2] ?? ''] };
        raw.push(current);
        continue;
      }
    }
    if (current !== null) current.lines.push(line);
  }

  return raw.map((item) => {
    const text = item.lines.join('\n');
    const url = LINK.exec(text)?.[1];
    return {
      order: item.order,
      text,
      ...(url !== undefined && TARGET_URL.test(url) ? { linkedTarget: url } : {}),
    };
  });
}

function validateItems(items: readonly QueueItem[], findings: HandoffGateFinding[]): string[] {
  const targets: string[] = [];
  if (items.length < 2) {
    findings.push({
      code: 'merge-queue-targets-insufficient',
      severity: 'error',
      message: `Merge queue needs at least 2 numbered linked targets (found ${items.length}).`,
    });
    return targets;
  }

  const expected = items.map((_, index) => index + 1);
  if (items.some((item, index) => item.order !== expected[index])) {
    findings.push({
      code: 'merge-queue-order-invalid',
      severity: 'error',
      message: 'Merge queue numbered items must be contiguous starting at 1 in executable order.',
    });
  }

  for (const item of items) {
    if (item.linkedTarget === undefined) {
      findings.push({
        code: 'merge-queue-target-unlinked',
        severity: 'error',
        message: `Queue item ${item.order} has no linked PR/issue URL.`,
      });
      continue;
    }
    targets.push(item.linkedTarget);

    if (!isSubstantive(item.text, 6)) {
      findings.push({
        code: 'merge-queue-filler-detected',
        severity: 'error',
        message: `Queue item ${item.order} is too thin or placeholder-only to execute.`,
      });
    }
    if (!RATIONALE.test(item.text)) {
      findings.push({
        code: 'merge-queue-rationale-missing',
        severity: 'error',
        message: `Queue item ${item.order} is missing a dependency rationale.`,
      });
    }
  }

  return targets;
}

/** Validates that a persisted merge queue is ordered, linked, actionable, and plan-only (`RFC-004 §4.10`). */
export function validateMergeQueueMarkdown(markdown: string): MergeQueueGateResult {
  if (NO_QUEUE_REQUIRED.test(markdown) && !MERGE_QUEUE_HEADING.test(markdown)) {
    return { ok: true, kind: 'no-ordered-queue-required', findings: [], targets: [] };
  }

  const block = extractQueueBlock(markdown);
  if (block === null) {
    return {
      ok: false,
      kind: 'merge-queue',
      findings: [{
        code: 'merge-queue-missing',
        severity: 'error',
        message: 'No "Merge Queue" section found; for multi-target/dependent handoffs persist a numbered linked queue before reporting ready (or state "no ordered merge queue required").',
      }],
      targets: [],
    };
  }

  const findings: HandoffGateFinding[] = [];
  const text = `${block.heading}\n${block.body}`;
  const items = parseItems(block.body);
  const targets = validateItems(items, findings);

  if (FILLER.test(text) || meaningfulWords(text).length < 35) {
    findings.push({
      code: 'merge-queue-filler-detected',
      severity: 'error',
      message: 'Merge queue block contains placeholder filler or too little executable detail.',
    });
  }

  const requiredMarkers: readonly { readonly code: string; readonly label: string; readonly marker: RegExp }[] = [
    { code: 'merge-queue-prerequisites-missing', label: 'prerequisites', marker: /\b(?:prerequisites?|prereqs?|pick-?up|preconditions?)\b/i },
    { code: 'merge-queue-stop-conditions-missing', label: 'stop conditions', marker: /\b(?:stop conditions?|abort|halt|do not proceed|stop if)\b/i },
    { code: 'merge-queue-post-verification-missing', label: 'post-step verification', marker: /\b(?:post-?merge|post-?step|after (?:the )?merge|exact-?sha|verify .*(?:green|live|parity))\b/i },
  ];
  for (const requirement of requiredMarkers) {
    if (!hasSubstantiveMarker(text, requirement.marker)) {
      findings.push({
        code: requirement.code,
        severity: 'error',
        message: `Merge queue is missing substantive ${requirement.label}.`,
      });
    }
  }

  const hasPlanOnly = hasSubstantiveMarker(text, /\bplan[ -]only\b/i);
  const hasApprovalReminder = hasSubstantiveMarker(text, /\b(?:fresh\b[^.\n]{0,60}\bapproval|zone 1|explicit (?:human )?approval|per-action human approval)\b/i);
  if (!hasPlanOnly || !hasApprovalReminder) {
    findings.push({
      code: 'merge-queue-plan-only-reminder-missing',
      severity: 'error',
      message: 'Merge queue must state it is plan-only and every Zone 1 action still requires fresh per-action human approval.',
    });
  }

  return { ok: okFromFindings(findings), kind: 'merge-queue', findings, targets };
}
