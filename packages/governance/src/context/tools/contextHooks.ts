import fs from 'node:fs';
import {
  ANTIGRAVITY_FLAT_HOOK_EVENTS,
  ANTIGRAVITY_GROUPED_HOOK_EVENTS,
  isAntigravityFlatHookEvent,
  isAntigravityGroupedHookEvent,
  isHookRecord,
  resolveHookPath,
  validateCommandHook,
  validateGitHooks,
  type ContextHooksOptions,
  type ContextHooksSettings,
  type HookProblemSink,
} from './contextHooksHelpers.ts';

export {
  ANTIGRAVITY_FLAT_HOOK_EVENTS,
  ANTIGRAVITY_GROUPED_HOOK_EVENTS,
  isAntigravityFlatHookEvent,
  isAntigravityGroupedHookEvent,
};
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
  for (const [event, entries] of Object.entries(value)) {
    sink.checked += 1;
    if (!Array.isArray(entries)) {
      sink.problems.push(`INVALID agent hook event ${label}/${event}`);
      continue;
    }

    if (isAntigravityFlatHookEvent(event)) {
      if (entries.length === 0) {
        sink.problems.push(`MISSING command hook entries ${label}/${event}`);
        continue;
      }
      for (const hook of entries) validateCommandHook(rootDir, target, name, event, hook, sink);
      continue;
    }

    for (const group of entries) {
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

      for (const hook of hooks) validateCommandHook(rootDir, target, name, event, hook, sink);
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
