#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { checkWorkspaceSubpathExports } from '@build-once-spa/governance/lint';

const isJsonObject = (value: unknown): value is object => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const getField = (obj: unknown, key: string): unknown => {
  if (!isJsonObject(obj)) return undefined;
  const hit = Object.entries(obj).find(([k]) => k === key);
  return hit ? hit[1] : undefined;
};

const getStringField = (obj: unknown, key: string): string | undefined => {
  const val = getField(obj, key);
  return typeof val === 'string' ? val : undefined;
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const main = async (): Promise<void> => {
  const errors: string[] = [];

  const changesetConfigPath = path.join(REPO_ROOT, '.changeset', 'config.json');
  const changesetConfig: unknown = JSON.parse(
    await fs.readFile(changesetConfigPath, 'utf8'),
  );
  if (getStringField(changesetConfig, 'access') !== 'public') {
    errors.push('.changeset/config.json: "access" must be "public"');
  }
  if (getStringField(changesetConfig, 'baseBranch') !== 'main') {
    errors.push('.changeset/config.json: "baseBranch" must be "main"');
  }

  const packagesDir = path.join(REPO_ROOT, 'packages');
  const dirs = (await fs.readdir(packagesDir, { withFileTypes: true }))
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const checked: string[] = [];
  for (const dir of dirs) {
    const pkgPath = path.join(packagesDir, dir, 'package.json');
    const pkg: unknown = JSON.parse(await fs.readFile(pkgPath, 'utf8'));
    const pkgName = getStringField(pkg, 'name');
    const pkgVersion = getStringField(pkg, 'version');

    const publishAccess = getStringField(getField(pkg, 'publishConfig'), 'access');
    const repoDirectory = getStringField(getField(pkg, 'repository'), 'directory');
    const filesField = getField(pkg, 'files');
    const exportsField = getField(pkg, 'exports');
    const rootExport = getField(exportsField, '.');
    const keywordsField = getField(pkg, 'keywords');

    if (!pkgName?.startsWith('@build-once-spa/')) {
      errors.push(`${dir}: package name must be scoped under @build-once-spa/`);
    }
    if (getStringField(pkg, 'license') !== 'MIT') {
      errors.push(`${dir}: license must be MIT`);
    }

    if (publishAccess !== 'public') {
      errors.push(`${dir}: publishConfig.access must be "public"`);
    }
    if (typeof getField(pkg, 'sideEffects') !== 'boolean' && !Array.isArray(getField(pkg, 'sideEffects'))) {
      errors.push(`${dir}: sideEffects must be explicitly declared`);
    }

    if (repoDirectory !== `packages/${dir}`) {
      errors.push(`${dir}: repository.directory must be "packages/${dir}"`);
    }
    if (!getStringField(pkg, 'homepage') || !getStringField(getField(pkg, 'bugs'), 'url')) {
      errors.push(`${dir}: homepage and bugs.url must be declared`);
    }
    if (!Array.isArray(keywordsField) || keywordsField.length === 0) {
      errors.push(`${dir}: keywords must be a non-empty array`);
    }

    if (!Array.isArray(filesField) || !filesField.includes('dist')) {
      errors.push(`${dir}: files whitelist must include "dist"`);
    }
    if (!getStringField(rootExport, 'import') || !getStringField(rootExport, 'types')) {
      errors.push(`${dir}: exports["."] must declare both "import" and "types"`);
    }
    if (getStringField(exportsField, './package.json') !== './package.json') {
      errors.push(`${dir}: exports["./package.json"] must be "./package.json"`);
    }

    checked.push(`${pkgName ?? dir}@${pkgVersion ?? '0.0.0'}`);
  }

  const subpathRes = checkWorkspaceSubpathExports(ts, REPO_ROOT);
  errors.push(...subpathRes.violations);

  if (errors.length > 0) {
    console.error(`Publish readiness check failed:\n${errors.map((e) => `  - ${e}`).join('\n')}`);
    process.exit(1);
  }

  console.log(
    JSON.stringify(
      {
        ok: true,
        changesetConfig: '.changeset/config.json',
        publishablePackages: checked,
      },
      null,
      2,
    ),
  );
};

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
