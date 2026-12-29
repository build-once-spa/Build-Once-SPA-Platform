/** Machine-readable violation code emitted by `validateVisibleWorkLog` (`#282`). */
export type WorkLogViolationCode =
  | 'MISSING_RUNNING_PRELUDE' | 'MISSING_CHECKPOINT' | 'BROKEN_CHECKPOINT_FORMAT'
  | 'MISSING_PR_URL' | 'PR_URL_NOT_FLUSH_LEFT'
  | 'URL_IN_CONTAINER' | 'COMMAND_IN_CONTAINER' | 'TOKEN_IN_CONTAINER';

/** Single visible work-log format violation discovered during validation. */
export interface WorkLogViolation {
  readonly code: WorkLogViolationCode;
  readonly message: string;
  readonly line?: number;
}

/** Optional enforcement controls for `validateVisibleWorkLog`. */
export interface WorkLogValidationOptions {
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

const FENCE_RE = /^\s*(```+|~~~+)(.*)$/;
const URL_RE = /https?:\/\/[^\s)>\]]+/i;
const TOKEN_RE =
  /(?:gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{16,}|sk-[A-Za-z0-9_-]{16,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{20,}|Bearer\s+[A-Za-z0-9._~+/-]{8,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
const SHELL_CMD_RE =
  /^(?:\$\s+\S|(?:npm|npx|pnpm|yarn|node|git|gh|curl|wget|cd|rm|cp|mv|mkdir|chmod|export|docker|aws|python3?|pip3?|brew|make)\s+\S)/;
const SHELL_FENCE_LANGS = new Set(['bash', 'sh', 'zsh', 'shell', 'console']);
const CHECKPOINT_FIELDS = [
  ['**Running:**', /^\*\*Running:\*\*\s+\S/],
  ['**Why:**', /^\*\*Why:\*\*\s+\S/],
  ['**Result/evidence:**', /^\*\*Result\/evidence:\*\*\s+\S/],
  ['**Next:**', /^\*\*Next:\*\*\s+\S/],
] as const;

const pushViolation = (out: WorkLogViolation[], code: WorkLogViolationCode, message: string, line?: number): void => {
  out.push({ code, message, ...(line === undefined ? {} : { line }) });
};

const scanContainerLine = (text: string, lineNo: number, box: string, out: WorkLogViolation[], shellFence: boolean): void => {
  if (URL_RE.test(text)) pushViolation(out, 'URL_IN_CONTAINER', `Raw URL inside ${box}; place links flush-left instead.`, lineNo);
  if (TOKEN_RE.test(text)) pushViolation(out, 'TOKEN_IN_CONTAINER', `Secret or auth token detected inside ${box}.`, lineNo);
  const segs = box === 'table' ? text.split('|').map((s) => s.trim().replace(/^`+|`+$/g, '')).filter(Boolean) : [text.trim().replace(/^`+|`+$/g, '')];
  if (segs.some((s) => SHELL_CMD_RE.test(s)) || (shellFence && text.trim().length > 0 && !text.trim().startsWith('#'))) {
    pushViolation(out, 'COMMAND_IN_CONTAINER', `Shell command inside ${box}; keep commands out of tables/quotes/boxes.`, lineNo);
  }
};

const classifyAndScanContainers = (lines: readonly string[], out: WorkLogViolation[]): readonly boolean[] => {
  const isContainer = new Array<boolean>(lines.length).fill(false);
  let fenceChar = '';
  let shellFence = false;

  for (const [i, line] of lines.entries()) {
    const fence = FENCE_RE.exec(line);
    if (fence) {
      isContainer[i] = true;
      const marker = fence[1] ?? '';
      const info = (fence[2] ?? '').trim().toLowerCase();
      if (fenceChar === '') { fenceChar = marker[0] ?? ''; shellFence = SHELL_FENCE_LANGS.has(info); }
      else if (marker.startsWith(fenceChar) && info === '') { fenceChar = ''; shellFence = false; }
      continue;
    }

    if (fenceChar !== '') { isContainer[i] = true; scanContainerLine(line, i + 1, 'code block', out, shellFence); }
    else if (/^\s*\|/.test(line)) { isContainer[i] = true; scanContainerLine(line, i + 1, 'table', out, false); }
    else if (/^\s*>/.test(line)) { isContainer[i] = true; scanContainerLine(line.replace(/^\s*(?:>\s*)+/, ''), i + 1, 'blockquote', out, false); }
  }

  return isContainer;
};

const validateCheckpoints = (lines: readonly string[], isContainer: readonly boolean[], required: boolean, out: WorkLogViolation[]): void => {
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

const validatePreludeAndPrUrls = (lines: readonly string[], isContainer: readonly boolean[], options: WorkLogValidationOptions, out: WorkLogViolation[]): void => {
  if (options.requireRunningPrelude) {
    const findLine = (re: RegExp): number => lines.findIndex((l, i) => !isContainer[i] && re.test(l.trim()));
    const [r, w, n] = [findLine(/^\*\*Running:\*\*\s+\S/), findLine(/^\*\*Why:\*\*\s+\S/), findLine(/^\*\*Next:\*\*\s+\S/)];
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
    if (!isFlushLeft) {
      const foundIdx = lines.findIndex((line) => line.includes(url));
      if (foundIdx === -1) pushViolation(out, 'MISSING_PR_URL', `Expected PR URL "${url}" was omitted from visible output.`);
      else pushViolation(out, 'PR_URL_NOT_FLUSH_LEFT', `Expected PR URL "${url}" must appear flush-left outside containers/lists.`, foundIdx + 1);
    }
  }
};

/** Validates visible agent work-log markdown against `#176` and `#282` formatting invariants. */
export const validateVisibleWorkLog = (markdown: string, options: WorkLogValidationOptions = {}): WorkLogValidationResult => {
  const lines = markdown.split(/\r?\n/);
  const violations: WorkLogViolation[] = [];
  const isContainer = classifyAndScanContainers(lines, violations);
  validatePreludeAndPrUrls(lines, isContainer, options, violations);
  validateCheckpoints(lines, isContainer, options.requireCheckpoint === true, violations);
  return { schemaVersion: '1.0', ok: violations.length === 0, violations };
};
