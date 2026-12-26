import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import type { AiContextSettings } from './contextTypes.ts';

/** Resolved optional hook validation settings (`aiContext.hooks`). */
export type ContextHooksSettings = NonNullable<AiContextSettings['hooks']>;

/** Deterministic hook/agent-hook validation report. */
export interface ContextHooksReport {
  readonly ok: boolean;
  readonly checked: number;
  readonly problems: readonly string[];
}

/** Optional injectable git hooks path reader for offline tests. */
export interface ContextHooksOptions {
  readonly readGitHooksPath?: (rootDir: string) => string | null;
}

type AgentTarget = ContextHooksSettings['agents'][number];
type ProblemSink = { checked: number; problems: string[] };

const resolvePath = (rootDir: string, configured: string): string => (path.isAbsolute(configured) ? configured : path.resolve(rootDir, configured));
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

function defaultGitHooksPath(rootDir: string): string | null {
  try {
    const value = execFileSync('git', ['config', '--get', 'core.hooksPath'], { cwd: rootDir, encoding: 'utf8' }).trim();
    return value.length === 0 ? null : value;
  } catch {
    return null;
  }
}

function scriptToken(command: string): string | null {
  const tokens = command.match(/"[^"]+"|'[^']+'|\S+/g) ?? [];
  for (const raw of tokens) {
    const token = raw.replace(/^['"]|['"]$/g, '');
    if (/\.(?:[cm]?[jt]sx?|sh|py)$/.test(token)) return token;
  }
  return null;
}

function validateGitHooks(rootDir: string, git: NonNullable<ContextHooksSettings['git']>, sink: ProblemSink, options: ContextHooksOptions): void {
  const actual = (options.readGitHooksPath ?? defaultGitHooksPath)(rootDir);
  sink.checked += 1;
  if (actual !== git.hooksPath) {
    sink.problems.push(`INACTIVE git hooksPath "${actual ?? '(unset)'}" (expected "${git.hooksPath}")`);
  }

  for (const file of git.files) {
    sink.checked += 1;
    const full = resolvePath(rootDir, file);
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
}

function validateAgentHook(rootDir: string, target: AgentTarget, name: string, value: unknown, sink: ProblemSink): void {
  const label = `${target.harness}/${name}`;
  if (!isRecord(value)) {
    sink.checked += 1;
    sink.problems.push(`INVALID agent hook definition ${label}`);
    return;
  }
  for (const [event, groups] of Object.entries(value)) {
    sink.checked += 1;
    if (!Array.isArray(groups)) {
      sink.problems.push(`INVALID agent hook event ${label}/${event}`);
      continue;
    }
    for (const group of groups) {
      sink.checked += 1;
      if (!isRecord(group)) {
        sink.problems.push(`INVALID agent hook group ${label}/${event}`);
        continue;
      }

      if (target.requiredMatcher !== undefined && group['matcher'] !== target.requiredMatcher) {
        sink.problems.push(`HOOK matcher mismatch ${label}: expected "${target.requiredMatcher}"`);
      }

      const hooks = group['hooks'];
      if (!Array.isArray(hooks) || hooks.length === 0) {
        sink.problems.push(`MISSING command hook entries ${label}/${event}`);
        continue;
      }

      for (const hook of hooks) {
        sink.checked += 1;
        if (!isRecord(hook)) {
          sink.problems.push(`INVALID command hook ${label}/${event}`);
          continue;
        }
        if (target.requiredType !== undefined && hook['type'] !== target.requiredType) {
          sink.problems.push(`HOOK type mismatch ${label}: expected "${target.requiredType}"`);
        }

        const command = typeof hook['command'] === 'string' ? hook['command'] : '';
        if (command.trim().length === 0) {
          sink.problems.push(`MISSING hook command ${label}/${event}`);
          continue;
        }
        const token = scriptToken(command);
        if (token === null) {
          sink.problems.push(`MISSING hook script reference ${label}/${event}`);
          continue;
        }

        const resolved = path.isAbsolute(token) ? token : path.resolve(rootDir, target.scriptRoot, token);
        if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
          sink.problems.push(`MISSING hook script ${label}: ${token}`);
          continue;
        }
        if (fs.statSync(resolved).size === 0) sink.problems.push(`EMPTY hook script ${label}: ${token}`);

        const expected = target.scriptPaths[name];
        if (expected !== undefined) {
          sink.checked += 1;
          if (resolved !== path.resolve(rootDir, expected)) {
            sink.problems.push(`STALE hook script ${label}: registered ${token}, expected ${expected}`);
          }
        }
      }
    }
  }
}

function validateAgentTarget(rootDir: string, target: AgentTarget, sink: ProblemSink): void {
  const specFull = resolvePath(rootDir, target.specFile);
  sink.checked += 1;
  if (!fs.existsSync(specFull) || !fs.statSync(specFull).isFile()) {
    sink.problems.push(`MISSING agent hooks spec ${target.specFile}`);
    return;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(fs.readFileSync(specFull, 'utf8'));
  } catch {
    sink.problems.push(`INVALID agent hooks spec ${target.specFile}`);
    return;
  }
  if (!isRecord(parsed)) {
    sink.problems.push(`INVALID agent hooks spec ${target.specFile}`);
    return;
  }

  for (const name of target.expectedNames) {
    sink.checked += 1;
    if (!(name in parsed)) sink.problems.push(`MISSING agent hook ${target.harness}/${name}`);
  }
  for (const [name, value] of Object.entries(parsed)) validateAgentHook(rootDir, target, name, value, sink);
}

/** Validates configured git hooks and agent hook specs/scripts without mutating files. */
export function validateContextHooks(rootDir: string, settings: ContextHooksSettings, options: ContextHooksOptions = {}): ContextHooksReport {
  const sink: ProblemSink = { checked: 0, problems: [] };
  if (settings.git !== null) validateGitHooks(rootDir, settings.git, sink, options);
  for (const target of settings.agents) validateAgentTarget(rootDir, target, sink);
  return { ok: sink.problems.length === 0, checked: sink.checked, problems: sink.problems };
}

/** Formats a hook validation report deterministically (problems then summary). */
export function formatContextHooksReport(report: ContextHooksReport): string {
  return [...report.problems, `hooks: ${report.checked} checks, problems=${report.problems.length}`].join('\n');
}
