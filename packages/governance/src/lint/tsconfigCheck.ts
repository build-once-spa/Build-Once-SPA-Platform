import fs from 'node:fs';
import path from 'node:path';
import type * as TsModule from 'typescript';
import type { ResolvedLintStructureConfig } from '../config/types/structurePolicy.ts';

const isPlainRecord = (val: unknown): val is Record<string, unknown> => {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
};

const readResolvedCompilerOptions = (
  ts: typeof TsModule,
  configPath: string,
  seen: Set<string>,
): { readonly ok: boolean; readonly error?: string; readonly options: Record<string, unknown> } => {
  const canonical = path.resolve(configPath);
  if (seen.has(canonical)) return { ok: true, options: {} };
  seen.add(canonical);

  const rawText = fs.readFileSync(canonical, 'utf8');
  const parsed = ts.parseConfigFileTextToJson(canonical, rawText);
  if (parsed.error || !isPlainRecord(parsed.config)) {
    return { ok: false, error: 'invalid JSON/JSONC configuration', options: {} };
  }

  let merged: Record<string, unknown> = {};
  const ext = parsed.config['extends'];
  const extList = typeof ext === 'string' ? [ext] : Array.isArray(ext) ? ext.filter((v): v is string => typeof v === 'string') : [];

  for (const relExt of extList) {
    if (!relExt.startsWith('.')) continue;
    const target = path.resolve(path.dirname(canonical), relExt.endsWith('.json') ? relExt : `${relExt}.json`);
    if (!fs.existsSync(target)) continue;
    const parent = readResolvedCompilerOptions(ts, target, seen);
    if (!parent.ok) return parent;
    merged = { ...merged, ...parent.options };
  }

  const own = parsed.config['compilerOptions'];
  if (isPlainRecord(own)) merged = { ...merged, ...own };
  return { ok: true, options: merged };
};

const collectAdditionalTsConfigs = (rootDir: string, primary: string): string[] => {
  const configs: string[] = [];
  if (primary !== 'tsconfig.test.json' && fs.existsSync(path.join(rootDir, 'tsconfig.test.json'))) {
    configs.push('tsconfig.test.json');
  }

  for (const parent of ['apps', 'packages'] as const) {
    const parentDir = path.join(rootDir, parent);
    if (!fs.existsSync(parentDir) || !fs.statSync(parentDir).isDirectory()) continue;
    for (const entry of fs.readdirSync(parentDir, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('.')) continue;
      const relPath = `${parent}/${entry.name}/tsconfig.json`;
      if (fs.existsSync(path.join(rootDir, relPath))) configs.push(relPath);
    }
  }

  return configs.sort();
};

/** Validates `tsconfig.json` (or `tsconfig.base.json`) strict compiler flags and rejects flag downgrades in test/workspace tsconfigs. */
export const checkStrictTsConfig = (
  ts: typeof TsModule,
  rootDir: string,
  policy: ResolvedLintStructureConfig,
): string[] => {
  if (!policy.strictTsConfig) return [];

  const primary = fs.existsSync(path.join(rootDir, 'tsconfig.json'))
    ? 'tsconfig.json'
    : fs.existsSync(path.join(rootDir, 'tsconfig.base.json'))
      ? 'tsconfig.base.json'
      : null;
  if (!primary) return [];

  const resolved = readResolvedCompilerOptions(ts, path.join(rootDir, primary), new Set());
  if (!resolved.ok) {
    return [`${primary}: ${resolved.error ?? 'invalid JSON/JSONC configuration'} (RFC-001-STRICT-TSCONFIG)`];
  }
  if (Object.keys(resolved.options).length === 0) {
    return [`${primary}: missing compilerOptions block (RFC-001-STRICT-TSCONFIG)`];
  }

  const hits: string[] = [];
  for (const flag of policy.requiredTsCompilerFlags) {
    if (resolved.options[flag] !== true) {
      hits.push(`${primary}: missing strict compilerOptions.${flag}: true (RFC-001-STRICT-TSCONFIG)`);
    }
  }

  for (const relPath of collectAdditionalTsConfigs(rootDir, primary)) {
    const sub = readResolvedCompilerOptions(ts, path.join(rootDir, relPath), new Set());
    if (!sub.ok) {
      hits.push(`${relPath}: ${sub.error ?? 'invalid JSON/JSONC configuration'} (RFC-001-STRICT-TSCONFIG)`);
      continue;
    }
    for (const flag of policy.requiredTsCompilerFlags) {
      if (sub.options[flag] === false) {
        hits.push(`${relPath}: strict compilerOptions.${flag} cannot be downgraded to false (RFC-001-STRICT-TSCONFIG)`);
      }
    }
  }

  return hits;
};
