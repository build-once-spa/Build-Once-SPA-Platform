import fs from 'node:fs';
import path from 'node:path';
import type {
  AiContextSettings,
  ContextFinding,
  ContextModule,
  ContextRuleRegistrySource,
  ContextSources,
  EnvironmentFact,
} from './types.ts';

/** Normalized context pack read from one directory. */
export interface ContextPack {
  readonly dir: string;
  readonly core: string;
  readonly modules: readonly ContextModule[];
  readonly environment: readonly EnvironmentFact[];
}

/** Loads ordered `aiContext.extends` base packs and collects missing/duplicate pack findings. */
export const readExtendedPacks = (
  rootDir: string,
  settings: AiContextSettings,
  readPack: (dir: string, settings: AiContextSettings) => ContextPack | null,
): { readonly packs: readonly ContextPack[]; readonly findings: readonly ContextFinding[] } => {
  const packs: ContextPack[] = [];
  const findings: ContextFinding[] = [];
  const seen = new Set<string>();

  for (const entry of settings.extends) {
    const resolved = path.isAbsolute(entry) ? entry : path.resolve(rootDir, entry);
    if (seen.has(resolved)) {
      findings.push({
        code: 'extends-duplicate',
        severity: 'error',
        path: entry,
        message: `Duplicate extends entry "${entry}".`,
      });
      continue;
    }
    seen.add(resolved);

    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      findings.push({
        code: 'extends-missing',
        severity: 'error',
        path: entry,
        message: `Extended context pack not found at "${entry}".`,
      });
      continue;
    }

    const pack = readPack(resolved, settings);
    if (!pack) {
      findings.push({
        code: 'extends-missing',
        severity: 'error',
        path: entry,
        message: `Extended context pack at "${entry}" is missing its core file "${settings.coreFile}".`,
      });
      continue;
    }
    packs.push(pack);
  }

  return { packs, findings };
};

const dedupeLocalCore = (packs: readonly ContextPack[], localCore: string): string => {
  const parentBlocks = new Set(
    packs
      .flatMap((pack) => pack.core.split(/\n{2,}/))
      .map((block) => block.trim())
      .filter((block) => block.length > 0),
  );
  const localBlocks = localCore
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter((block) => block.length > 0 && !parentBlocks.has(block));

  const pinLine = `<!-- extends: ${packs.map((pack) => path.basename(pack.dir)).join(', ')} (core deduped) -->`;
  return localBlocks.length > 0 ? `${pinLine}\n\n${localBlocks.join('\n\n')}\n` : `${pinLine}\n`;
};

/** Composes base packs beneath the local pack with deterministic sorting and deduplication. */
export const composeContextSources = (
  packs: readonly ContextPack[],
  local: ContextPack,
  ruleRegistry: ContextRuleRegistrySource | undefined,
  extendedRuleRegistries: readonly ContextRuleRegistrySource[],
  options?: { readonly dedupeInheritedCore?: boolean },
): ContextSources => {
  const ordered = [...packs, local];
  const core =
    options?.dedupeInheritedCore && packs.length > 0
      ? dedupeLocalCore(packs, local.core)
      : `${ordered.map((pack) => pack.core.replace(/\s+$/, '')).filter((text) => text.length > 0).join('\n\n')}\n`;

  const moduleMap = new Map<string, ContextModule>();
  for (const pack of ordered) for (const module of pack.modules) moduleMap.set(module.name, module);
  const modules = [...moduleMap.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  const envMap = new Map<string, EnvironmentFact>();
  for (const pack of ordered) for (const fact of pack.environment) envMap.set(fact.text, fact);

  return {
    core,
    modules,
    environment: [...envMap.values()],
    ...(ruleRegistry === undefined ? {} : { ruleRegistry }),
    ...(extendedRuleRegistries.length === 0 ? {} : { extendedRuleRegistries }),
  };
};
