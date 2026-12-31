import type { ChangesetFinding } from '../changeset/types.ts';

const FENCE_OPEN_RE = /^ {0,3}(`{3,})/;

/** Strips fenced code blocks (```` ```...``` ````) from Markdown text line-by-line. */
const stripFencedCodeBlocks = (markdown: string): string => {
  const lines = markdown.split(/\r?\n/);
  const kept: string[] = [];
  let activeFenceLength = 0;

  for (const line of lines) {
    if (activeFenceLength > 0) {
      const closeMatch = FENCE_OPEN_RE.exec(line);
      if (
        closeMatch
        && closeMatch[1]
        && closeMatch[1].length >= activeFenceLength
        && line.slice(closeMatch[0].length).trim() === ''
      ) {
        activeFenceLength = 0;
      }
      continue;
    }

    const openMatch = FENCE_OPEN_RE.exec(line);
    if (openMatch && openMatch[1]) {
      activeFenceLength = openMatch[1].length;
      continue;
    }

    kept.push(line);
  }

  return kept.join('\n');
};

/** Strips inline Markdown backtick spans (e.g. `` `...` `` or ```` ``...`` ````). */
const stripInlineBacktickSpans = (text: string): string => {
  let result = '';
  let i = 0;

  while (i < text.length) {
    if (text[i] !== '`') {
      result += text[i];
      i += 1;
      continue;
    }

    let tickCount = 0;
    while (i + tickCount < text.length && text[i + tickCount] === '`') {
      tickCount += 1;
    }

    let searchIndex = i + tickCount;
    let closingIndex = -1;

    while (searchIndex < text.length) {
      if (text[searchIndex] !== '`') {
        searchIndex += 1;
        continue;
      }

      let runLength = 0;
      while (searchIndex + runLength < text.length && text[searchIndex + runLength] === '`') {
        runLength += 1;
      }

      if (runLength === tickCount) {
        closingIndex = searchIndex + runLength;
        break;
      }

      searchIndex += runLength;
    }

    if (closingIndex !== -1) {
      result += ' ';
      i = closingIndex;
    } else {
      result += text.slice(i, i + tickCount);
      i += tickCount;
    }
  }

  return result;
};

/**
 * Detects literal `\n` escape sequences in PR bodies outside fenced code blocks
 * and inline backtick spans, failing closed so authors use `--body-file`.
 */
export const detectEscapedNewlinesInPrBody = (body: string): ChangesetFinding[] => {
  const withoutFences = stripFencedCodeBlocks(body);
  const withoutCode = stripInlineBacktickSpans(withoutFences);

  if (!withoutCode.includes('\\n')) {
    return [];
  }

  return [
    {
      code: 'ESCAPED_NEWLINE_IN_PR_BODY',
      severity: 'error',
      message:
        'PR body contains literal escaped newline ("\\n") outside code blocks/spans. Use `gh pr create --body-file <file>` or `gh pr edit --body-file <file>` instead of inline double-quoted `--body "...\\n..."`.',
    },
  ];
};
