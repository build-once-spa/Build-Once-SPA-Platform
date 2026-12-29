import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { AiContextSettings } from '../types.ts';

/** Resolved optional hook validation settings (`aiContext.hooks`). */
export type ContextHooksSettings = NonNullable<AiContextSettings['hooks']>;

/** Optional injectable git hooks path reader for offline tests. */
export interface ContextHooksOptions {
  readonly readGitHooksPath?: (rootDir: string) => string | null;
}

/** Mutable problem sink shared across hook validators. */
export type HookProblemSink = { checked: number; problems: string[] };

/** Resolves a hook path relative to `rootDir` when not absolute. */
export const resolveHookPath = (rootDir: string, configured: string): string =>
  path.isAbsolute(configured) ? configured : path.resolve(rootDir, configured);

/** Type guard for plain record values in parsed hook specs. */
export const isHookRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const defaultGitHooksPath = (rootDir: string): string | null => {
  try {
    const value = execFileSync('git', ['config', '--get', 'core.hooksPath'], { cwd: rootDir, encoding: 'utf8' }).trim();
    return value.length === 0 ? null : value;
  } catch {
    return null;
  }
};

/** Extracts the first `.ts`/`.js`/`.sh`/`.py` script path token from a hook command string. */
export const extractHookScriptToken = (command: string): string | null => {
  const tokens = command.match(/"[^"]+"|'[^']+'|\S+/g) ?? [];
  for (const raw of tokens) {
    const token = raw.replace(/^['"]|['"]$/g, '');
    if (/\.(?:[cm]?[jt]sx?|sh|py)$/.test(token)) return token;
  }
  return null;
};

/** Validates configured git hooksPath and executable permissions for hook files. */
export const validateGitHooks = (
  rootDir: string,
  git: NonNullable<ContextHooksSettings['git']>,
  sink: HookProblemSink,
  options: ContextHooksOptions,
): void => {
  const actual = (options.readGitHooksPath ?? defaultGitHooksPath)(rootDir);
  sink.checked += 1;
  if (actual !== git.hooksPath) {
    sink.problems.push(`INACTIVE git hooksPath "${actual ?? '(unset)'}" (expected "${git.hooksPath}")`);
  }

  for (const file of git.files) {
    sink.checked += 1;
    const full = resolveHookPath(rootDir, file);
    if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
      sink.problems.push(`MISSING git hook ${file}`);
      continue;
    }

    try {
      fs.accessSync(full, fs.constants.X_OK);
    } catch {
      sink.problems.push(`NOT EXECUTABLE git hook ${file}`);
    }
  }
};
