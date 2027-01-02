import { execFileSync } from 'node:child_process';
import { STDIO_MODE } from '@build-once-spa/contracts/cli';
import path from 'node:path';
import { toObjectMap } from '#lint/encapsulation/specifierHelpers.ts';
import { collectDeclaredDependencyRanges } from './exportsCheckHelpers.ts';

/** Baseline manifest snapshot used to detect `exports` expansion without range bumps. */
export interface WorkspaceExportsBaselineManifest {
  readonly version?: string;
  readonly exportsKeys?: readonly string[];
  readonly dependencies?: Readonly<Record<string, string>>;
}

/** Reads a baseline `package.json` snapshot from `git show <baseRef>:<relPkgJson>` when available. */
export const readGitBaselineManifest = (
  rootDir: string,
  baseRef: string,
  relPkgJson: string,
): WorkspaceExportsBaselineManifest | null => {
  const normalizedRel = relPkgJson.split(path.sep).join('/');
  try {
    const raw = execFileSync('git', ['show', `${baseRef}:${normalizedRel}`], {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: [STDIO_MODE.IGNORE, STDIO_MODE.PIPE, STDIO_MODE.IGNORE],
    });
    const parsed = toObjectMap(JSON.parse(raw));
    if (!parsed) return null;

    const versionRaw = parsed.get('version');
    const exportsMap = toObjectMap(parsed.get('exports'));
    const deps = collectDeclaredDependencyRanges(parsed);
    const depObj: Record<string, string> = {};
    for (const [k, v] of deps.entries()) depObj[k] = v;

    return {
      ...(typeof versionRaw === 'string' ? { version: versionRaw } : {}),
      ...(exportsMap ? { exportsKeys: [...exportsMap.keys()] } : {}),
      dependencies: depObj,
    };
  } catch {
    return null;
  }
};
