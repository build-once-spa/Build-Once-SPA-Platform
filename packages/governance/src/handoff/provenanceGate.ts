import { isSubstantive, meaningfulWords, okFromFindings } from './gateTypes.ts';
import type { HandoffGateFinding } from './gateTypes.ts';

/** Result of validating observable method provenance and progress checkpoints (`RFC-004 §4.11`). */
export interface HandoffProvenanceResult {
  readonly ok: boolean;
  readonly findings: readonly HandoffGateFinding[];
}

const PROVENANCE_LABEL = /^(?:\s*(?:#{1,6}\s+|>\s*)?\*\*|\s*#{1,6}\s+)?(?:commands?\s*\/\s*method|method\s*\/\s*commands?|commands?\s*(?:&|and)\s*method|method\s*(?:&|and)\s*commands?|commands?)\b[:\s-]*/i;
const CHECKPOINTS_LABEL = /^(?:\s*(?:#{1,6}\s+|>\s*)?\*\*|\s*#{1,6}\s+)?(?:progress\s*\/\s*checkpoints?|progress\s*&\s*checkpoints?|checkpoints?|progress)\b[:\s-]*/i;
const OTHER_FIELD = /^(?:\s*(?:#{1,6}\s+|>\s*)?\*\*|\s*#{1,6}\s+)?(?:commands?\s*\/\s*method|method\s*\/\s*commands?|progress\s*\/\s*checkpoints?|progress\s*&\s*checkpoints?)\b/i;
const HEADING = /^#{1,6}\s+/;
const COMMAND_VERB = /\b(?:gh|npm|npx|node|git|curl|rg|grep|python3?|tsc|sql|graphql)\b/i;
const PROVENANCE_CONTEXT = /\b(?:command|commands|query|source|selection|filtered|computed|recomputed|sorted|ranked|ran|script|method|data|derived|formula|comparator|read|opened|from)\b/i;
const CODE_SPAN = /`([^`]{2,})`/g;

/** Canonical reusable template requiring observable commands/method plus progress checkpoints. */
export const HANDOFF_PROVENANCE_TEMPLATE = `## Handoff / completion report

**Commands/Method:** \`gh pr list --state open --json number,mergeable\` — source: open PRs in target repos; computed: dependency order by base branch.
**Progress/Checkpoints:**
- start: read ticket scope and target repos.
- transition: ran governance tests and opened linked PR.
- done: all listed checks green with exact-SHA evidence.
`;

function extractField(markdown: string, label: RegExp): string | null {
  const lines = markdown.split('\n');
  const startIndex = lines.findIndex((line) => label.test(line));
  if (startIndex < 0) return null;

  const first = lines[startIndex] ?? '';
  const firstContent = first.replace(label, '');
  const collected: string[] = [firstContent];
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

/** Validates that a handoff/completion artifact states commands/method provenance and progress checkpoints. */
export function validateHandoffProvenance(markdown: string): HandoffProvenanceResult {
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

  if (/\b(?:tbd|todo|placeholder|lorem ipsum|fill (?:in|me))\b/i.test(markdown)) {
    findings.push({
      code: 'handoff-filler-detected',
      severity: 'error',
      message: 'Handoff artifact contains placeholder/filler text; replace with observable evidence.',
    });
  }

  return { ok: okFromFindings(findings), findings };
}
