import path from 'node:path';
import {
  assertExecutable,
  buildNpmInvocation,
  isRegularFile,
  readPackageScripts,
} from './taskTargetHelpers.ts';
import type { ResolvedParallelTask } from './types.ts';

const NODE_EXTENSIONS = new Set(['.ts', '.mts', '.js', '.mjs', '.cjs']);

const resolveSingleTarget = (
  rawTarget: string,
  index: number,
  cwd: string,
  scripts: Readonly<Record<string, string>>,
): { readonly task?: ResolvedParallelTask; readonly error?: string } => {
  if (rawTarget.startsWith('npm:')) {
    const scriptName = rawTarget.slice(4);
    if (!scriptName || !(scriptName in scripts)) return { error: `Unknown npm script "${scriptName}" in ${cwd}/package.json.` };
    const inv = buildNpmInvocation(scriptName);

    return {
      task: {
        id: index,
        label: scriptName,
        rawTarget,
        kind: 'npm-script',
        ...inv,
        cwd,
      },
    };
  }

  if (rawTarget.startsWith('exec:')) {
    const relOrAbs = rawTarget.slice(5);
    const abs = path.resolve(cwd, relOrAbs);
    const err = assertExecutable(abs, rawTarget);
    if (err) return { error: err };

    return {
      task: {
        id: index,
        label: relOrAbs,
        rawTarget,
        kind: 'executable',
        command: abs,
        args: [],
        cwd,
      },
    };
  }

  if (!rawTarget.includes('/') && !rawTarget.includes('\\') && rawTarget in scripts) {
    const inv = buildNpmInvocation(rawTarget);
    return {
      task: {
        id: index,
        label: rawTarget,
        rawTarget,
        kind: 'npm-script',
        ...inv,
        cwd,
      },
    };
  }

  const abs = path.resolve(cwd, rawTarget);
  if (isRegularFile(abs)) {
    const ext = path.extname(abs).toLowerCase();
    if (NODE_EXTENSIONS.has(ext)) {
      return {
        task: {
          id: index,
          label: rawTarget,
          rawTarget,
          kind: 'node-script',
          command: process.execPath,
          args: [abs],
          cwd,
        },
      };
    }

    const execErr = assertExecutable(abs, rawTarget);
    if (execErr) return { error: execErr };
    return {
      task: {
        id: index,
        label: rawTarget,
        rawTarget,
        kind: 'executable',
        command: abs,
        args: [],
        cwd,
      },
    };
  }

  return { error: `Target "${rawTarget}" not found as a package.json script, Node script, or executable file in ${cwd}.` };
};

/** Validates and resolves dynamic CLI task targets before spawning child processes. */
export const resolveParallelTasks = (
  targets: readonly string[],
  cwd: string,
): { readonly tasks: readonly ResolvedParallelTask[]; readonly errors: readonly string[] } => {
  const cleaned = targets.map((t) => t.trim()).filter(Boolean);
  if (cleaned.length === 0) return { tasks: [], errors: ['Provide at least one npm script, .ts/.js/.mjs file, or executable path.'] };

  const pkg = readPackageScripts(cwd);
  if (pkg.error) return { tasks: [], errors: [pkg.error] };

  const tasks: ResolvedParallelTask[] = [];
  const errors: string[] = [];
  for (let i = 0; i < cleaned.length; i += 1) {
    const resolved = resolveSingleTarget(cleaned[i] ?? '', i, cwd, pkg.scripts);
    if (resolved.error) errors.push(resolved.error);
    else if (resolved.task) tasks.push(resolved.task);
  }
  return { tasks, errors };
};
