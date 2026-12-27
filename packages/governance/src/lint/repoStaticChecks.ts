import fs from 'node:fs';
import path from 'node:path';
import type { ResolvedLintStructureConfig } from '../config/structurePolicyTypes.ts';
import { isAllowedLintFile } from './lintPathUtils.ts';

function readPackageNodeEngine(pkgPath: string): string | null {
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (typeof parsed !== 'object' || parsed === null) return null;

    const engines = Reflect.get(parsed, 'engines');
    if (typeof engines !== 'object' || engines === null) return null;

    const nodeVal = Reflect.get(engines, 'node');
    return typeof nodeVal === 'string' ? nodeVal.trim() : null;
  } catch {
    // Malformed package.json fails install/build checks elsewhere; avoid masking with an uncaught throw.
    return null;
  }
}

/** Verifies single-source `.nvmrc` presence and major-version alignment with `package.json#engines.node`. */
export function checkRuntimeVersionFloor(
  rootDir: string,
  allowedFiles: ReadonlySet<string>,
  policy: ResolvedLintStructureConfig,
): string[] {
  if (!policy.runtimeVersionFloor) return [];

  const pkgPath = path.join(rootDir, 'package.json');
  if (!fs.existsSync(pkgPath)) return [];

  const nvmrcPath = path.join(rootDir, '.nvmrc');
  if (!fs.existsSync(nvmrcPath)) {
    return isAllowedLintFile('.nvmrc', allowedFiles)
      ? []
      : ['.nvmrc:1: missing .nvmrc single-source Node runtime floor (RFC-001-RUNTIME-VERSION-FLOOR-AND-LATEST)'];
  }

  const nvmrcRaw = fs.readFileSync(nvmrcPath, 'utf8').trim();
  const nvmrcMajor = /^v?(\d+)/.exec(nvmrcRaw)?.[1];
  const engineNode = readPackageNodeEngine(pkgPath);
  const engineMajor = engineNode ? /(\d+)/.exec(engineNode)?.[1] : undefined;

  if (!nvmrcMajor || engineMajor !== nvmrcMajor) {
    if (isAllowedLintFile('package.json', allowedFiles)) return [];
    return [`package.json:1: engines.node runtime floor must align with .nvmrc (${nvmrcRaw}) (RFC-001-RUNTIME-VERSION-FLOOR-AND-LATEST)`];
  }

  return [];
}

function collectTestReadmes(rootDir: string, relBase: string, skipDirs: ReadonlySet<string>, hits: string[]): void {
  const dir = path.join(rootDir, relBase);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory() || skipDirs.has(entry.name)) continue;

    const childRel = `${relBase}/${entry.name}`;
    if (entry.name === '__tests__') {
      if (fs.existsSync(path.join(rootDir, childRel, 'README.md'))) {
        hits.push(`${childRel}/README.md:1: boilerplate README.md inside __tests__/ is discouraged (RFC-001-DIRECTORY-LANDING-README)`);
      }
      continue;
    }

    collectTestReadmes(rootDir, childRel, skipDirs, hits);
  }
}

/** Verifies curated `docs/` and workspace `packages/<pkg>/` roots provide `README.md`, with none in `__tests__/`. */
export function checkDirectoryLandingReadmes(
  rootDir: string,
  skipDirs: ReadonlySet<string>,
  allowedDirs: ReadonlySet<string>,
  allowedFiles: ReadonlySet<string>,
  policy: ResolvedLintStructureConfig,
): string[] {
  if (!policy.directoryLandingReadmes) return [];

  const hits: string[] = [];
  const docsDir = path.join(rootDir, 'docs');
  if (fs.existsSync(docsDir) && fs.statSync(docsDir).isDirectory() && !allowedDirs.has('docs')) {
    const entries = fs.readdirSync(docsDir).filter((n) => !n.startsWith('.') && !skipDirs.has(n));
    if (entries.length >= 2 && !fs.existsSync(path.join(docsDir, 'README.md'))) {
      hits.push('docs: missing landing README.md in curated docs directory (RFC-001-DIRECTORY-LANDING-README)');
    }
  }

  const packagesDir = path.join(rootDir, 'packages');
  if (fs.existsSync(packagesDir) && fs.statSync(packagesDir).isDirectory()) {
    for (const pkg of fs.readdirSync(packagesDir, { withFileTypes: true })) {
      const relPkg = `packages/${pkg.name}`;
      if (!pkg.isDirectory() || skipDirs.has(pkg.name) || allowedDirs.has(relPkg)) continue;

      if (fs.existsSync(path.join(packagesDir, pkg.name, 'package.json')) && !fs.existsSync(path.join(packagesDir, pkg.name, 'README.md'))) {
        hits.push(`${relPkg}: missing landing README.md in workspace package root (RFC-001-DIRECTORY-LANDING-README)`);
      }
    }
  }

  const testHits: string[] = [];
  collectTestReadmes(rootDir, 'src', skipDirs, testHits);
  collectTestReadmes(rootDir, 'packages', skipDirs, testHits);
  for (const hit of testHits) {
    const file = hit.split(':')[0] ?? '';
    if (!isAllowedLintFile(file, allowedFiles)) hits.push(hit);
  }

  return hits;
}
