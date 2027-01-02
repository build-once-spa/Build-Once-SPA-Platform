import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, readlinkSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_HARNESS_CONFIG_REGISTRY } from '#agentic/harnessConfig/adapters';
import { assertMutableByActor, isProtectedHarnessSettingsPath, ProtectedHarnessSettingsError } from '#agentic/harnessConfig/protectedBoundary';
import { DEFAULT_SKILL_PACK } from './defaults.ts';
import { evaluateSkillCompatibility } from './frontmatter.ts';
import { normalizeSkillsHarnessId } from './harnessSkills.ts';
import { createSkillRegistry, resolveSkillStoreDir } from './skillRegistry.ts';
import type { DiscoveredSkill, SkillBootstrapOptions, SkillBootstrapResult, SkillCommandRunner, SkillDoctorIssue, SkillDoctorReport, SkillExposeOptions, SkillExposeReport, SkillExposeScope, SkillExposeSkipped, SkillExposeTargetReport, SkillRegistryOptions, SkillSyncOptions, SkillSyncReport } from './types.ts';

const defaultRunner: SkillCommandRunner = (cmd, args, cwd) => {
  try { return { status: 0, stdout: execFileSync(cmd, [...args], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }), stderr: '' }; }
  catch (err: unknown) { return { status: 1, stdout: '', stderr: err instanceof Error ? err.message : String(err) }; }
};
const isIgnoredSkillEntry = (name: string): boolean => name === '__pycache__' || name === '.DS_Store' || name.endsWith('.pyc');
const isIgnoredSkillPath = (filePath: string): boolean =>
  filePath.split(path.sep).some((segment) => segment === '__pycache__' || segment === '.DS_Store') || path.basename(filePath).endsWith('.pyc');
const collectRelFiles = (dir: string, rel = ''): string[] => existsSync(dir)
  ? readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name)).flatMap((e) => isIgnoredSkillEntry(e.name) ? [] : e.isDirectory() ? collectRelFiles(path.join(dir, e.name), rel ? path.join(rel, e.name) : e.name) : e.isFile() ? [rel ? path.join(rel, e.name) : e.name] : []) : [];
const dirsEqual = (src: string, dest: string): boolean => {
  if (!existsSync(dest) || lstatSync(dest).isSymbolicLink()) return false;
  const [a, b] = [collectRelFiles(src), collectRelFiles(dest)];
  return a.length === b.length && a.every((r, i) => r === b[i] && readFileSync(path.join(src, r)).equals(readFileSync(path.join(dest, r))));
};
const symlinkMatches = (dest: string, src: string): boolean => {
  try { return lstatSync(dest).isSymbolicLink() && path.resolve(path.dirname(dest), readlinkSync(dest)) === path.resolve(src); }
  catch { return false; } // Missing or unreadable symlinks count as drifted.
};
const resolveTargets = (options: SkillExposeOptions, homeDir: string, projectDir: string) => {
  const scope: SkillExposeScope = options.scope ?? 'user';
  if (options.targetDir) return [{ harness: 'custom', targetDir: path.resolve(projectDir, options.targetDir), scope }];

  const reg = DEFAULT_HARNESS_CONFIG_REGISTRY;
  const rawIds = !options.harnesses || options.harnesses === 'all' || (options.harnesses.length === 1 && options.harnesses[0] === 'all') ? reg.list().map((a) => a.descriptor.id) : options.harnesses;
  const ids = [...new Set(rawIds.map((raw) => normalizeSkillsHarnessId(raw)))];
  if (options.includeSharedAgentsDir !== false && !ids.includes('agents') && reg.has('agents')) ids.push('agents');

  return ids.map((id) => { const a = reg.get(id); if (!a) throw new Error(`Unknown harness "${id}". Supported harnesses: ${reg.list().map((x) => x.descriptor.id).join(', ')}.`); return { harness: a.descriptor.id, targetDir: scope === 'project' ? a.resolveProjectSkillsDir(projectDir) : a.resolveSkillsDir(homeDir), scope }; });
};
const exposeOneTarget = (target: { readonly harness: string; readonly targetDir: string; readonly scope: SkillExposeScope }, discovered: readonly DiscoveredSkill[], options: SkillExposeOptions): SkillExposeTargetReport => {
  const { harness, targetDir, scope } = target;
  assertMutableByActor(targetDir, 'agent');
  if (isProtectedHarnessSettingsPath(targetDir) || targetDir.endsWith(`${path.sep}opencode.json`)) throw new ProtectedHarnessSettingsError(targetDir);

  const [mode, dryRun, check] = [options.mode ?? 'copy', Boolean(options.dryRun), Boolean(options.check)];
  const [exposed, upToDate, drifted, pruned, skipped]: [string[], string[], string[], string[], SkillExposeSkipped[]] = [[], [], [], [], []];
  const eligible = new Set<string>();

  for (const skill of discovered) {
    const compat = evaluateSkillCompatibility(skill.compatibility, { ...options.compatibilityContext, ...(harness === 'custom' ? {} : { harnessId: harness }) });
    if (!compat.compatible) { skipped.push({ name: skill.name, reasons: compat.reasons }); continue; }
    eligible.add(skill.name);

    const dest = path.join(targetDir, skill.name);
    if (mode === 'symlink' ? symlinkMatches(dest, skill.dir) : dirsEqual(skill.dir, dest)) { upToDate.push(skill.name); continue; }
    if (check) { drifted.push(skill.name); continue; }
    if (!dryRun) { mkdirSync(targetDir, { recursive: true }); rmSync(dest, { recursive: true, force: true }); if (mode === 'symlink') symlinkSync(skill.dir, dest, 'dir'); else cpSync(skill.dir, dest, { recursive: true, filter: (src) => !isIgnoredSkillPath(src) }); }
    exposed.push(skill.name);
  }

  if (options.prune && existsSync(targetDir)) {
    for (const ent of readdirSync(targetDir, { withFileTypes: true })) {
      const stale = path.join(targetDir, ent.name);
      if ((!ent.isDirectory() && !ent.isSymbolicLink()) || eligible.has(ent.name) || (!existsSync(path.join(stale, 'SKILL.md')) && !ent.isSymbolicLink())) continue;
      if (check) drifted.push(ent.name); else { if (!dryRun) rmSync(stale, { recursive: true, force: true }); pruned.push(ent.name); }
    }
  }
  return { harness, targetDir, scope, mode, ok: drifted.length === 0, exposed, upToDate, drifted, pruned, skipped };
};

/** Bootstraps default or requested skill packages into the isolated store (`npm install --ignore-scripts`). */
export const bootstrapSkillStore = (options: SkillBootstrapOptions = {}): SkillBootstrapResult => {
  const [storeDir, packages] = [resolveSkillStoreDir(options), options.packages?.length ? options.packages : DEFAULT_SKILL_PACK.map((p) => p.packageName)];
  const args = ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--no-save', ...(options.registry ? ['--registry', options.registry] : []), ...packages];
  if (options.dryRun) return { ok: true, dryRun: true, storeDir, packages, command: ['npm', ...args] };

  mkdirSync(storeDir, { recursive: true });
  if (!existsSync(path.join(storeDir, 'package.json'))) writeFileSync(path.join(storeDir, 'package.json'), '{"name":"build-once-agentic-skill-store","private":true}\n', 'utf8');
  const res = (options.runCommand ?? defaultRunner)('npm', args, storeDir);
  return { ok: res.status === 0, dryRun: false, storeDir, packages, command: ['npm', ...args], ...(res.stderr ? { stderr: res.stderr } : {}) };
};

/** Exposes discovered skills into user/project harness directories with compatibility skips, `--prune`, `--dry-run`, and `--check`. */
export const exposeSkills = (options: SkillExposeOptions = {}): SkillExposeReport => {
  const [homeDir, projectDir] = [options.homeDir ?? os.homedir(), path.resolve(options.projectDir ?? options.rootDir ?? process.cwd())];
  const discovered = createSkillRegistry({ ...options, rootDir: options.rootDir ?? projectDir, homeDir }).list(options.skills);
  const targets = resolveTargets(options, homeDir, projectDir).map((t) => exposeOneTarget(t, discovered, options));
  return { ok: targets.every((t) => t.ok), dryRun: Boolean(options.dryRun), check: Boolean(options.check), targets };
};

/** Validates discovered skills across layers for frontmatter health and runtime compatibility. */
export const runSkillsDoctor = (options: SkillRegistryOptions & { readonly strict?: boolean } = {}): SkillDoctorReport => {
  const [strict, storeDir, skills] = [Boolean(options.strict), resolveSkillStoreDir(options), createSkillRegistry(options).discover()];
  const issues: SkillDoctorIssue[] = skills.flatMap((s) => { const c = evaluateSkillCompatibility(s.compatibility); return c.compatible ? [] : [{ skill: s.name, severity: strict ? 'error' : 'warn', reasons: c.reasons }]; });
  if (strict && skills.length === 0) issues.push({ skill: 'registry', severity: 'error', reasons: ['No skills discovered across workspace, node_modules, or store.'] });
  return { ok: !issues.some((i) => i.severity === 'error'), strict, storeDir, discoveredCount: skills.length, compatibleCount: skills.length - issues.filter((i) => i.skill !== 'registry').length, issues };
};

/** Executes 3-layer sync: optional isolated store bootstrap followed by local harness exposure. */
export const syncSkills = (options: SkillSyncOptions = {}): SkillSyncReport => {
  const bootstrap = options.installDefaults && !options.check ? bootstrapSkillStore({ ...(options.storeDir === undefined ? {} : { storeDir: options.storeDir }), ...(options.homeDir === undefined ? {} : { homeDir: options.homeDir }), ...(options.env === undefined ? {} : { env: options.env }), ...(options.registryUrl === undefined ? {} : { registry: options.registryUrl }), ...(options.packages === undefined ? {} : { packages: options.packages }), ...(options.dryRun === undefined ? {} : { dryRun: options.dryRun }), ...(options.runCommand === undefined ? {} : { runCommand: options.runCommand }) }) : undefined;
  if (bootstrap && !bootstrap.ok) return { ok: false, bootstrap, expose: { ok: false, dryRun: Boolean(options.dryRun), check: Boolean(options.check), targets: [] } };
  const expose = exposeSkills(options);
  return { ok: (bootstrap?.ok ?? true) && expose.ok, ...(bootstrap ? { bootstrap } : {}), expose };
};
