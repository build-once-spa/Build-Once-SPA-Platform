import fs from 'node:fs';
import path from 'node:path';
import {
  extractHookScriptToken,
  isHookRecord,
  resolveHookPath,
  validateGitHooks,
  type ContextHooksOptions,
  type ContextHooksSettings,
  type HookProblemSink,
} from './contextHooksHelpers.ts';

export type { ContextHooksOptions, ContextHooksSettings };

/** Deterministic hook/agent-hook validation report. */
export interface ContextHooksReport {
  readonly ok: boolean;
  readonly checked: number;
  readonly problems: readonly string[];
}

type AgentTarget = ContextHooksSettings['agents'][number];

const validateAgentHook = (rootDir: string, target: AgentTarget, name: string, value: unknown, sink: HookProblemSink): void => {
  const label = `${target.harness}/${name}`;
  if (!isHookRecord(value)) {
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
      if (!isHookRecord(group)) {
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
        if (!isHookRecord(hook)) {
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
        const token = extractHookScriptToken(command);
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
};

const validateAgentTarget = (rootDir: string, target: AgentTarget, sink: HookProblemSink): void => {
  const specFull = resolveHookPath(rootDir, target.specFile);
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
  if (!isHookRecord(parsed)) {
    sink.problems.push(`INVALID agent hooks spec ${target.specFile}`);
    return;
  }

  for (const name of target.expectedNames) {
    sink.checked += 1;
    if (!(name in parsed)) sink.problems.push(`MISSING agent hook ${target.harness}/${name}`);
  }
  for (const [name, value] of Object.entries(parsed)) validateAgentHook(rootDir, target, name, value, sink);
};

/** Validates configured git hooks and agent hook specs/scripts without mutating files. */
export const validateContextHooks = (rootDir: string, settings: ContextHooksSettings, options: ContextHooksOptions = {}): ContextHooksReport => {
  const sink: HookProblemSink = { checked: 0, problems: [] };
  if (settings.git !== null) validateGitHooks(rootDir, settings.git, sink, options);
  for (const target of settings.agents) validateAgentTarget(rootDir, target, sink);
  return { ok: sink.problems.length === 0, checked: sink.checked, problems: sink.problems };
};

/** Formats a hook validation report deterministically (problems then summary). */
export const formatContextHooksReport = (report: ContextHooksReport): string => {
  return [...report.problems, `hooks: ${report.checked} checks, problems=${report.problems.length}`].join('\n');
};
