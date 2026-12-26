import fs from 'node:fs';
import path from 'node:path';
import type {
  AiContextSettings,
  ContextFinding,
  ContextModule,
  ContextRuleRegistrySource,
  ContextSources,
  EnvironmentFact,
} from './contextTypes.ts';

const FRONT_MATTER = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
const VERIFIED_AT = /\(verifiedAt:\s*(\d{4}-\d{2}-\d{2})\)/;

/** Extracts the one-line `description:` value from optional YAML-style front matter. */
export function parseModuleDescription(raw: string): { description: string; body: string } {
  const match = FRONT_MATTER.exec(raw);
  if (!match) return { description: '', body: raw };

  const line = (match[1] ?? '').split('\n').find((l) => l.startsWith('description:'));
  const description = line ? line.slice('description:'.length).trim() : '';

  return { description, body: raw.slice(match[0].length) };
}

/** Parses `- fact text (verifiedAt: YYYY-MM-DD)` bullet lines into environment facts. */
export function parseEnvironmentFacts(body: string): EnvironmentFact[] {
  return body
    .split('\n')
    .filter((line) => /^\s*[-*]\s+/.test(line))
    .map((line) => {
      const stamp = VERIFIED_AT.exec(line);
      const text = line.replace(/^\s*[-*]\s+/, '').replace(VERIFIED_AT, '').trim();

      return { text, verifiedAt: stamp?.[1] ?? null };
    });
}

/** Resolves the absolute path of the source directory. */
export function resolveSourceDir(rootDir: string, settings: AiContextSettings): string {
  return path.resolve(rootDir, settings.sourceDir);
}

interface ContextPack {
  readonly dir: string;
  readonly core: string;
  readonly modules: readonly ContextModule[];
  readonly environment: readonly EnvironmentFact[];
}

/** Outcome of loading composed context sources, including deterministic extends findings. */
export interface LoadedContextSources {
  readonly sources: ContextSources | null;
  readonly findings: readonly ContextFinding[];
}

function readModules(modulesDir: string, environmentPath: string): ContextModule[] {
  if (!fs.existsSync(modulesDir)) return [];

  return fs
    .readdirSync(modulesDir)
    .filter((file) => file.endsWith('.md'))
    .sort()
    .map((file) => ({ file, full: path.join(modulesDir, file) }))
    .filter(({ full }) => full !== environmentPath)
    .map(({ file, full }) => {
      const parsed = parseModuleDescription(fs.readFileSync(full, 'utf8'));

      return { name: file.replace(/\.md$/, ''), description: parsed.description, body: parsed.body };
    });
}

function readPackFromDir(dir: string, settings: AiContextSettings): ContextPack | null {
  const corePath = path.join(dir, settings.coreFile);
  if (!fs.existsSync(corePath)) return null;

  const envPath = path.join(dir, settings.environmentFile);
  const environment = fs.existsSync(envPath)
    ? parseEnvironmentFacts(parseModuleDescription(fs.readFileSync(envPath, 'utf8')).body)
    : [];

  return {
    dir,
    core: fs.readFileSync(corePath, 'utf8'),
    modules: readModules(path.join(dir, settings.modulesDir), envPath),
    environment,
  };
}

function readRegistryEntry(rootDir: string, entryPath: string): ContextRuleRegistrySource {
  const resolved = path.isAbsolute(entryPath) ? entryPath : path.resolve(rootDir, entryPath);
  if (!fs.existsSync(resolved)) return { path: entryPath, missing: true };

  return { path: entryPath, raw: fs.readFileSync(resolved, 'utf8') };
}

function readRuleRegistrySource(rootDir: string, settings: AiContextSettings): ContextRuleRegistrySource | undefined {
  const registryPath = settings.rules.registryPath;
  if (registryPath === undefined) return undefined;
  return readRegistryEntry(rootDir, registryPath);
}

function readExtendedRuleRegistries(rootDir: string, settings: AiContextSettings): readonly ContextRuleRegistrySource[] {
  return (settings.rules.extends ?? []).map((entryPath) => readRegistryEntry(rootDir, entryPath));
}

function readExtendedPacks(
  rootDir: string,
  settings: AiContextSettings,
): { readonly packs: readonly ContextPack[]; readonly findings: readonly ContextFinding[] } {
  const packs: ContextPack[] = [];
  const findings: ContextFinding[] = [];
  const seen = new Set<string>();

  for (const entry of settings.extends) {
    const resolved = path.isAbsolute(entry) ? entry : path.resolve(rootDir, entry);
    if (seen.has(resolved)) {
      findings.push({ code: 'extends-duplicate', severity: 'error', path: entry, message: `Duplicate extends entry "${entry}".` });
      continue;
    }
    seen.add(resolved);

    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
      findings.push({ code: 'extends-missing', severity: 'error', path: entry, message: `Extended context pack not found at "${entry}".` });
      continue;
    }

    const pack = readPackFromDir(resolved, settings);
    if (!pack) {
      findings.push({ code: 'extends-missing', severity: 'error', path: entry, message: `Extended context pack at "${entry}" is missing its core file "${settings.coreFile}".` });
      continue;
    }
    packs.push(pack);
  }

  return { packs, findings };
}

function composeSources(
  packs: readonly ContextPack[],
  local: ContextPack,
  ruleRegistry: ContextRuleRegistrySource | undefined,
  extendedRuleRegistries: readonly ContextRuleRegistrySource[],
): ContextSources {
  const ordered = [...packs, local];
  const core = `${ordered.map((pack) => pack.core.replace(/\s+$/, '')).filter((text) => text.length > 0).join('\n\n')}\n`;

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
}

/** Loads `.ai/` sources composed with ordered `aiContext.extends` base packs; reports extends findings deterministically. */
export function loadExtendedContextSources(rootDir: string, settings: AiContextSettings): LoadedContextSources {
  const local = readPackFromDir(resolveSourceDir(rootDir, settings), settings);
  if (!local) return { sources: null, findings: [] };

  const ruleRegistry = readRuleRegistrySource(rootDir, settings);
  const extendedRuleRegistries = readExtendedRuleRegistries(rootDir, settings);
  const extended = readExtendedPacks(rootDir, settings);

  if (settings.extends.length === 0) {
    return {
      sources: {
        core: local.core,
        modules: local.modules,
        environment: local.environment,
        ...(ruleRegistry === undefined ? {} : { ruleRegistry }),
        ...(extendedRuleRegistries.length === 0 ? {} : { extendedRuleRegistries }),
      },
      findings: [],
    };
  }

  return {
    sources: composeSources(extended.packs, local, ruleRegistry, extendedRuleRegistries),
    findings: extended.findings,
  };
}

/** Reads `.ai/` sources (including composed extends packs); returns `null` when the local core file does not exist yet. */
export function loadContextSources(rootDir: string, settings: AiContextSettings): ContextSources | null {
  return loadExtendedContextSources(rootDir, settings).sources;
}
