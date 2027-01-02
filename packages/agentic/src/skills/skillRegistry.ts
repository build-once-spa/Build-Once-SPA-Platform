import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import { readSkillsRuntimeEnv } from './defaults.ts';
import { parseSkillFrontmatter } from './frontmatter.ts';
import type {
  DiscoveredSkill,
  SkillProvider,
  SkillRegistry,
  SkillRegistryOptions,
  SkillSourceKind,
} from './types.ts';

const isObj = (val: unknown): val is Record<string, unknown> => typeof val === 'object' && val !== null && !Array.isArray(val);
const readJsonSafe = (filePath: string): Record<string, unknown> | null => {
  if (!existsSync(filePath)) return null;
  try {
    const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
    return isObj(parsed) ? parsed : null;
  }
  catch { return null; } // Ignore malformed manifests during passive multi-layer discovery.
};
const listDirs = (dir: string, allowSymlink: boolean): string[] => existsSync(dir) && statSync(dir).isDirectory()
  ? readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() || (allowSymlink && e.isSymbolicLink())).map((e) => path.join(dir, e.name)).sort() : [];

const scanSkillsDir = (dir: string, sourceKind: SkillSourceKind, packageName?: string): DiscoveredSkill[] => {
  if (!existsSync(dir) || !statSync(dir).isDirectory()) return [];

  const direct = path.join(dir, 'SKILL.md');
  const entries = existsSync(direct) ? [direct] : listDirs(dir, true).map((d) => path.join(d, 'SKILL.md')).filter(existsSync);

  return entries.flatMap((entry) => {
    const p = parseSkillFrontmatter(readFileSync(entry, 'utf8'));
    return p.ok && p.frontmatter ? [{
      name: p.frontmatter.name,
      description: p.frontmatter.description,
      dir: path.dirname(entry),
      entryPath: entry,
      sourceKind,
      ...(packageName ? { packageName } : {}),
      frontmatter: p.frontmatter,
      compatibility: p.compatibility,
    }] : [];
  });
};

const extractSkillPaths = (val: unknown): string[] =>
  Array.isArray(val) ? val.flatMap((x) => typeof x === 'string' ? [x] : isObj(x) && typeof x['path'] === 'string' ? [x['path']] : []) : [];

const pkgSkillDirs = (pkgDir: string, pkg: Record<string, unknown>): string[] => {
  const dirs: string[] = [];
  const as = pkg['agentskills'];
  if (typeof as === 'string') dirs.push(as);
  else if (Array.isArray(as)) dirs.push(...extractSkillPaths(as));
  else if (isObj(as)) {
    if (typeof (as['dir'] ?? as['skillsDir']) === 'string') dirs.push(String(as['dir'] ?? as['skillsDir']));
    dirs.push(...extractSkillPaths(as['skills']));
  }
  const skillsExp = isObj(pkg['exports']) ? pkg['exports']['./skills'] : undefined;
  if (typeof skillsExp === 'string' && !/\.(?:ts|js)$/.test(skillsExp)) dirs.push(skillsExp);
  return [...new Set(dirs.map((d) => path.resolve(pkgDir, d)))];
};

const scanPkgs = (pkgDirs: readonly string[], sourceKind: SkillSourceKind): DiscoveredSkill[] =>
  pkgDirs.flatMap((d) => {
    const pkg = readJsonSafe(path.join(d, PACKAGE_MANIFEST_FILENAME));
    return pkg ? pkgSkillDirs(d, pkg).flatMap((sd) => scanSkillsDir(sd, sourceKind, typeof pkg['name'] === 'string' ? pkg['name'] : path.basename(d))) : [];
  });
const collectNodeModulesPkgs = (nmDir: string): string[] => listDirs(nmDir, true).flatMap((p) => path.basename(p).startsWith('@') ? listDirs(p, true) : path.basename(p).startsWith('.') ? [] : [p]);
const collectWorkspacePkgs = (rootDir: string): string[] => {
  const rootPkg = readJsonSafe(path.join(rootDir, PACKAGE_MANIFEST_FILENAME));
  const rawWs = rootPkg && Array.isArray(rootPkg['workspaces']) ? rootPkg['workspaces'] : ['packages/*'];
  return rawWs.filter((e): e is string => typeof e === 'string').flatMap((e) => e.endsWith('/*') ? listDirs(path.resolve(rootDir, e.slice(0, -2)), false) : [path.resolve(rootDir, e)]);
};

/** Resolves the isolated skill store directory (`--store-dir` > `AGENTIC_SKILL_STORE_DIR` > `~/.cache/build-once-agentic/skill-store`). */
export const resolveSkillStoreDir = (options: { readonly storeDir?: string; readonly homeDir?: string; readonly env?: NodeJS.ProcessEnv } = {}): string => {
  const fromEnv = (options.env ?? readSkillsRuntimeEnv())['AGENTIC_SKILL_STORE_DIR']?.trim();
  return options.storeDir?.trim() ? path.resolve(options.storeDir) : fromEnv ? path.resolve(fromEnv) : path.join(options.homeDir ?? os.homedir(), '.cache', 'build-once-agentic', 'skill-store');
};

/** Creates a lazy, zero-import-side-effect `SkillProvider` for a given layer. */
export const createSkillProvider = (kind: SkillSourceKind, targetPath: string): SkillProvider => ({
  kind, label: `${kind}:${targetPath}`,
  discover: () => kind === 'from' ? scanSkillsDir(targetPath, 'from') : kind === 'workspace' ? scanPkgs(collectWorkspacePkgs(targetPath), 'workspace') : scanPkgs(collectNodeModulesPkgs(path.join(targetPath, 'node_modules')), kind),
});

/** Creates a zero-side-effect multi-layer `SkillRegistry` (`from` > `workspace` > `node_modules` > `store`). */
export const createSkillRegistry = (options: SkillRegistryOptions = {}): SkillRegistry => {
  const rootDir = path.resolve(options.rootDir ?? process.cwd());
  const storeDir = resolveSkillStoreDir({
    ...(options.storeDir === undefined ? {} : { storeDir: options.storeDir }),
    ...(options.homeDir === undefined ? {} : { homeDir: options.homeDir }),
    ...(options.env === undefined ? {} : { env: options.env }),
  });
  const providers: SkillProvider[] = [
    ...(options.fromDirs ?? []).map((dir) => createSkillProvider('from', path.resolve(rootDir, dir))),
    createSkillProvider('workspace', rootDir),
    createSkillProvider('node_modules', rootDir),
    createSkillProvider('store', storeDir),
  ];

  const discover = (): readonly DiscoveredSkill[] => {
    const seen = new Map<string, DiscoveredSkill>();
    for (const p of providers) for (const s of p.discover()) if (!seen.has(s.name)) seen.set(s.name, s);
    return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
  };

  return {
    providers,
    discover,
    list: (names?: readonly string[]) => (names?.length ? discover().filter((s) => names.includes(s.name)) : discover()),
    get: (name: string) => discover().find((s) => s.name === name),
  };
};

/** Discovers skills across all configured layers using `createSkillRegistry`. */
export const discoverSkills = (options: SkillRegistryOptions = {}): readonly DiscoveredSkill[] => createSkillRegistry(options).discover();
