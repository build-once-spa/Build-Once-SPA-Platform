import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import path from 'node:path';
import { DEFAULT_HARNESS_CONFIG_REGISTRY } from '#agentic/harnessConfig/adapters';
import {
  assertMutableByActor,
  isProtectedHarnessSettingsPath,
  ProtectedHarnessSettingsError,
} from '#agentic/harnessConfig/protectedBoundary';
import { evaluateSkillCompatibility } from './frontmatter.ts';
import { normalizeSkillsHarnessId } from './harnessSkills.ts';
import {
  defaultSkillCommandRunner,
  isIgnoredSkillPath,
  skillDirsEqual,
  skillSymlinkMatches,
} from './skillFsHelpers.ts';
import type {
  DiscoveredSkill,
  SkillExposeOptions,
  SkillExposeScope,
  SkillExposeSkipped,
  SkillExposeTargetReport,
} from './types.ts';

export { defaultSkillCommandRunner };

/** Resolves target harness skill directories for user or project scope. */
export const resolveSkillExposeTargets = (
  options: SkillExposeOptions,
  homeDir: string,
  projectDir: string,
): readonly { readonly harness: string; readonly targetDir: string; readonly scope: SkillExposeScope }[] => {
  const scope: SkillExposeScope = options.scope ?? 'user';
  if (options.targetDir) {
    return [{
      harness: 'custom',
      targetDir: path.resolve(projectDir, options.targetDir),
      scope,
    }];
  }

  const reg = DEFAULT_HARNESS_CONFIG_REGISTRY;
  const rawIds = !options.harnesses || options.harnesses === 'all' || (options.harnesses.length === 1 && options.harnesses[0] === 'all')
    ? reg.list().map((a) => a.descriptor.id)
    : options.harnesses;
  const ids = [...new Set(rawIds.map((raw) => normalizeSkillsHarnessId(raw)))];
  if (options.includeSharedAgentsDir !== false && !ids.includes('agents') && reg.has('agents')) ids.push('agents');

  return ids.map((id) => {
    const a = reg.get(id);
    if (!a) throw new Error(`Unknown harness "${id}". Supported harnesses: ${reg.list().map((x) => x.descriptor.id).join(', ')}.`);
    return {
      harness: a.descriptor.id,
      targetDir: scope === 'project' ? a.resolveProjectSkillsDir(projectDir) : a.resolveSkillsDir(homeDir),
      scope,
    };
  });
};

/** Exposes discovered skills into a single target directory with compatibility, dry-run, check, and prune support. */
export const exposeSkillsToTarget = (
  target: { readonly harness: string; readonly targetDir: string; readonly scope: SkillExposeScope },
  discovered: readonly DiscoveredSkill[],
  options: SkillExposeOptions,
): SkillExposeTargetReport => {
  const { harness, targetDir, scope } = target;
  assertMutableByActor(targetDir, 'agent');
  if (isProtectedHarnessSettingsPath(targetDir) || targetDir.endsWith(`${path.sep}opencode.json`)) {
    throw new ProtectedHarnessSettingsError(targetDir);
  }

  const mode = options.mode ?? 'copy';
  const dryRun = Boolean(options.dryRun);
  const check = Boolean(options.check);

  const exposed: string[] = [];
  const upToDate: string[] = [];
  const drifted: string[] = [];
  const pruned: string[] = [];

  const skipped: SkillExposeSkipped[] = [];
  const eligible = new Set<string>();

  for (const skill of discovered) {
    const compat = evaluateSkillCompatibility(skill.compatibility, {
      ...options.compatibilityContext,
      ...(harness === 'custom' ? {} : { harnessId: harness }),
    });
    if (!compat.compatible) {
      skipped.push({ name: skill.name, reasons: compat.reasons });
      continue;
    }

    eligible.add(skill.name);
    const dest = path.join(targetDir, skill.name);
    if (mode === 'symlink' ? skillSymlinkMatches(dest, skill.dir) : skillDirsEqual(skill.dir, dest)) {
      upToDate.push(skill.name);
      continue;
    }

    if (check) {
      drifted.push(skill.name);
      continue;
    }
    if (!dryRun) {
      mkdirSync(targetDir, { recursive: true });
      rmSync(dest, { recursive: true, force: true });
      if (mode === 'symlink') symlinkSync(skill.dir, dest, 'dir');
      else cpSync(skill.dir, dest, { recursive: true, filter: (src) => !isIgnoredSkillPath(src) });
    }
    exposed.push(skill.name);
  }

  if (options.prune && existsSync(targetDir)) {
    for (const ent of readdirSync(targetDir, { withFileTypes: true })) {
      const stale = path.join(targetDir, ent.name);
      if ((!ent.isDirectory() && !ent.isSymbolicLink()) || eligible.has(ent.name) || (!existsSync(path.join(stale, 'SKILL.md')) && !ent.isSymbolicLink())) continue;

      if (check) drifted.push(ent.name);
      else {
        if (!dryRun) rmSync(stale, { recursive: true, force: true });
        pruned.push(ent.name);
      }
    }
  }

  return {
    harness,
    targetDir,
    scope,
    mode,
    ok: drifted.length === 0,
    exposed,
    upToDate,
    drifted,
    pruned,
    skipped,
  };
};
