import path from 'node:path';
import { discoverWorkspaces, type WorkspaceManifest } from './workspace-manifest.ts';

export { discoverWorkspaces, type WorkspaceManifest };

/** Supported parallel workspace wave commands. */
export type WorkspaceWaveMode = 'build:packages' | 'build' | 'typecheck:only';

/** Single executable command scheduled inside a parallel wave. */
export interface WaveTask {
  readonly label: string;
  readonly command: string;
  readonly args: readonly string[];
  readonly cwd: string;
}

const buildNpmArgs = (scriptName: string): { readonly command: string; readonly args: readonly string[] } => {
  return process.platform === 'win32'
    ? {
      command: 'cmd.exe', args: [
        '/d',
        '/s',
        '/c',
        'npm',
        'run',
        scriptName,
      ]
    }
    : { command: 'npm', args: ['run', scriptName] };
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
      .map((m) => ({
        label: m.name,
        command: npmTc.command,
        args: npmTc.args,
        cwd: m.dir,
      }));

    const tscBin = path.join(rootDir, 'node_modules', 'typescript', 'bin', 'tsc');
    tasks.push(
      {
        label: 'typecheck:tools',
        command: process.execPath,
        args: [
          tscBin,
          '-p',
          'tools/tsconfig.json',
          '--noEmit',
        ],
        cwd: rootDir,
      },
      {
        label: 'typecheck:tests',
        command: process.execPath,
        args: [
          tscBin,
          '-p',
          'tsconfig.test.json',
          '--noEmit',
        ],
        cwd: rootDir,
      },
    );

    return [tasks];
  }

  const folders = mode === 'build:packages' ? ['packages'] : ['packages', 'examples'];
  const npmBuild = buildNpmArgs('build');
  const manifests = discoverWorkspaces(rootDir, folders).filter((m) => 'build' in m.scripts);

  return computeDependencyWaves(manifests).map((wave) =>
    wave.map((m) => ({
      label: m.name,
      command: npmBuild.command,
      args: npmBuild.args,
      cwd: m.dir,
    })),
  );
};
