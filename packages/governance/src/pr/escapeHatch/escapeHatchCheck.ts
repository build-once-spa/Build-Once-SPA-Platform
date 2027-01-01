import fs from 'node:fs';
import path from 'node:path';
import type { ChangesetFinding, ChangesetInput } from '#changeset/types.ts';

const ESCAPE_HATCH_KEY_RE = /\b(allowedCastFiles|allowedDirs)\b/;
const INLINE_JUSTIFICATION_RE = /^\s*(?:[-*]\s*)?Escape Hatch Justification\s*:\s*\S+/mi;
const SECTION_JUSTIFICATION_RE = /^##\s+Escape Hatch Justification\b[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/mi;

const hasEscapeHatchJustification = (body: string): boolean => {
  if (INLINE_JUSTIFICATION_RE.test(body)) return true;
  const match = SECTION_JUSTIFICATION_RE.exec(body);
  if (!match) return false;
  const content = (match[1] ?? '').trim();
  return content.length > 0 && !content.startsWith('<!--');
};

const collectAddedLineNumbers = (patch: string): number[] => {
  const lineNums: number[] = [];
  let currentLine = 0;

  for (const line of patch.split('\n')) {
    const hunk = /^@@\s+-\d+(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@/.exec(line);
    if (hunk?.[1]) {
      currentLine = Number(hunk[1]);
      continue;
    }

    if (line.startsWith('+++') || line.startsWith('---')) continue;
    if (line.startsWith('+')) {
      lineNums.push(currentLine);
      currentLine += 1;
    } else if (!line.startsWith('-')) {
      currentLine += 1;
    }
  }

  return lineNums;
};

const findEscapeHatchBlockLines = (fileText: string): Set<number> => {
  const lines = fileText.split('\n');
  const blocked = new Set<number>();
  let inBlock = false;
  let bracketDepth = 0;

  for (let idx = 0; idx < lines.length; idx += 1) {
    const line = lines[idx] ?? '';
    if (!inBlock && ESCAPE_HATCH_KEY_RE.test(line)) {
      inBlock = true;
      bracketDepth = 0;
    }
    if (inBlock) {
      blocked.add(idx + 1);
      for (const ch of line) {
        if (ch === '[') bracketDepth += 1;
        if (ch === ']') bracketDepth -= 1;
      }
      if (bracketDepth <= 0 && line.includes(']')) inBlock = false;
    }
  }

  return blocked;
};

const touchesEscapeHatch = (patch: string, rootDir: string | undefined, relPath: string): boolean => {
  for (const line of patch.split('\n')) {
    if (line.startsWith('+') && !line.startsWith('+++') && ESCAPE_HATCH_KEY_RE.test(line)) {
      return true;
    }
  }

  if (!rootDir) return false;
  const fullPath = path.join(rootDir, relPath);
  if (!fs.existsSync(fullPath)) return false;

  const blockLines = findEscapeHatchBlockLines(fs.readFileSync(fullPath, 'utf8'));
  return collectAddedLineNumbers(patch).some((lineNum) => blockLines.has(lineNum));
};

/** Flags additions to `allowedCastFiles` or `allowedDirs` in `build-once-spa.config.ts` without PR body justification. */
export const checkEscapeHatchAdditions = (input: ChangesetInput): ChangesetFinding[] => {
  const changed = input.changedFiles ?? [];
  const configDiffs = changed.filter(
    (f) => f.path === 'build-once-spa.config.ts' || f.path.endsWith('/build-once-spa.config.ts'),
  );
  if (configDiffs.length === 0) return [];

  const flagged = configDiffs.some(
    (f) => typeof f.patch === 'string' && touchesEscapeHatch(f.patch, input.rootDir, f.path),
  );
  if (!flagged || hasEscapeHatchJustification(input.body)) return [];

  return [{
    code: 'UNJUSTIFIED_ESCAPE_HATCH',
    severity: 'error',
    message: 'Adding `allowedCastFiles` or `allowedDirs` in `build-once-spa.config.ts` requires an explicit `## Escape Hatch Justification` section or `Escape Hatch Justification: <reason>` note in the PR body.',
  }];
};
