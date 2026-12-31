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

/** Closed-world Antigravity lifecycle hook events that use flat `{ type?, command, timeout? }` handler arrays. */
export const ANTIGRAVITY_FLAT_HOOK_EVENTS = /*#__PURE__*/ Object.freeze({
  SESSION_START: 'SessionStart',
  PRE_INVOCATION: 'PreInvocation',
  POST_INVOCATION: 'PostInvocation',
  STOP: 'Stop',
} as const);

/** Closed-world Antigravity tool hook events that use grouped `{ matcher, hooks: [...] }` arrays. */
export const ANTIGRAVITY_GROUPED_HOOK_EVENTS = /*#__PURE__*/ Object.freeze({
  PRE_TOOL_USE: 'PreToolUse',
  POST_TOOL_USE: 'PostToolUse',
} as const);

const FLAT_EVENT_VALUES: ReadonlySet<string> = new Set(Object.values(ANTIGRAVITY_FLAT_HOOK_EVENTS));
const GROUPED_EVENT_VALUES: ReadonlySet<string> = new Set(Object.values(ANTIGRAVITY_GROUPED_HOOK_EVENTS));

/** Runtime type guard for Antigravity flat lifecycle hook event names. */
export const isAntigravityFlatHookEvent = (
  value: unknown,
): value is (typeof ANTIGRAVITY_FLAT_HOOK_EVENTS)[keyof typeof ANTIGRAVITY_FLAT_HOOK_EVENTS] =>
  typeof value === 'string' && FLAT_EVENT_VALUES.has(value);

/** Runtime type guard for Antigravity grouped tool hook event names. */
export const isAntigravityGroupedHookEvent = (
  value: unknown,
): value is (typeof ANTIGRAVITY_GROUPED_HOOK_EVENTS)[keyof typeof ANTIGRAVITY_GROUPED_HOOK_EVENTS] =>
  typeof value === 'string' && GROUPED_EVENT_VALUES.has(value);

/** Validates a single `{ type?, command, timeout? }` agent hook handler entry. */
export const validateCommandHook = (
  rootDir: string,
  target: ContextHooksSettings['agents'][number],
  name: string,
  event: string,
  hook: unknown,
  sink: HookProblemSink,
): void => {
  const label = `${target.harness}/${name}`;
  sink.checked += 1;
  if (!isHookRecord(hook)) {
    sink.problems.push(`INVALID command hook ${label}/${event}`);
    return;
  }
  if (target.requiredType !== undefined && hook['type'] !== target.requiredType) {
    sink.problems.push(`HOOK type mismatch ${label}: expected "${target.requiredType}"`);
  }

  const command = typeof hook['command'] === 'string' ? hook['command'] : '';
  if (command.trim().length === 0) {
    sink.problems.push(`MISSING hook command ${label}/${event}`);
    return;
  }
  const token = extractHookScriptToken(command);
  if (token === null) {
    sink.problems.push(`MISSING hook script reference ${label}/${event}`);
    return;
  }

  const resolved = path.isAbsolute(token) ? token : path.resolve(rootDir, target.scriptRoot, token);
  if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
    sink.problems.push(`MISSING hook script ${label}: ${token}`);
    return;
  }
  if (fs.statSync(resolved).size === 0) sink.problems.push(`EMPTY hook script ${label}: ${token}`);

  const expected = target.scriptPaths[name];
  if (expected !== undefined) {
    sink.checked += 1;
    if (resolved !== path.resolve(rootDir, expected)) {
      sink.problems.push(`STALE hook script ${label}: registered ${token}, expected ${expected}`);
    }
  }
};
