import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DEFAULT_GOVERNANCE_CONFIG } from './defaults/governanceDefaults.ts';
import { mergeGovernanceConfig } from './merge/mergeConfig.ts';
import { GOVERNANCE_PRESETS } from './merge/presets.ts';
import type { ConditionalPrBodySectionConfig } from './types/changesetPolicy.ts';
import type { GovernanceConfig } from './types/governance.ts';
import type { ResolvedGovernanceConfig } from './types/resolved.ts';

/** Ordered list of config filenames searched in a repository root before falling back to `package.json`. */
export const CONFIG_FILE_CANDIDATES: readonly string[] = Object.freeze([
  'build-once-spa.config.ts',
  'build-once-spa.config.mjs',
  'build-once-spa.config.json',
]);

/** Loaded governance configuration together with provenance metadata. */
export interface LoadedGovernanceConfig {
  readonly config: ResolvedGovernanceConfig & { readonly conditionalPrBodySections?: readonly ConditionalPrBodySectionConfig[] };
  readonly sourcePath: string | null;
  readonly sourceKind: 'ts' | 'mjs' | 'json' | 'package-json' | 'default';
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const isGovernanceConfig = (value: unknown): value is GovernanceConfig => {
  return isRecord(value);
};

/** Identity helper providing full TypeScript autocomplete inside `build-once-spa.config.ts`. */
export const defineGovernanceConfig = (config: GovernanceConfig): GovernanceConfig => {
  return config;
};

const importRawConfigFile = async (filePath: string): Promise<GovernanceConfig> => {
  if (filePath.endsWith('.json')) {
    const parsed: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!isGovernanceConfig(parsed)) {
      throw new Error(`Governance config at ${filePath} must be a JSON object.`);
    }
    return parsed;
  }

  const mod: unknown = await import(pathToFileURL(filePath).href);
  const exported: unknown = isRecord(mod) ? mod['default'] : undefined;

  if (typeof exported === 'function') {
    const result: unknown = await exported();
    if (!isGovernanceConfig(result)) {
      throw new Error(`Governance config factory at ${filePath} must return a config object.`);
    }
    return result;
  }

  if (!isGovernanceConfig(exported)) {
    throw new Error(`Governance config at ${filePath} must default-export a config object.`);
  }

  return exported;
};

const readPackageJsonConfig = (rootDir: string): {
  config: GovernanceConfig;
  sourcePath: string;
} | null => {
  const pkgPath = path.join(rootDir, PACKAGE_MANIFEST_FILENAME);
  if (!fs.existsSync(pkgPath)) return null;

  const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const rawConfig: unknown = isRecord(parsed) ? parsed['buildOnceSpa'] : undefined;
  if (!isGovernanceConfig(rawConfig)) return null;

  return { config: rawConfig, sourcePath: pkgPath };
};

const resolveExtendedConfig = async (
  raw: GovernanceConfig,
  baseDir: string,
  seen: Set<string>,
): Promise<ResolvedGovernanceConfig & { conditionalPrBodySections?: readonly ConditionalPrBodySectionConfig[] }> => {
  let resolved: ResolvedGovernanceConfig & { conditionalPrBodySections?: readonly ConditionalPrBodySectionConfig[] } = DEFAULT_GOVERNANCE_CONFIG;

  if (raw.extends) {
    const extPath = raw.extends.startsWith('.')
      ? path.resolve(baseDir, raw.extends)
      : raw.extends;

    if (seen.has(extPath)) {
      throw new Error(`Circular governance config extends detected at ${extPath}`);
    }

    seen.add(extPath);
    const parentRaw = await importRawConfigFile(extPath);
    resolved = await resolveExtendedConfig(parentRaw, path.dirname(extPath), seen);
  }

  for (const presetName of raw.presets ?? []) {
    const preset = GOVERNANCE_PRESETS[presetName];
    if (preset) resolved = mergeGovernanceConfig(resolved, preset);
  }

  const sections = raw.changesetPolicy?.conditionalPrBodySections ?? raw.prPolicy?.conditionalPrBodySections ?? resolved.conditionalPrBodySections;
  const merged = mergeGovernanceConfig(resolved, raw);
  return sections === undefined ? merged : { ...merged, conditionalPrBodySections: sections };
};

const classifySourceKind = (filePath: string): 'ts' | 'mjs' | 'json' => {
  if (filePath.endsWith('.ts')) return 'ts';
  if (filePath.endsWith('.mjs')) return 'mjs';
  return 'json';
};

/** Loads governance config from `.ts`, `.mjs`, `.json`, or `package.json#buildOnceSpa`. */
export const loadGovernanceConfig = async (
  rootDir: string,
  explicitPath?: string,
): Promise<LoadedGovernanceConfig> => {
  const resolvedRoot = path.resolve(rootDir);

  if (explicitPath) {
    const target = path.resolve(resolvedRoot, explicitPath);
    const raw = await importRawConfigFile(target);
    const config = await resolveExtendedConfig(raw, path.dirname(target), new Set([target]));

    return { config, sourcePath: target, sourceKind: classifySourceKind(target) };
  }

  for (const candidate of CONFIG_FILE_CANDIDATES) {
    const fullPath = path.join(resolvedRoot, candidate);
    if (!fs.existsSync(fullPath)) continue;

    const raw = await importRawConfigFile(fullPath);
    const config = await resolveExtendedConfig(raw, resolvedRoot, new Set([fullPath]));

    return { config, sourcePath: fullPath, sourceKind: classifySourceKind(fullPath) };
  }

  const fromPkg = readPackageJsonConfig(resolvedRoot);
  if (fromPkg) {
    const config = await resolveExtendedConfig(fromPkg.config, resolvedRoot, new Set([fromPkg.sourcePath]));
    return { config, sourcePath: fromPkg.sourcePath, sourceKind: 'package-json' };
  }

  return { config: DEFAULT_GOVERNANCE_CONFIG, sourcePath: null, sourceKind: 'default' };
};
