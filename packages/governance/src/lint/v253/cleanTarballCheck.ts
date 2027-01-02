import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import { isAllowedLintFile } from '#lint/lintPathUtils.ts';

const RULE_ID = 'RFC-001-CLEAN-NPM-TARBALL';

const REQUIRED_NEGATIVE_FILE_GLOBS = [
  '!dist/**/__tests__/**',
  '!dist/**/__fixtures__/**',
  '!dist/**/*.test.*',
  '!dist/**/*.spec.*',
  '!dist/**/*.tsbuildinfo',
  '!dist/**/*.map',
] as const;

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const collectPublishablePackageDirs = (rootDir: string): string[] => {
  const dirs: string[] = [];
  if (fs.existsSync(path.join(rootDir, PACKAGE_MANIFEST_FILENAME))) dirs.push(rootDir);
  const pkgsDir = path.join(rootDir, 'packages');
  if (fs.existsSync(pkgsDir) && fs.statSync(pkgsDir).isDirectory()) {
    for (const ent of fs.readdirSync(pkgsDir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (ent.isDirectory() && fs.existsSync(path.join(pkgsDir, ent.name, PACKAGE_MANIFEST_FILENAME))) {
        dirs.push(path.join(pkgsDir, ent.name));
      }
    }
  }
  return dirs;
};

/** Validates fail-closed `"files"` allowlists and build `tsconfig.json` test/fixture exclusions. */
export const checkCleanNpmTarballConfig = (
  rootDir: string,
  allowedFiles: ReadonlySet<string>,
): string[] => {
  const resolvedRoot = path.resolve(rootDir);
  const hits: string[] = [];

  for (const dir of collectPublishablePackageDirs(resolvedRoot)) {
    const pkgPath = path.join(dir, PACKAGE_MANIFEST_FILENAME);
    const relPkg = path.relative(resolvedRoot, pkgPath).replace(/\\/g, '/');
    if (isAllowedLintFile(relPkg, allowedFiles)) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    } catch {
      continue;
    }
    if (!isRecord(parsed) || parsed['private'] === true || typeof parsed['name'] !== 'string') continue;

    const files = Array.isArray(parsed['files'])
      ? parsed['files'].filter((x): x is string => typeof x === 'string')
      : [];

    if (files.length === 0) {
      hits.push(`${relPkg}:1: publishable package must define fail-closed "files" array (${RULE_ID})`);
    } else {
      if (files.some((f) => f === 'src' || f === 'src/' || f === './src' || f.startsWith('src/'))) {
        hits.push(`${relPkg}:1: publishable "files" must omit "src" to prevent source leakage (${RULE_ID})`);
      }
      for (const reqNeg of REQUIRED_NEGATIVE_FILE_GLOBS) {
        if (!files.includes(reqNeg)) {
          hits.push(`${relPkg}:1: publishable "files" missing defensive exclusion "${reqNeg}" (${RULE_ID})`);
        }
      }
    }

    const tsconfigPath = path.join(dir, 'tsconfig.json');
    const relTsconfig = path.relative(resolvedRoot, tsconfigPath).replace(/\\/g, '/');

    if (fs.existsSync(tsconfigPath) && !isAllowedLintFile(relTsconfig, allowedFiles)) {
      let tsParsed: unknown = null;
      try {
        tsParsed = JSON.parse(fs.readFileSync(tsconfigPath, 'utf8'));
      } catch (err) {
        hits.push(`${relTsconfig}:1: invalid JSON in build tsconfig.json (${err instanceof Error ? err.message : String(err)})`);
      }

      if (tsParsed !== null) {
        const excl = isRecord(tsParsed) && Array.isArray(tsParsed['exclude'])
          ? tsParsed['exclude'].filter((x): x is string => typeof x === 'string')
          : [];
        if (!excl.some((e) => e.includes('__fixtures__'))) {
          hits.push(`${relTsconfig}:1: build tsconfig.json should exclude "**/__fixtures__/**" (${RULE_ID})`);
        }
      }
    }
  }

  return hits;
};
