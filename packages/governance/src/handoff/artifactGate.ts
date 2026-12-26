import { hasSubstantiveMarker, isSubstantive, meaningfulWords, okFromFindings } from './artifactText.ts';
import type { HandoffGateFinding } from './artifactText.ts';

/** Which handoff artifact rule pack(s) to evaluate (`all` runs both). */
export type HandoffArtifactRequirement = 'all' | 'merge-queue' | 'provenance';

/** Options for deterministic handoff artifact validation. */
export interface HandoffArtifactGateOptions {
  readonly require?: HandoffArtifactRequirement;
}

/** Per-rule-pack outcome summary returned by `validateHandoffArtifacts`. */
export interface HandoffArtifactCheckSummary {
  readonly mergeQueue: 'pass' | 'fail' | 'skipped';
  readonly provenance: 'pass' | 'fail' | 'skipped';
}

/** Result of validating persisted merge-queue and/or method-provenance handoff artifacts. */
export interface HandoffArtifactGateResult {
  readonly ok: boolean;
  readonly require: HandoffArtifactRequirement;
  readonly kind: 'merge-queue' | 'no-ordered-queue-required' | 'skipped';
  readonly findings: readonly HandoffGateFinding[];
  readonly targets: readonly string[];
  readonly checks: HandoffArtifactCheckSummary;
}

/** Canonical reusable handoff/completion template accepted by the artifact gate. */
export const HANDOFF_ARTIFACT_TEMPLATE = `## Handoff / completion report

**Merge Queue:** No ordered merge queue required — single-step or independent targets. For multi-target/dependency-ordered fan-outs, replace this line with a \`### Merge Queue\` block containing numbered linked targets, dependency rationale, prerequisites, stop conditions, post-step verification, and a plan-only fresh-approval reminder.

**Commands/Method:** \`gh pr list --state open --json number,mergeable\` — source: open PRs in target repos; computed: dependency order by base branch.
**Progress/Checkpoints:**
- start: read ticket scope and target repos.
- transition: ran governance tests and opened linked PR.
- done: all listed checks green with exact-SHA evidence.
`;

interface QueueBlock {
  readonly heading: string;
  readonly body: string;
}

interface QueueItem {
  readonly order: number;
  readonly text: string;
  readonly linkedTarget?: string;
}

interface MutableQueueItem {
  readonly order: number;
  readonly lines: string[];
}

const NO_QUEUE_REQUIRED = /\bno (?:ordered )?merge queue (?:is )?required\b/i;
const MERGE_QUEUE_HEADING = /^(#{1,6})\s+.*\bmerge\s+queue\b/i;
const ORDERED_ITEM = /^\s{0,3}(\d+)[.)]\s+(.+)$/;
const LINK = /\[[^\]]+\]\((https?:\/\/[^)\s]+)\)/;
const TARGET_URL = /\/(?:pull|issues)\/\d+(?:$|[?#])/;
const RATIONALE = /rationale|depends on|must land before|before (?:downstream|consumers)|because|after .*(?:merg|lands?)/i;
const FILLER = /\b(?:tbd|todo|placeholder|lorem ipsum|fill (?:in|me))\b/i;
const PROVENANCE_LABEL = /^(?:\s*(?:#{1,6}\s+|>\s*)?\*\*|\s*#{1,6}\s+)?(?:commands?\s*\/\s*method|method\s*\/\s*commands?|commands?\s*(?:&|and)\s*method|method\s*(?:&|and)\s*commands?|commands?)\b[:\s-]*/i;
const CHECKPOINTS_LABEL = /^(?:\s*(?:#{1,6}\s+|>\s*)?\*\*|\s*#{1,6}\s+)?(?:progress\s*\/\s*checkpoints?|progress\s*&\s*checkpoints?|checkpoints?|progress)\b[:\s-]*/i;
const OTHER_FIELD = /^(?:\s*(?:#{1,6}\s+|>\s*)?\*\*|\s*#{1,6}\s+)?(?:commands?\s*\/\s*method|method\s*\/\s*commands?|progress\s*\/\s*checkpoints?|progress\s*&\s*checkpoints?)\b/i;
const HEADING = /^#{1,6}\s+/;
const COMMAND_VERB = /\b(?:gh|npm|npx|node|git|curl|rg|grep|python3?|tsc|sql|graphql)\b/i;
const PROVENANCE_CONTEXT = /\b(?:command|commands|query|source|selection|filtered|computed|recomputed|sorted|ranked|ran|script|method|data|derived|formula|comparator|read|opened|from)\b/i;
const CODE_SPAN = /`([^`]{2,})`/g;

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

  return { heading: lines[startIndex] ?? '', body: body.join('\n') };
}

function parseQueueItems(body: string): QueueItem[] {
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

function validateQueueItems(items: readonly QueueItem[], findings: HandoffGateFinding[]): string[] {
  const targets: string[] = [];
  if (items.length < 2) {
    findings.push({ code: 'merge-queue-targets-insufficient', severity: 'error', message: `Merge queue needs at least 2 numbered linked targets (found ${items.length}).` });
    return targets;
  }

  const expected = items.map((_, index) => index + 1);
  if (items.some((item, index) => item.order !== expected[index])) {
    findings.push({ code: 'merge-queue-order-invalid', severity: 'error', message: 'Merge queue numbered items must be contiguous starting at 1 in executable order.' });
  }

  for (const item of items) {
    if (item.linkedTarget === undefined) {
      findings.push({ code: 'merge-queue-target-unlinked', severity: 'error', message: `Queue item ${item.order} has no linked PR/issue URL.` });
      continue;
    }
    targets.push(item.linkedTarget);

    if (!isSubstantive(item.text, 6)) {
      findings.push({ code: 'merge-queue-filler-detected', severity: 'error', message: `Queue item ${item.order} is too thin or placeholder-only to execute.` });
    }
    if (!RATIONALE.test(item.text)) {
      findings.push({ code: 'merge-queue-rationale-missing', severity: 'error', message: `Queue item ${item.order} is missing a dependency rationale.` });
    }
  }

  return targets;
}

function evaluateMergeQueue(markdown: string): { readonly findings: HandoffGateFinding[]; readonly kind: HandoffArtifactGateResult['kind']; readonly targets: readonly string[] } {
  if (NO_QUEUE_REQUIRED.test(markdown) && !MERGE_QUEUE_HEADING.test(markdown)) {
    return { findings: [], kind: 'no-ordered-queue-required', targets: [] };
  }

  const block = extractQueueBlock(markdown);
  if (block === null) {
    return {
      findings: [{ code: 'merge-queue-missing', severity: 'error', message: 'No "Merge Queue" section found; for multi-target/dependent handoffs persist a numbered linked queue before reporting ready (or state "no ordered merge queue required").' }],
      kind: 'merge-queue',
      targets: [],
    };
  }

  const findings: HandoffGateFinding[] = [];
  const text = `${block.heading}\n${block.body}`;
  const items = parseQueueItems(block.body);
  const targets = validateQueueItems(items, findings);

  if (FILLER.test(text) || meaningfulWords(text).length < 35) {
    findings.push({ code: 'merge-queue-filler-detected', severity: 'error', message: 'Merge queue block contains placeholder filler or too little executable detail.' });
  }

  const requiredMarkers: readonly { readonly code: string; readonly label: string; readonly marker: RegExp }[] = [
    { code: 'merge-queue-prerequisites-missing', label: 'prerequisites', marker: /\b(?:prerequisites?|prereqs?|pick-?up|preconditions?)\b/i },
    { code: 'merge-queue-stop-conditions-missing', label: 'stop conditions', marker: /\b(?:stop conditions?|abort|halt|do not proceed|stop if)\b/i },
    { code: 'merge-queue-post-verification-missing', label: 'post-step verification', marker: /\b(?:post-?merge|post-?step|after (?:the )?merge|exact-?sha|verify .*(?:green|live|parity))\b/i },
  ];
  for (const requirement of requiredMarkers) {
    if (!hasSubstantiveMarker(text, requirement.marker)) {
      findings.push({ code: requirement.code, severity: 'error', message: `Merge queue is missing substantive ${requirement.label}.` });
    }
  }

  const hasPlanOnly = hasSubstantiveMarker(text, /\bplan[ -]only\b/i);
  const hasApprovalReminder = hasSubstantiveMarker(text, /\b(?:fresh\b[^.\n]{0,60}\bapproval|zone 1|explicit (?:human )?approval|per-action human approval)\b/i);
  if (!hasPlanOnly || !hasApprovalReminder) {
    findings.push({ code: 'merge-queue-plan-only-reminder-missing', severity: 'error', message: 'Merge queue must state it is plan-only and every Zone 1 action still requires fresh per-action human approval.' });
  }

  return { findings, kind: 'merge-queue', targets };
}

function extractField(markdown: string, label: RegExp): string | null {
  const lines = markdown.split('\n');
  const startIndex = lines.findIndex((line) => label.test(line));
  if (startIndex < 0) return null;

  const collected: string[] = [(lines[startIndex] ?? '').replace(label, '')];
  for (let index = startIndex + 1; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (HEADING.test(line) || OTHER_FIELD.test(line)) break;
    collected.push(line);
  }

  return collected.join('\n').trim();
}

function hasObservableCommand(content: string): boolean {
  for (const match of content.matchAll(CODE_SPAN)) {
    const span = match[1] ?? '';
    if (/[a-z0-9_./-]+\.(?:ts|mjs|cjs|js|sh|py|json)\b/i.test(span) || /\s/.test(span.trim())) return true;
  }
  return COMMAND_VERB.test(content);
}

function countCheckpointEntries(content: string): number {
  const lines = content
    .split('\n')
    .map((line) => line.replace(/^\s*(?:[-*+]|\d+[.)])\s*/, '').trim())
    .filter((line) => line.length > 0);
  const expanded = lines.flatMap((line) => line.split(/\s*(?:;|→|\|)\s*/).map((part) => part.trim()).filter(Boolean));
  return expanded.filter((entry) => isSubstantive(entry, 2)).length;
}

function evaluateProvenance(markdown: string): readonly HandoffGateFinding[] {
  const findings: HandoffGateFinding[] = [];
  const provenance = extractField(markdown, PROVENANCE_LABEL);
  const checkpoints = extractField(markdown, CHECKPOINTS_LABEL);

  if (provenance === null || !isSubstantive(provenance, 4)) {
    findings.push({
      code: 'handoff-provenance-missing',
      severity: 'error',
      message: 'Handoff/completion report is missing a substantive **Commands/Method:** field (commands/queries/scripts, data source/selection criteria, and computation method).',
    });
  } else if (meaningfulWords(provenance).length < 5 || !hasObservableCommand(provenance) || !PROVENANCE_CONTEXT.test(provenance)) {
    findings.push({
      code: 'handoff-provenance-unobservable',
      severity: 'error',
      message: 'Commands/Method must name observable commands/queries/scripts and how the result was selected/computed (not vague filler).',
    });
  }

  if (checkpoints === null || countCheckpointEntries(checkpoints) < 2) {
    findings.push({
      code: 'handoff-checkpoints-missing',
      severity: 'error',
      message: 'Handoff/completion report is missing a substantive **Progress/Checkpoints:** summary with at least two observable checkpoints.',
    });
  }

  if (FILLER.test(markdown)) {
    findings.push({
      code: 'handoff-filler-detected',
      severity: 'error',
      message: 'Handoff artifact contains placeholder/filler text; replace with observable evidence.',
    });
  }

  return findings;
}

/** Validates persisted merge-queue and/or method-provenance handoff artifacts deterministically. */
export function validateHandoffArtifacts(
  markdown: string,
  options: HandoffArtifactGateOptions = {},
): HandoffArtifactGateResult {
  const requirement = options.require ?? 'all';
  const findings: HandoffGateFinding[] = [];

  const queueResult = requirement === 'provenance'
    ? { findings: [] as HandoffGateFinding[], kind: 'skipped' as const, targets: [] as string[] }
    : evaluateMergeQueue(markdown);
  findings.push(...queueResult.findings);

  const provenanceFindings = requirement === 'merge-queue' ? [] : evaluateProvenance(markdown);
  findings.push(...provenanceFindings);

  const ok = okFromFindings(findings);
  return {
    ok,
    require: requirement,
    kind: queueResult.kind,
    findings,
    targets: queueResult.targets,
    checks: {
      mergeQueue: requirement === 'provenance' ? 'skipped' : (queueResult.findings.length === 0 ? 'pass' : 'fail'),
      provenance: requirement === 'merge-queue' ? 'skipped' : (provenanceFindings.length === 0 ? 'pass' : 'fail'),
    },
  };
}
