import { DTS_EXTENSION, PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintStructureConfig } from '../config/types/structurePolicy.ts';

const STANDARD_EXPORT_CONDITIONS = new Set([
  'import', 'require', 'default', 'types', 'node', 'node-addons', 'browser',
  'development', 'production', 'module', 'deno', 'bun', 'react-native', 'electron',
]);
const SKIP_SCAN_DIRS = new Set([
  'node_modules',
  'dist',
  'dist-lib',
  'dist-legacy',
  '.git',
  'coverage',
]);

const isPlainRecord = (val: unknown): val is Record<string, unknown> =>
  typeof val === 'object' && val !== null && !Array.isArray(val);

const collectConditionsFromExports = (node: unknown, out: Set<string>): void => {
  if (!isPlainRecord(node)) return;
  for (const [key, value] of Object.entries(node)) {
    if (typeof value === 'string') {
      if (!key.startsWith('.') && !STANDARD_EXPORT_CONDITIONS.has(key) && value.startsWith('./src/')) out.add(key);
    } else if (isPlainRecord(value)) {
      collectConditionsFromExports(value, out);
    }
  }
};

const collectWorkspaceSourceConditions = (rootDir: string): string[] => {
  const packagesDir = path.join(rootDir, 'packages');
  if (!fs.existsSync(packagesDir) || !fs.statSync(packagesDir).isDirectory()) return [];

  const conditions = new Set<string>();
  for (const entry of fs.readdirSync(packagesDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
    const pkgPath = path.join(packagesDir, entry.name, PACKAGE_MANIFEST_FILENAME);
    if (!fs.existsSync(pkgPath)) continue;
    try {
      const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      if (isPlainRecord(parsed) && 'exports' in parsed) collectConditionsFromExports(parsed['exports'], conditions);
    } catch { continue; }
  }
  return [...conditions].sort();
};

const readCustomConditions = (
  ts: typeof TsModule,
  configPath: string,
  seen: Set<string>,
): { readonly ok: boolean; readonly error?: string; readonly conditions: readonly string[] } => {
  const canonical = path.resolve(configPath);
  if (seen.has(canonical)) return { ok: true, conditions: [] };
  seen.add(canonical);

  const parsed = ts.parseConfigFileTextToJson(canonical, fs.readFileSync(canonical, 'utf8'));
  if (parsed.error || !isPlainRecord(parsed.config)) return {
    ok: false,
    error: 'invalid JSON/JSONC configuration',
    conditions: [],
  };

  let conditions: string[] = [];
  const ext = parsed.config['extends'];
  const extList = typeof ext === 'string' ? [ext] : Array.isArray(ext) ? ext.filter((v): v is string => typeof v === 'string') : [];

  for (const relExt of extList) {
    if (!relExt.startsWith('.')) continue;
    const target = path.resolve(path.dirname(canonical), relExt.endsWith('.json') ? relExt : `${relExt}.json`);
    if (!fs.existsSync(target)) continue;
    const parent = readCustomConditions(ts, target, seen);
    if (!parent.ok) return parent;
    conditions = [...parent.conditions];
  }

  const own = isPlainRecord(parsed.config['compilerOptions']) ? parsed.config['compilerOptions'] : null;
  if (own && Array.isArray(own['customConditions'])) {
    conditions = own['customConditions'].filter((v): v is string => typeof v === 'string');
  }
  return { ok: true, conditions };
};

const hasTsFiles = (dir: string): boolean => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_SCAN_DIRS.has(entry.name) || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory() && hasTsFiles(full)) return true;
    if (entry.isFile() && (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) && !entry.name.endsWith(DTS_EXTENSION)) return true;
  }
  return false;
};

/** Validates workspace custom source conditions in `tsconfig.test.json` and `apps/<app>/tsconfig.json` IDE discoverability. */
export const checkWorkspaceSourceConditions = (
  ts: typeof TsModule, rootDir: string, policy: ResolvedLintStructureConfig,
): string[] => {
  if (!policy.strictTsConfig) return [];
  const sourceConditions = collectWorkspaceSourceConditions(rootDir);
  if (sourceConditions.length === 0) return [];

  const hits: string[] = [];
  const targetConfigs: string[] = [];
  if (fs.existsSync(path.join(rootDir, 'tsconfig.test.json'))) targetConfigs.push('tsconfig.test.json');

  const appsDir = path.join(rootDir, 'apps');
  if (fs.existsSync(appsDir) && fs.statSync(appsDir).isDirectory()) {
    for (const entry of fs.readdirSync(appsDir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const appDir = path.join(appsDir, entry.name);
      if (fs.existsSync(path.join(appDir, 'tsconfig.json'))) targetConfigs.push(`apps/${entry.name}/tsconfig.json`);
      else if (hasTsFiles(appDir)) hits.push(`apps/${entry.name}: missing local tsconfig.json for IDE discoverability (RFC-001-STRICT-TSCONFIG)`);
    }
  }

  for (const relConfig of targetConfigs) {
    const res = readCustomConditions(ts, path.join(rootDir, relConfig), new Set());
    if (!res.ok) {
      hits.push(`${relConfig}: ${res.error ?? 'invalid JSON/JSONC configuration'} (RFC-001-STRICT-TSCONFIG)`);
      continue;
    }
    for (const cond of sourceConditions) {
      if (!res.conditions.includes(cond)) hits.push(`${relConfig}: missing compilerOptions.customConditions entry "${cond}" (RFC-001-STRICT-TSCONFIG)`);
    }
  }
  return hits;
};
