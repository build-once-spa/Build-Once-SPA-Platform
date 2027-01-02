import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { INVARIANT_RATCHET_MODE } from '@build-once-spa/contracts/governance';
import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import { DEFAULT_SKILL_PACK } from './defaults.ts';
import { evaluateSkillCompatibility } from './frontmatter.ts';
import {
  defaultSkillCommandRunner,
  exposeSkillsToTarget,
  resolveSkillExposeTargets,
} from './skillExposeHelpers.ts';
import { createSkillRegistry, resolveSkillStoreDir } from './skillRegistry.ts';
import type {
  SkillBootstrapOptions,
  SkillBootstrapResult,
  SkillDoctorIssue,
  SkillDoctorReport,
  SkillExposeOptions,
  SkillExposeReport,
  SkillRegistryOptions,
  SkillSyncOptions,
  SkillSyncReport,
} from './types.ts';

/** Bootstraps default or requested skill packages into the isolated store (`npm install --ignore-scripts`). */
export const bootstrapSkillStore = (options: SkillBootstrapOptions = {}): SkillBootstrapResult => {
  const storeDir = resolveSkillStoreDir(options);
  const packages = options.packages?.length ? options.packages : DEFAULT_SKILL_PACK.map((p) => p.packageName);
  const args = [
    'install',
    '--ignore-scripts',
    '--no-audit',
    '--no-fund',
    '--no-save',
    ...(options.registry ? ['--registry', options.registry] : []),
    ...packages,
  ];

  if (options.dryRun) {
    return {
      ok: true,
      dryRun: true,
      storeDir,
      packages,
      command: ['npm', ...args],
    };
  }

  mkdirSync(storeDir, { recursive: true });
  if (!existsSync(path.join(storeDir, PACKAGE_MANIFEST_FILENAME))) {
    writeFileSync(path.join(storeDir, PACKAGE_MANIFEST_FILENAME), '{"name":"build-once-agentic-skill-store","private":true}\n', 'utf8');
  }

  const res = (options.runCommand ?? defaultSkillCommandRunner)('npm', args, storeDir);
  return {
    ok: res.status === 0,
    dryRun: false,
    storeDir,
    packages,
    command: ['npm', ...args],
    ...(res.stderr ? { stderr: res.stderr } : {}),
  };
};

/** Exposes discovered skills into user/project harness directories with compatibility skips, `--prune`, `--dry-run`, and `--check`. */
export const exposeSkills = (options: SkillExposeOptions = {}): SkillExposeReport => {
  const homeDir = options.homeDir ?? os.homedir();
  const projectDir = path.resolve(options.projectDir ?? options.rootDir ?? process.cwd());
  const discovered = createSkillRegistry({
    ...options,
    rootDir: options.rootDir ?? projectDir,
    homeDir,
  }).list(options.skills);

  const targets = resolveSkillExposeTargets(options, homeDir, projectDir).map((t) => exposeSkillsToTarget(t, discovered, options));
  return {
    ok: targets.every((t) => t.ok),
    dryRun: Boolean(options.dryRun),
    check: Boolean(options.check),
    targets,
  };
};

/** Validates discovered skills across layers for frontmatter health and runtime compatibility. */
export const runSkillsDoctor = (options: SkillRegistryOptions & { readonly strict?: boolean } = {}): SkillDoctorReport => {
  const strict = Boolean(options.strict);
  const storeDir = resolveSkillStoreDir(options);
  const skills = createSkillRegistry(options).discover();

  const issues: SkillDoctorIssue[] = skills.flatMap((s) => {
    const c = evaluateSkillCompatibility(s.compatibility);
    return c.compatible ? [] : [{
      skill: s.name,
      severity: strict ? INVARIANT_RATCHET_MODE.ERROR : INVARIANT_RATCHET_MODE.WARN,
      reasons: c.reasons,
    }];
  });

  if (strict && skills.length === 0) {
    issues.push({
      skill: 'registry',
      severity: 'error',
      reasons: ['No skills discovered across workspace, node_modules, or store.'],
    });
  }

  return {
    ok: !issues.some((i) => i.severity === 'error'),
    strict,
    storeDir,
    discoveredCount: skills.length,
    compatibleCount: skills.length - issues.filter((i) => i.skill !== 'registry').length,
    issues,
  };
};

/** Executes 3-layer sync: optional isolated store bootstrap followed by local harness exposure. */
export const syncSkills = (options: SkillSyncOptions = {}): SkillSyncReport => {
  const bootstrap = options.installDefaults && !options.check
    ? bootstrapSkillStore({
      ...(options.storeDir === undefined ? {} : { storeDir: options.storeDir }),
      ...(options.homeDir === undefined ? {} : { homeDir: options.homeDir }),
      ...(options.env === undefined ? {} : { env: options.env }),
      ...(options.registryUrl === undefined ? {} : { registry: options.registryUrl }),
      ...(options.packages === undefined ? {} : { packages: options.packages }),
      ...(options.dryRun === undefined ? {} : { dryRun: options.dryRun }),
      ...(options.runCommand === undefined ? {} : { runCommand: options.runCommand }),
    })
    : undefined;

  if (bootstrap && !bootstrap.ok) {
    return {
      ok: false,
      bootstrap,
      expose: {
        ok: false,
        dryRun: Boolean(options.dryRun),
        check: Boolean(options.check),
        targets: [],
      },
    };
  }

  const expose = exposeSkills(options);
  return { ok: (bootstrap?.ok ?? true) && expose.ok, ...(bootstrap ? { bootstrap } : {}), expose };
};
