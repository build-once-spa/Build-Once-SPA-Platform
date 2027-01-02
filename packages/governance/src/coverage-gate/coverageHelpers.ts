import { spawn, spawnSync } from 'node:child_process';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import fs from 'node:fs';
import path from 'node:path';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';

/** Result returned by a sync or async Node coverage command runner. */
export interface CoverageCommandResult {
  readonly status: number | null;
  readonly stdout: string;
  readonly stderr: string;
}

/** Parsed coverage totals extracted from Node's native test runner coverage table. */
export interface ParsedCoverageTotals {
  readonly linesPct: number;
  readonly branchesPct: number;
  readonly funcsPct: number;
}

const collectDirsRecursive = (base: string, out: string[]): void => {
  out.push(base);
  for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
    if (entry.isDirectory() && entry.name !== 'node_modules' && entry.name !== '.git') {
      collectDirsRecursive(path.join(base, entry.name), out);
    }
  }
};

/** Expands `*` and recursive `**` path globs relative to `cwd` into sorted file paths. */
export const expandSimpleGlob = (pattern: string, cwd: string): string[] => {
  if (!pattern.includes('*')) {
    return fs.existsSync(path.resolve(cwd, pattern)) ? [pattern] : [];
  }

  const parts = pattern.split('/');
  let matches = [cwd];

  for (const part of parts) {
    const next: string[] = [];

    for (const base of matches) {
      if (!fs.existsSync(base) || !fs.statSync(base).isDirectory()) continue;

      if (part === '**') {
        collectDirsRecursive(base, next);
        continue;
      }

      if (!part.includes('*')) {
        const candidate = path.join(base, part);
        if (fs.existsSync(candidate)) next.push(candidate);
        continue;
      }

      const re = new RegExp(`^${part.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
      for (const entry of fs.readdirSync(base)) {
        if (re.test(entry)) next.push(path.join(base, entry));
      }
    }

    matches = [...new Set(next)];
  }

  return [...new Set(matches)]
    .filter((p) => fs.statSync(p).isFile())
    .map((p) => path.relative(cwd, p).replace(/\\/g, '/'))
    .sort();
};

/** Extracts `all files` coverage percentages from Node native test output. */
export const parseCoverageTotals = (output: string): ParsedCoverageTotals | null => {
  const match = output.match(/all files\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)\s*\|\s*([\d.]+)/);
  if (!match || !match[1] || !match[2] || !match[3]) return null;

  return {
    linesPct: Number.parseFloat(match[1]),
    branchesPct: Number.parseFloat(match[2]),
    funcsPct: Number.parseFloat(match[3]),
  };
};

/** Default synchronous Node coverage command runner. */
export const defaultCoverageRunner = (
  nodeArgs: readonly string[],
  cwd: string,
): CoverageCommandResult => {
  const proc = spawnSync(process.execPath, [...nodeArgs], {
    cwd,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });

  return {
    status: proc.status,
    stdout: proc.stdout ?? '',
    stderr: proc.stderr ?? '',
  };
};

/** Default asynchronous Node coverage command runner for parallel worker pools. */
export const defaultAsyncCoverageRunner = (
  nodeArgs: readonly string[],
  cwd: string,
  env?: NodeJS.ProcessEnv,
): Promise<CoverageCommandResult> => {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [...nodeArgs], {
      cwd,
      ...(env ? { env } : {}),
      stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.PIPE],
    });
    const stdoutChunks: string[] = [];
    const stderrChunks: string[] = [];

    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => stdoutChunks.push(chunk));
    child.stderr.on('data', (chunk: string) => stderrChunks.push(chunk));

    child.on('error', (err) => resolve({
      status: 1,
      stdout: stdoutChunks.join(''),
      stderr: `${stderrChunks.join('')}\n${err.message}`,
    }));
    child.on('close', (code) => resolve({
      status: code,
      stdout: stdoutChunks.join(''),
      stderr: stderrChunks.join(''),
    }));
  });
};

/** Partitions expanded test files into stateless pooled tests and process-isolated tests. */
export const partitionTestFiles = (
  expandedTests: readonly string[],
  isolatedPatterns: readonly string[],
  cwd: string,
): { readonly stateless: readonly string[]; readonly isolated: readonly string[] } => {
  if (isolatedPatterns.length === 0) {
    return { stateless: expandedTests, isolated: [] };
  }

  const expandedIsolated = new Set(isolatedPatterns.flatMap((pattern) => expandSimpleGlob(pattern, cwd)));
  const stateless: string[] = [];
  const isolated: string[] = [];

  for (const testFile of expandedTests) {
    if (expandedIsolated.has(testFile) || matchesGlobPatterns(testFile, isolatedPatterns)) {
      isolated.push(testFile);
    } else {
      stateless.push(testFile);
    }
  }

  return { stateless, isolated };
};
