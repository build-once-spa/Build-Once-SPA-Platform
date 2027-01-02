import type { WorkLogViolation } from './workLogValidator.ts';

const FENCE_RE = /^\s*(```+|~~~+)(.*)$/;
const URL_RE = /https?:\/\/[^\s)>\]]+/i;
const TOKEN_RE =
  /(?:gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{16,}|sk-[A-Za-z0-9_-]{16,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{20,}|Bearer\s+[A-Za-z0-9._~+/-]{8,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;
const SHELL_CMD_RE =
  /^(?:\$\s+\S|(?:npm|npx|pnpm|yarn|node|git|gh|curl|wget|cd|rm|cp|mv|mkdir|chmod|export|docker|aws|python3?|pip3?|brew|make)\s+\S)/;
const SHELL_FENCE_LANGS = new Set(['bash', 'sh', 'zsh', 'shell', 'console']);
const INLINE_HEREDOC_RE = /<<-?\s*(?:'[^'\s]+'|"[^"\s]+"|[A-Za-z_][A-Za-z0-9_]*)/;
const SCRIPT_EXEC_RE =
  /(?:\b(?:python3?|bash|sh|zsh|node|tsx|ts-node|ruby|perl)\s+(?:-[^\s]+\s+)*(?!-)[^\s]+\.(?:py|sh|bash|zsh|ts|mts|cts|js|mjs|cjs|rb|pl)\b|(?:^|[\s`])(?:\.{0,2}\/|\/|~\/)?[A-Za-z0-9._/-]+\.(?:py|sh|bash|zsh|ts|mts|cts|js|mjs|cjs)\b|\b(?:running|executing|ran|executed)\s+(?:a\s+|the\s+)?script\b)/i;
const CLICKABLE_FILE_LINK_RE = /\[[^\]]+\]\(file:\/\/[^)\s]+\)/i;
const NATIVE_CHECKLIST_RE = /^[-*]\s+\[[ xX]\]\s+\S/;

const pushViolation = (out: WorkLogViolation[], code: WorkLogViolation['code'], message: string, line?: number): void => {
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

/** Classifies container lines (fences, tables, blockquotes) and scans them for disallowed URLs, commands, and tokens. */
export const classifyAndScanContainers = (lines: readonly string[], out: WorkLogViolation[]): readonly boolean[] => {
  const isContainer = new Array<boolean>(lines.length).fill(false);
  let fenceChar = '';
  let shellFence = false;

  for (const [i, line] of lines.entries()) {
    const fence = FENCE_RE.exec(line);
    if (fence) {
      isContainer[i] = true;
      const marker = fence[1] ?? '';
      const info = (fence[2] ?? '').trim().toLowerCase();

      if (fenceChar === '') {
        fenceChar = marker[0] ?? '';
        shellFence = SHELL_FENCE_LANGS.has(info);
      }
      else if (marker.startsWith(fenceChar) && info === '') {
        fenceChar = '';
        shellFence = false;
      }
      continue;
    }

    if (fenceChar !== '') {
      isContainer[i] = true;
      scanContainerLine(line, i + 1, 'code block', out, shellFence);
    }
    else if (/^\s*\|/.test(line)) {
      isContainer[i] = true;
      scanContainerLine(line, i + 1, 'table', out, false);
    }
    else if (/^\s*>/.test(line)) {
      isContainer[i] = true;
      scanContainerLine(line.replace(/^\s*(?:>\s*)+/, ''), i + 1, 'blockquote', out, false);
    }
  }

  return isContainer;
};

/** Returns true when `mode: 'adaptive'` should exempt short single-turn replies or native checklists from checkpoint requirements. */
export const shouldExemptAdaptiveShortOrChecklist = (lines: readonly string[], isContainer: readonly boolean[]): boolean => {
  let nonEmptyCount = 0;
  let totalChars = 0;
  let runningCount = 0;
  let headingCount = 0;
  let hasNativeChecklist = false;

  for (const [i, raw] of lines.entries()) {
    if (isContainer[i]) continue;
    const trimmed = raw.trim();
    if (trimmed.length === 0) continue;

    nonEmptyCount += 1;
    totalChars += trimmed.length;
    if (/^\*\*Running:\*\*/.test(trimmed)) runningCount += 1;
    if (/^###\s+/.test(trimmed)) headingCount += 1;
    if (NATIVE_CHECKLIST_RE.test(trimmed)) hasNativeChecklist = true;
  }

  if (hasNativeChecklist && headingCount === 0) return true;
  return nonEmptyCount <= 12 && totalChars <= 800 && runningCount <= 1 && headingCount === 0;
};

/** Flags inline heredocs and missing clickable `file://` script provenance links inside `**Running:**` lines. */
export const validateRunningScriptProvenance = (lines: readonly string[], isContainer: readonly boolean[], out: WorkLogViolation[]): void => {
  for (const [i, raw] of lines.entries()) {
    if (isContainer[i]) continue;
    const trimmed = raw.trim();
    if (!/^\*\*Running:\*\*/.test(trimmed)) continue;

    if (INLINE_HEREDOC_RE.test(trimmed)) {
      pushViolation(out, 'INLINE_HEREDOC_IN_RUNNING', 'Inline heredoc detected in **Running:**; persist a reviewable script file and link it via file:// instead.', i + 1);
    }

    if (!SCRIPT_EXEC_RE.test(trimmed)) continue;
    let end = Math.min(lines.length, i + 7);
    for (let j = i + 1; j < lines.length; j += 1) {
      if (!isContainer[j] && (lines[j] ?? '').trim() === '---') {
        end = j;
        break;
      }
    }

    const windowHasLink = lines.slice(i, end).some((line, off) => !isContainer[i + off] && CLICKABLE_FILE_LINK_RE.test(line));
    if (!windowHasLink) {
      pushViolation(out, 'MISSING_SCRIPT_PROVENANCE_LINK', 'Script execution in **Running:** must include a clickable [name](file://...) script provenance link.', i + 1);
    }
  }
};
