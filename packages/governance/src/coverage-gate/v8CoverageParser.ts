import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';

/** Single V8 execution range within a function. */
export interface V8CoverageRange {
  readonly startOffset: number;
  readonly endOffset: number;
  readonly count: number;
}

/** Single V8 function coverage entry. */
interface V8FunctionCoverage {
  readonly functionName: string;
  readonly ranges: readonly V8CoverageRange[];
  readonly isBlockCoverage?: boolean;
}

/** Single V8 script coverage entry from `NODE_V8_COVERAGE`. */
export interface V8ScriptCoverage {
  readonly url: string;
  readonly functions: readonly V8FunctionCoverage[];
}

const isRecord = (val: unknown): val is Record<string, unknown> => {
  return typeof val === 'object' && val !== null;
};

const isRange = (val: unknown): val is V8CoverageRange => {
  if (!isRecord(val)) return false;
  return typeof val['startOffset'] === 'number' && typeof val['endOffset'] === 'number' && typeof val['count'] === 'number';
};

const isFunctionCoverage = (val: unknown): val is V8FunctionCoverage => {
  if (!isRecord(val)) return false;
  if (typeof val['functionName'] !== 'string' || !Array.isArray(val['ranges'])) return false;
  return val['ranges'].every(isRange);
};

const isScriptCoverage = (val: unknown): val is V8ScriptCoverage => {
  if (!isRecord(val)) return false;
  if (typeof val['url'] !== 'string' || !Array.isArray(val['functions'])) return false;
  return val['functions'].every(isFunctionCoverage);
};

const isIncludedFile = (relPath: string, includes: readonly string[], excludes: readonly string[]): boolean => {
  if (relPath.startsWith('..') || path.isAbsolute(relPath) || relPath.includes('node_modules/')) return false;
  if (includes.length > 0 && !matchesGlobPatterns(relPath, includes)) return false;
  if (excludes.length > 0 && matchesGlobPatterns(relPath, excludes)) return false;
  return true;
};

/** Reads and filters V8 script coverage entries from `NODE_V8_COVERAGE` JSON files. */
export const collectScriptsByFile = (
  v8CoverageDir: string,
  cwd: string,
  includes: readonly string[],
  excludes: readonly string[],
): Map<string, readonly V8ScriptCoverage[]> => {
  const byFile = new Map<string, V8ScriptCoverage[]>();
  if (!fs.existsSync(v8CoverageDir)) return byFile;

  const resolvedCwd = fs.existsSync(cwd) ? fs.realpathSync(cwd) : path.resolve(cwd);

  for (const entry of fs.readdirSync(v8CoverageDir)) {
    if (!entry.endsWith('.json')) continue;

    const parsed: unknown = JSON.parse(fs.readFileSync(path.join(v8CoverageDir, entry), 'utf8'));
    if (!isRecord(parsed) || !Array.isArray(parsed['result'])) continue;

    for (const script of parsed['result']) {
      if (!isScriptCoverage(script) || !script.url.startsWith('file://')) continue;

      const rawAbsPath = fileURLToPath(script.url);
      const absPath = fs.existsSync(rawAbsPath) ? fs.realpathSync(rawAbsPath) : rawAbsPath;
      const relPath = path.relative(resolvedCwd, absPath).replace(/\\/g, '/');
      if (!isIncludedFile(relPath, includes, excludes)) continue;

      const list = byFile.get(absPath) ?? [];
      list.push(script);
      byFile.set(absPath, list);
    }
  }

  return byFile;
};
