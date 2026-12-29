import fs from 'node:fs';
import type { ParsedCoverageTotals } from './coverageHelpers.ts';
import { collectScriptsByFile, type V8CoverageRange, type V8ScriptCoverage } from './v8CoverageParser.ts';

interface NonEmptyLineSpan {
  readonly index: number;
  readonly trimStart: number;
}

interface FileCoverageCounts {
  readonly linesTotal: number;
  readonly linesCovered: number;
  readonly branchesTotal: number;
  readonly branchesCovered: number;
  readonly funcsTotal: number;
  readonly funcsCovered: number;
}

interface AggregateV8CoverageOptions {
  readonly v8CoverageDir: string;
  readonly cwd: string;
  readonly includes?: readonly string[];
  readonly excludes?: readonly string[];
}

const collectNonEmptyLines = (source: string): NonEmptyLineSpan[] => {
  const lines: NonEmptyLineSpan[] = [];
  let offset = 0;
  let lineIndex = 0;

  for (const rawLine of source.split('\n')) {
    if (rawLine.trim().length > 0) {
      const leadingSpaces = rawLine.length - rawLine.trimStart().length;
      lines.push({ index: lineIndex, trimStart: offset + leadingSpaces });
    }
    offset += rawLine.length + 1;
    lineIndex += 1;
  }

  return lines;
};

const computeFileCounts = (absPath: string, scripts: readonly V8ScriptCoverage[]): FileCoverageCounts | null => {
  if (!fs.existsSync(absPath)) return null;

  const lines = collectNonEmptyLines(fs.readFileSync(absPath, 'utf8'));
  const funcMax = new Map<string, number>();
  const branchSpans = new Map<string, { readonly startOffset: number; readonly endOffset: number }>();
  const scriptRangesList: Array<readonly V8CoverageRange[]> = [];
  const coveredLines = new Set<number>();

  for (const script of scripts) {
    const allRanges: V8CoverageRange[] = [];
    for (const fn of script.functions) {
      const root = fn.ranges[0];
      if (!root) continue;

      if (!(fn.functionName === '' && root.startOffset === 0)) {
        const key = `${root.startOffset}:${root.endOffset}`;
        funcMax.set(key, Math.max(funcMax.get(key) ?? 0, root.count));
      }

      for (const range of fn.ranges) {
        allRanges.push(range);
        if (fn.isBlockCoverage === false) continue;
        const bKey = `${range.startOffset}:${range.endOffset}`;
        if (!branchSpans.has(bKey)) branchSpans.set(bKey, { startOffset: range.startOffset, endOffset: range.endOffset });
      }
    }

    allRanges.sort((a, b) => (a.endOffset - a.startOffset) - (b.endOffset - b.startOffset));
    scriptRangesList.push(allRanges);

    for (const line of lines) {
      const hit = allRanges.find((r) => r.startOffset <= line.trimStart && line.trimStart < r.endOffset);
      if (hit && hit.count > 0) coveredLines.add(line.index);
    }
  }

  let branchesCovered = 0;
  for (const span of branchSpans.values()) {
    const covered = scriptRangesList.some((ranges) => {
      const hit = ranges.find((r) => r.startOffset <= span.startOffset && span.endOffset <= r.endOffset);
      return Boolean(hit && hit.count > 0);
    });
    if (covered) branchesCovered += 1;
  }

  let funcsCovered = 0;
  for (const count of funcMax.values()) {
    if (count > 0) funcsCovered += 1;
  }

  return {
    linesTotal: lines.length, linesCovered: coveredLines.size,
    branchesTotal: branchSpans.size, branchesCovered,
    funcsTotal: funcMax.size, funcsCovered,
  };
};

const toPct = (covered: number, total: number): number => {
  return total === 0 ? 100 : Number(((covered / total) * 100).toFixed(2));
};

/** Aggregates raw `NODE_V8_COVERAGE` JSON files across workers into unified `all files` totals. */
export const aggregateV8Coverage = (options: AggregateV8CoverageOptions): ParsedCoverageTotals | null => {
  const byFile = collectScriptsByFile(options.v8CoverageDir, options.cwd, options.includes ?? [], options.excludes ?? []);
  if (byFile.size === 0) return null;

  let linesTotal = 0;
  let linesCovered = 0;
  let branchesTotal = 0;

  let branchesCovered = 0;
  let funcsTotal = 0;
  let funcsCovered = 0;

  for (const [absPath, scripts] of byFile.entries()) {
    const counts = computeFileCounts(absPath, scripts);
    if (!counts) continue;

    linesTotal += counts.linesTotal;
    linesCovered += counts.linesCovered;
    branchesTotal += counts.branchesTotal;

    branchesCovered += counts.branchesCovered;
    funcsTotal += counts.funcsTotal;
    funcsCovered += counts.funcsCovered;
  }

  if (linesTotal === 0 && branchesTotal === 0 && funcsTotal === 0) return null;

  return {
    linesPct: toPct(linesCovered, linesTotal),
    branchesPct: toPct(branchesCovered, branchesTotal),
    funcsPct: toPct(funcsCovered, funcsTotal),
  };
};
