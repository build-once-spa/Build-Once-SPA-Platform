import { execFileSync } from 'node:child_process';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import path from 'node:path';
import type { EncapsulationCheckScope } from '#config/types/encapsulationPolicy.ts';
import { ENCAPSULATION_SCOPES } from './constants.ts';

const runGitLines = (rootDir: string, args: readonly string[]): readonly string[] => {
  try {
    const out = execFileSync('git', ['-C', rootDir, ...args], {
      encoding: 'utf8',
      stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.PIPE],
    });
    return out.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  } catch {
    return [];
  }
};

const isInsideGitWorkTree = (rootDir: string): boolean => {
  return runGitLines(rootDir, ['rev-parse', '--is-inside-work-tree'])[0] === 'true';
};

const gitRefExists = (rootDir: string, ref: string): boolean => {
  return runGitLines(rootDir, ['rev-parse', '--verify', ref]).length > 0;
};

/** Resolves newly created TypeScript files (`--diff-filter=A` against `baseRef` plus untracked `*.ts`). */
export const resolveNewlyAddedTsFiles = (
  rootDir: string,
  baseRef: string,
  candidateTsFiles: readonly string[],
): readonly string[] => {
  const resolvedRoot = path.resolve(rootDir);
  if (!isInsideGitWorkTree(resolvedRoot)) return [];

  const candidateSet = new Set(candidateTsFiles.map((f) => path.resolve(resolvedRoot, f)));
  const relCandidates = new Set<string>(runGitLines(resolvedRoot, [
    'ls-files',
    '--others',
    '--exclude-standard',
    '--',
    '*.ts',
  ]));

  if (gitRefExists(resolvedRoot, baseRef)) {
    for (const rel of runGitLines(resolvedRoot, [
      'diff',
      '--name-only',
      '--diff-filter=A',
      baseRef,
      '--',
      '*.ts',
    ])) {
      relCandidates.add(rel);
    }
  }

  return [...relCandidates]
    .map((rel) => path.resolve(resolvedRoot, rel))
    .filter((abs) => candidateSet.has(abs))
    .sort();
};

/** Selects TypeScript files targeted by a `new-files` or `all` encapsulation guardrail policy. */
export const resolveTargetTsFiles = (
  rootDir: string,
  candidateTsFiles: readonly string[],
  policy: {
    readonly scope: EncapsulationCheckScope;
    readonly baseRef: string;
    readonly newFiles?: readonly string[];
  },
): readonly string[] => {
  const resolvedRoot = path.resolve(rootDir);
  const candidateSet = new Set(candidateTsFiles.map((f) => path.resolve(resolvedRoot, f)));

  if (policy.scope === ENCAPSULATION_SCOPES.ALL) {
    return [...candidateSet].sort();
  }

  if (policy.newFiles !== undefined) {
    return [...new Set(policy.newFiles.map((f) => path.resolve(resolvedRoot, f)))]
      .filter((abs) => candidateSet.has(abs))
      .sort();
  }

  return resolveNewlyAddedTsFiles(resolvedRoot, policy.baseRef, candidateTsFiles);
};
