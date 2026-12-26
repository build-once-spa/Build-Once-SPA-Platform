import fs from 'node:fs';
import path from 'node:path';
import type { AiContextSettings, ContextModule, ContextRuleRegistrySource, ContextSources, EnvironmentFact } from './contextTypes.ts';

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

/** Reads `.ai/` sources; returns `null` when the core file does not exist yet. */
export function loadContextSources(rootDir: string, settings: AiContextSettings): ContextSources | null {
  const sourceDir = resolveSourceDir(rootDir, settings);
  const corePath = path.join(sourceDir, settings.coreFile);
  if (!fs.existsSync(corePath)) return null;

  const envPath = path.join(sourceDir, settings.environmentFile);
  const environment = fs.existsSync(envPath)
    ? parseEnvironmentFacts(parseModuleDescription(fs.readFileSync(envPath, 'utf8')).body)
    : [];
  const ruleRegistry = readRuleRegistrySource(rootDir, settings);

  return {
    core: fs.readFileSync(corePath, 'utf8'),
    modules: readModules(path.join(sourceDir, settings.modulesDir), envPath),
    environment,
    ...(ruleRegistry === undefined ? {} : { ruleRegistry }),
  };
}

function readRuleRegistrySource(rootDir: string, settings: AiContextSettings): ContextRuleRegistrySource | undefined {
  const registryPath = settings.rules.registryPath;
  if (registryPath === undefined) return undefined;
  const resolved = path.isAbsolute(registryPath) ? registryPath : path.resolve(rootDir, registryPath);
  if (!fs.existsSync(resolved)) return { path: registryPath, missing: true };

  return { path: registryPath, raw: fs.readFileSync(resolved, 'utf8') };
}
