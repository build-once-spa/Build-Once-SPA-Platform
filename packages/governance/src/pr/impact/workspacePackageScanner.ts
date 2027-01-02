import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';

/** Workspace package manifest metadata used for transitive impact analysis. */
export interface WorkspacePackageManifest {
  readonly name: string;
  readonly dir: string;
  readonly dependencies: readonly string[];
}

const WORKSPACE_ROOT_DIRS = ['packages', 'apps'] as const;
const DEP_SECTIONS = [
  'dependencies',
  'devDependencies',
  'peerDependencies',
  'optionalDependencies',
] as const;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const collectPackageDeps = (manifest: Record<string, unknown>): readonly string[] => {
  const deps = new Set<string>();
  for (const section of DEP_SECTIONS) {
    const block = manifest[section];
    if (!isRecord(block)) continue;
    for (const depName of Object.keys(block)) deps.add(depName);
  }
  return [...deps];
};

/** Scans `packages/` and `apps/` under `rootDir` for workspace package manifests. */
export const scanWorkspacePackages = (rootDir: string): WorkspacePackageManifest[] => {
  const manifests: WorkspacePackageManifest[] = [];
  for (const groupDir of WORKSPACE_ROOT_DIRS) {
    const absGroup = path.join(rootDir, groupDir);
    if (!fs.existsSync(absGroup)) continue;

    for (const entry of fs.readdirSync(absGroup, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const pkgJsonPath = path.join(absGroup, entry.name, PACKAGE_MANIFEST_FILENAME);
      if (!fs.existsSync(pkgJsonPath)) continue;

      try {
        const parsed: unknown = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
        if (!isRecord(parsed)) continue;

        const pkgName = parsed['name'];
        if (typeof pkgName !== 'string' || pkgName.trim().length === 0) continue;

        manifests.push({
          name: pkgName.trim(),
          dir: `${groupDir}/${entry.name}`,
          dependencies: collectPackageDeps(parsed),
        });
      } catch {
        continue;
      }
    }
  }
  return manifests.sort((a, b) => a.name.localeCompare(b.name));
};
