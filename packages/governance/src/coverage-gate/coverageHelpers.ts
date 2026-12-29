import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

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
): { status: number | null; stdout: string; stderr: string } => {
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
