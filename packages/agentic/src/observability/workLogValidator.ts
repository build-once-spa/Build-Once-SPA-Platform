import {
  classifyAndScanContainers,
  shouldExemptAdaptiveShortOrChecklist,
  validateRunningScriptProvenance,
} from './workLogContainerChecks.ts';

/** Machine-readable violation code emitted by `validateVisibleWorkLog` (`#282`). */
export type WorkLogViolationCode =
  | 'MISSING_RUNNING_PRELUDE' | 'MISSING_CHECKPOINT' | 'BROKEN_CHECKPOINT_FORMAT'
  | 'MISSING_PR_URL' | 'PR_URL_NOT_FLUSH_LEFT'
  | 'URL_IN_CONTAINER' | 'COMMAND_IN_CONTAINER' | 'TOKEN_IN_CONTAINER'
  | 'INLINE_HEREDOC_IN_RUNNING' | 'MISSING_SCRIPT_PROVENANCE_LINK';

/** Enforcement strictness mode for `validateVisibleWorkLog`. */
export type WorkLogValidationMode = 'strict' | 'adaptive';

/** Single visible work-log format violation discovered during validation. */
export interface WorkLogViolation {
  readonly code: WorkLogViolationCode;
  readonly message: string;
  readonly line?: number;
}

/** Optional enforcement controls for `validateVisibleWorkLog`. */
export interface WorkLogValidationOptions {
  readonly mode?: WorkLogValidationMode;
  readonly requireCheckpoint?: boolean;
  readonly expectedPrUrls?: readonly string[];
  readonly requireRunningPrelude?: boolean;
}

/** Structured validation output returned by `validateVisibleWorkLog`. */
export interface WorkLogValidationResult {
  readonly schemaVersion: '1.0';
  readonly ok: boolean;
  readonly violations: readonly WorkLogViolation[];
}

const CHECKPOINT_FIELDS = [
  ['**Running:**', /^\*\*Running:\*\*\s+\S/],
  ['**Why:**', /^\*\*Why:\*\*\s+\S/],
  ['**Result/evidence:**', /^\*\*Result\/evidence:\*\*\s+\S/],
  ['**Next:**', /^\*\*Next:\*\*\s+\S/],
] as const;

const pushViolation = (out: WorkLogViolation[], code: WorkLogViolationCode, message: string, line?: number): void => {
  out.push({ code, message, ...(line === undefined ? {} : { line }) });
};

const validateCheckpoints = (
  lines: readonly string[],
  isContainer: readonly boolean[],
  required: boolean,
  out: WorkLogViolation[],
): void => {
  const headings = lines.flatMap((line, i) => (!isContainer[i] && /^###\s+Checkpoint\b/i.test(line.trim()) ? [i] : []));
  if (required && headings.length === 0) {
    pushViolation(out, 'MISSING_CHECKPOINT', 'Visible output must include at least one ### Checkpoint #N block.');
    return;
  }

  for (const [h, idx] of headings.entries()) {
    const lineNo = idx + 1;
    const heading = (lines[idx] ?? '').trim();
    if (!/^###\s+Checkpoint\s+#[1-9]\d*$/.test(heading)) {
      pushViolation(out, 'BROKEN_CHECKPOINT_FORMAT', `Invalid checkpoint heading "${heading}". Expected "### Checkpoint #N".`, lineNo);
    }

    let prev = idx - 1;
    while (prev >= 0 && (lines[prev] ?? '').trim() === '') prev -= 1;
    if (prev < 0 || isContainer[prev] || (lines[prev] ?? '').trim() !== '---') {
      pushViolation(out, 'BROKEN_CHECKPOINT_FORMAT', 'Checkpoint block is missing an opening "---" delimiter.', lineNo);
    }

    const limit = headings[h + 1] ?? lines.length;
    const closeIdx = lines.findIndex((l, j) => j > idx && j < limit && !isContainer[j] && l.trim() === '---');
    if (closeIdx === -1) {
      pushViolation(out, 'BROKEN_CHECKPOINT_FORMAT', 'Checkpoint block is missing a closing "---" delimiter.', lineNo);
    }

    const body = lines.slice(idx + 1, closeIdx === -1 ? limit : closeIdx).filter((_, off) => !isContainer[idx + 1 + off]).map((l) => l.trim());
    const missing = CHECKPOINT_FIELDS.filter(([, re]) => !body.some((l) => re.test(l))).map(([label]) => label);
    if (missing.length > 0) {
      pushViolation(out, 'BROKEN_CHECKPOINT_FORMAT', `Checkpoint block is missing required field(s): ${missing.join(', ')}.`, lineNo);
    }
  }
};

const validatePreludeAndPrUrls = (
  lines: readonly string[],
  isContainer: readonly boolean[],
  options: WorkLogValidationOptions,
  adaptiveExempt: boolean,
  out: WorkLogViolation[],
): void => {
  if (options.requireRunningPrelude && !adaptiveExempt) {
    const findLine = (re: RegExp): number => lines.findIndex((l, i) => !isContainer[i] && re.test(l.trim()));
    const r = findLine(/^\*\*Running:\*\*\s+\S/);
    const w = findLine(/^\*\*Why:\*\*\s+\S/);
    const n = findLine(/^\*\*Next:\*\*\s+\S/);
    if (r === -1 || w === -1 || n === -1 || !(r < w && w < n)) {
      pushViolation(out, 'MISSING_RUNNING_PRELUDE', 'Visible output must include a non-empty **Running:** / **Why:** / **Next:** prelude in order.');
    }
  }

  for (const rawUrl of options.expectedPrUrls ?? []) {
    const url = rawUrl.trim();
    if (url.length === 0) continue;

    const isFlushLeft = lines.some((line, i) => {
      if (isContainer[i] || /^\s/.test(line) || /^(?:[-*] |>|\|)/.test(line)) return false;
      return line.startsWith(url) || (/^\[[^\]]+\]\([^)]+\)/.test(line) && line.includes(`](${url})`));
    });
    if (isFlushLeft) continue;

    const foundIdx = lines.findIndex((line) => line.includes(url));
    if (foundIdx === -1) pushViolation(out, 'MISSING_PR_URL', `Expected PR URL "${url}" was omitted from visible output.`);
    else pushViolation(out, 'PR_URL_NOT_FLUSH_LEFT', `Expected PR URL "${url}" must appear flush-left outside containers/lists.`, foundIdx + 1);
  }
};

/** Validates visible agent work-log markdown against `#176` and `#282` formatting invariants. */
export const validateVisibleWorkLog = (markdown: string, options: WorkLogValidationOptions = {}): WorkLogValidationResult => {
  const mode: WorkLogValidationMode = options.mode ?? 'strict';
  const lines = markdown.split(/\r?\n/);
  const violations: WorkLogViolation[] = [];
  const isContainer = classifyAndScanContainers(lines, violations);
  const adaptiveExempt = mode === 'adaptive' && shouldExemptAdaptiveShortOrChecklist(lines, isContainer);

  validateRunningScriptProvenance(lines, isContainer, violations);
  validatePreludeAndPrUrls(lines, isContainer, options, adaptiveExempt, violations);
  validateCheckpoints(lines, isContainer, options.requireCheckpoint === true && !adaptiveExempt, violations);

  return { schemaVersion: '1.0', ok: violations.length === 0, violations };
};
