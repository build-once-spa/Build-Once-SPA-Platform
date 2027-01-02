import fs from 'node:fs';
import path from 'node:path';

/** Discovered workspace package metadata used for topological wave scheduling. */
export interface WorkspaceManifest {
  readonly name: string;
  readonly dir: string;
  readonly relDir: string;
  readonly scripts: Readonly<Record<string, string>>;
  readonly internalDeps: readonly string[];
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
