import { DTS_EXTENSION } from '@build-once-spa/contracts/projectFiles';
import path from 'node:path';
import type {
  ChangedLineAddition,
  ChangedLinesTypeGateOptions,
  ChangedLinesTypeGateReport,
} from './types.ts';

const CHANGED_LINES_GATE_SCHEMA_VERSION = '1.0' as const;

const EXPLICIT_ANY_RE = /\b:\s*any\b|\bas\s+any\b|<any>/;
const TS_SUPPRESS_RE = /@ts-(?:ignore|expect-error|nocheck)\b/;
const UNSAFE_ASSERT_RE = /\bas\s+unknown\s+as\b|JSON\.parse\([^)]*\)\s+as\s+/;
const TICKET_REF_RE = /#\d+/;
const HANDLER_FILE_RE = /(?:^|\/)(?:controllers|handlers)\/[^/]+\.ts$|(?:Controller|Handler)\.ts$/;
const SCHEMA_GUARD_RE = /\b(?:validate|parse|assert|isRecord|zod|schema)\w*\b/i;

const parseUnifiedDiffAdditions = (diffText: string): ChangedLineAddition[] => {
  const additions: ChangedLineAddition[] = [];
  let currentFile = '';
  let newLine = 0;
  let prevText = '';

  for (const rawLine of diffText.split('\n')) {
    if (rawLine.startsWith('+++ b/')) {
      currentFile = rawLine.slice(6).trim();
      prevText = '';
      continue;
    }

    const hunkMatch = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(rawLine);
    if (hunkMatch) {
      newLine = Number(hunkMatch[1] ?? '1');
      prevText = '';
      continue;
    }

    if (!currentFile || rawLine.startsWith('---')) continue;

    if (rawLine.startsWith('+')) {
      const text = rawLine.slice(1);
      additions.push({
        file: currentFile,
        line: newLine,
        text,
        prevText,
      });
      prevText = text;
      newLine += 1;
    } else if (!rawLine.startsWith('-')) {
      prevText = rawLine.startsWith(' ') ? rawLine.slice(1) : rawLine;
      newLine += 1;
    }
  }
  return additions;
};

const isTestPath = (relPath: string): boolean => {
  return relPath.includes('__tests__/') || /\.(?:test|spec)\.[^/]+$/.test(relPath);
};

/** Evaluates changed-line type safety, handler schema validation, and >=60% test-coupled ratio. */
export const evaluateChangedLinesTypeGate = (
  options: ChangedLinesTypeGateOptions,
): ChangedLinesTypeGateReport => {
  const additions = options.additions ?? (options.diffText ? parseUnifiedDiffAdditions(options.diffText) : []);
  const changedSet = new Set<string>(options.changedFiles ?? additions.map((a) => a.file));
  const violations: string[] = [];

  for (const add of additions) {
    if (!/\.(?:ts|tsx|mts)$/.test(add.file) || add.file.endsWith(DTS_EXTENSION) || isTestPath(add.file)) continue;
    const hasTicket = TICKET_REF_RE.test(add.text) || TICKET_REF_RE.test(add.prevText ?? '');

    if (EXPLICIT_ANY_RE.test(add.text) && !hasTicket) {
      violations.push(`${add.file}:${add.line}: new explicit \`any\` requires ticket annotation (RFC-001-TS-NO-ANY)`);
    }
    if (TS_SUPPRESS_RE.test(add.text) && !hasTicket) {
      violations.push(`${add.file}:${add.line}: new @ts-* suppression requires ticket annotation`);
    }
    if (UNSAFE_ASSERT_RE.test(add.text)) {
      violations.push(`${add.file}:${add.line}: unsafe double-cast or untyped JSON.parse assertion`);
    }
  }

  for (const [file, content] of Object.entries(options.fileContents ?? {})) {
    if (HANDLER_FILE_RE.test(file) && !isTestPath(file) && !SCHEMA_GUARD_RE.test(content)) {
      violations.push(`${file}:1: handler/controller file missing schema/input validation guard`);
    }
  }

  const sourceFiles = [...changedSet]
    .filter((f) => /\.(?:ts|tsx|mts)$/.test(f) && !f.endsWith(DTS_EXTENSION) && !isTestPath(f) && path.basename(f) !== 'types.ts')
    .sort();
  const testPool = new Set([...(options.existingTestFiles ?? []), ...[...changedSet].filter(isTestPath)]);

  let coupled = 0;
  for (const src of sourceFiles) {
    const dir = path.posix.dirname(src);
    const stem = path.posix.basename(src).replace(/\.(?:ts|tsx|mts)$/, '');
    const expected = `${dir}/__tests__/${stem}.test.ts`;
    if (testPool.has(expected)) coupled += 1;
  }

  const minRatio = options.minTestCoupledRatio ?? 0.6;
  const testCoupledRatio = sourceFiles.length === 0 ? 1 : Number((coupled / sourceFiles.length).toFixed(2));
  if (sourceFiles.length > 0 && testCoupledRatio < minRatio) {
    violations.push(`changed-lines:1: test-coupled ratio ${testCoupledRatio} is below ${minRatio} target`);
  }

  const ok = violations.length === 0;
  return {
    schemaVersion: CHANGED_LINES_GATE_SCHEMA_VERSION,
    ok,
    exitCode: ok ? 0 : 1,
    checkedFiles: [...changedSet].sort(),
    testCoupledRatio,
    violations,
  };
};
