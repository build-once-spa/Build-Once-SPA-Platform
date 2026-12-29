/** Input payload for formatting a progress prelude before material tool calls (`RFC-004`). */
export interface ProgressPreludeInput {
  readonly running: string;
  readonly why: string;
  readonly next: string;
}

/** Structured milestone checkpoint record conforming to `RFC-004` progress observability. */
export interface ProgressCheckpointEntry {
  readonly schemaVersion: '1.0';
  readonly index: number;
  readonly running: string;
  readonly why: string;
  readonly resultEvidence: string;
  readonly next: string;
  readonly links?: readonly string[];
}

/** Typed validation error thrown when a progress prelude or checkpoint entry violates `#176`. */
export class ProgressContractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProgressContractError';
  }
}

const MARKDOWN_LINK_RE = /^\[[^\]]+\]\((?:https?:\/\/|file:\/\/\/|\.{0,2}\/|\/)[^)\s]+\)$/;

const assertProgressField = (field: string, value: string): string => {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new ProgressContractError(`Progress field "${field}" must be a non-empty string.`);
  }
  if (/[\r\n]/.test(trimmed)) {
    throw new ProgressContractError(`Progress field "${field}" must be single-line text.`);
  }
  return trimmed;
};

const assertFlushLeftLink = (index: number, raw: string): string => {
  const trimmed = raw.trim();
  if (trimmed.length === 0 || /[\r\n]/.test(trimmed)) {
    throw new ProgressContractError(`Checkpoint link[${index}] must be a non-empty single-line link.`);
  }
  if (/^[>|`]/.test(trimmed)) {
    throw new ProgressContractError(`Checkpoint link[${index}] must be flush-left outside tables, blockquotes, or code fences.`);
  }
  if (!/^https:\/\/\S+$/i.test(trimmed) && !MARKDOWN_LINK_RE.test(trimmed)) {
    throw new ProgressContractError(`Checkpoint link[${index}] must be an https:// URL or clickable markdown link.`);
  }
  return trimmed;
};

/** Formats an `RFC-004` pre-execution progress prelude (`**Running:**` / `**Why:**` / `**Next:**`). */
export const formatRunningPrelude = (input: ProgressPreludeInput): string => {
  const running = assertProgressField('running', input.running);
  const why = assertProgressField('why', input.why);
  const next = assertProgressField('next', input.next);
  return [`**Running:** ${running}`, `**Why:** ${why}`, `**Next:** ${next}`].join('\n');
};

/** Formats a `---`-delimited `### Checkpoint #N` milestone block with optional flush-left links. */
export const formatCheckpointBlock = (entry: ProgressCheckpointEntry): string => {
  if (entry.schemaVersion !== '1.0') {
    throw new ProgressContractError(`Unsupported schemaVersion "${String(entry.schemaVersion)}". Expected "1.0".`);
  }
  if (!Number.isInteger(entry.index) || entry.index < 1) {
    throw new ProgressContractError(`Checkpoint index must be a positive integer, received ${String(entry.index)}.`);
  }

  const running = assertProgressField('running', entry.running);
  const why = assertProgressField('why', entry.why);
  const resultEvidence = assertProgressField('resultEvidence', entry.resultEvidence);
  const next = assertProgressField('next', entry.next);
  const links = (entry.links ?? []).map((link, idx) => assertFlushLeftLink(idx, link));

  return [
    '---',
    `### Checkpoint #${entry.index}`,
    `**Running:** ${running}`,
    `**Why:** ${why}`,
    `**Result/evidence:** ${resultEvidence}`,
    `**Next:** ${next}`,
    ...links,
    '---',
  ].join('\n');
};
