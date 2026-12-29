import fs from 'node:fs';
import path from 'node:path';

/** Supported parallel workspace wave commands. */
export type WorkspaceWaveMode = 'build:packages' | 'build' | 'typecheck:only';

/** Discovered workspace package metadata used for topological wave scheduling. */
export interface WorkspaceManifest {
  readonly name: string;
  readonly dir: string;
  readonly relDir: string;
  readonly scripts: Readonly<Record<string, string>>;
  readonly internalDeps: readonly string[];
}

/** Single executable command scheduled inside a parallel wave. */
export interface WaveTask {
  readonly label: string;
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd: string;
}

const asRecord = (value: unknown): Record<string, unknown> | undefined => {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value))
    : undefined;
};

const readStringMap = (obj: unknown): Record<string, string> => {
  const rec = asRecord(obj);
  if (!rec) return {};

  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(rec)) {
    if (typeof v === 'string') out[k] = v;
  }

  return out;
};

const buildNpmArgs = (scriptName: string): { readonly command: string; readonly args: readonly string[] } => {
  return process.platform === 'win32'
    ? { command: 'cmd.exe', args: ['/d', '/s', '/c', 'npm', 'run', scriptName] }
    : { command: 'npm', args: ['run', scriptName] };
};

const readWorkspaceManifest = (dir: string, relDir: string): WorkspaceManifest | undefined => {
  const pkgPath = path.join(dir, 'package.json');
  if (!fs.existsSync(pkgPath)) return undefined;

  const parsed = asRecord(JSON.parse(fs.readFileSync(pkgPath, 'utf8')));
  const name = parsed && typeof parsed['name'] === 'string' ? parsed['name'] : undefined;
  if (!parsed || !name) return undefined;

  const depKeys = new Set<string>([
    ...Object.keys(readStringMap(parsed['dependencies'])),
    ...Object.keys(readStringMap(parsed['devDependencies'])),
    ...Object.keys(readStringMap(parsed['peerDependencies'])),
  ]);

  return {
    name,
    dir,
    relDir,
    scripts: readStringMap(parsed['scripts']),
    internalDeps: [...depKeys].filter((dep) => dep !== name),
  };
};

/** Discovers workspace manifests under the given relative parent folders (e.g. `packages`, `examples`). */
export const discoverWorkspaces = (rootDir: string, folders: readonly string[]): WorkspaceManifest[] => {
  const out: WorkspaceManifest[] = [];

  for (const folder of folders) {
    const parentDir = path.join(rootDir, folder);
    if (!fs.existsSync(parentDir)) continue;

    const entries = fs.readdirSync(parentDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;

      const manifest = readWorkspaceManifest(path.join(parentDir, entry.name), `${folder}/${entry.name}`);
      if (manifest) out.push(manifest);
    }
  }

  return out;
};

/** Groups workspaces into deterministic topological dependency waves. */
export const computeDependencyWaves = (manifests: readonly WorkspaceManifest[]): WorkspaceManifest[][] => {
  const names = new Set(manifests.map((m) => m.name));
  const remaining = new Map(manifests.map((m) => [m.name, m]));
  const completed = new Set<string>();
  const waves: WorkspaceManifest[][] = [];

  while (remaining.size > 0) {
    const ready = [...remaining.values()]
      .filter((m) => m.internalDeps.filter((d) => names.has(d)).every((d) => completed.has(d)))
      .sort((a, b) => a.relDir.localeCompare(b.relDir));

    if (ready.length === 0) {
      throw new Error(`Circular or unresolved workspace dependency among: ${[...remaining.keys()].join(', ')}`);
    }

    waves.push(ready);
    for (const item of ready) {
      remaining.delete(item.name);
      completed.add(item.name);
    }
  }

  return waves;
};

/** Builds ordered parallel task waves for `build:packages`, `build`, or `typecheck:only`. */
export const planWorkspaceWaves = (rootDir: string, mode: WorkspaceWaveMode): WaveTask[][] => {
  if (mode === 'typecheck:only') {
    const npmTc = buildNpmArgs('typecheck');
    const tasks: WaveTask[] = discoverWorkspaces(rootDir, ['packages', 'examples'])
      .filter((m) => 'typecheck' in m.scripts)
      .map((m) => ({ label: m.name, command: npmTc.command, args: npmTc.args, cwd: m.dir }));

    const tscBin = path.join(rootDir, 'node_modules', 'typescript', 'bin', 'tsc');
    tasks.push(
      { label: 'typecheck:tools', command: process.execPath, args: [tscBin, '-p', 'tools/tsconfig.json', '--noEmit'], cwd: rootDir },
      { label: 'typecheck:tests', command: process.execPath, args: [tscBin, '-p', 'tsconfig.test.json', '--noEmit'], cwd: rootDir },
    );

    return [tasks];
  }

  const folders = mode === 'build:packages' ? ['packages'] : ['packages', 'examples'];
  const npmBuild = buildNpmArgs('build');
  const manifests = discoverWorkspaces(rootDir, folders).filter((m) => 'build' in m.scripts);

  return computeDependencyWaves(manifests).map((wave) =>
    wave.map((m) => ({ label: m.name, command: npmBuild.command, args: npmBuild.args, cwd: m.dir })),
  );
};
