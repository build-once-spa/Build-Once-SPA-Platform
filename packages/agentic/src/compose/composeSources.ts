import fs from 'node:fs';
import path from 'node:path';
import {
  buildContextBundle,
  type AiContextSettings,
} from '@build-once-spa/governance/context';
import {
  buildComposeErrorResult,
  sanitizeWorkstationPaths,
  sha256Hex,
} from './composeErrorResult.ts';
import type { CollectedComposeSource } from './composeRender.ts';
import type {
  ComposeSourceKind,
  ResolvedAiContextComposeConfig,
} from './types.ts';

export { buildComposeErrorResult, sanitizeWorkstationPaths, sha256Hex };

const toDisplayPath = (rootDir: string, absPath: string): string => {
  const rel = path.relative(path.resolve(rootDir), path.resolve(absPath)).replace(/\\/g, '/');
  return rel.length > 0 && !rel.startsWith('..') && !path.isAbsolute(rel)
    ? rel
    : sanitizeWorkstationPaths(path.resolve(absPath).replace(/\\/g, '/'));
};

/** Writes `content` to `targetPath` atomically via a PID-scoped temp file. */
export const writeFileAtomic = (targetPath: string, content: string): void => {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const tmpPath = path.join(path.dirname(targetPath), `.${path.basename(targetPath)}.tmp-${process.pid}`);
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, targetPath);
};

const addSourceFile = (
  rootDir: string,
  absPath: string,
  kind: ComposeSourceKind,
  byPath: Map<string, CollectedComposeSource>,
): void => {
  if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) return;

  const displayPath = toDisplayPath(rootDir, absPath);
  if (byPath.has(displayPath)) return;

  const body = sanitizeWorkstationPaths(fs.readFileSync(absPath, 'utf8'));
  byPath.set(displayPath, {
    record: {
      path: displayPath,
      bytes: Buffer.byteLength(body, 'utf8'),
      sha256: sha256Hex(body),
      kind,
    },
    body,
  });
};

const collectPackFiles = (
  rootDir: string,
  packDir: string,
  settings: AiContextSettings,
  includeEnvFacts: boolean,
  byPath: Map<string, CollectedComposeSource>,
): void => {
  addSourceFile(rootDir, path.join(packDir, settings.coreFile), 'core', byPath);
  const modsDir = path.join(packDir, settings.modulesDir);
  const envPath = path.resolve(packDir, settings.environmentFile);

  if (fs.existsSync(modsDir) && fs.statSync(modsDir).isDirectory()) {
    for (const file of fs.readdirSync(modsDir).filter((f) => f.endsWith('.md')).sort()) {
      const full = path.join(modsDir, file);
      if (path.resolve(full) !== envPath) addSourceFile(rootDir, full, 'module', byPath);
    }
  }
  if (includeEnvFacts) addSourceFile(rootDir, envPath, 'environment', byPath);
};

/** Collects and deterministically sorts all context and bundle sources for composition. */
export const collectAllComposeSources = (
  rootDir: string,
  settings: AiContextSettings,
  resolved: ResolvedAiContextComposeConfig,
  hasExtendedSources: boolean,
): CollectedComposeSource[] => {
  const byPath = new Map<string, CollectedComposeSource>();

  if (hasExtendedSources) {
    for (const ext of settings.extends) {
      const extDir = path.isAbsolute(ext) ? ext : path.resolve(rootDir, ext);
      collectPackFiles(rootDir, extDir, settings, resolved.includeEnvFacts, byPath);
      addSourceFile(rootDir, path.join(extDir, 'rules', 'registry.json'), 'registry', byPath);
    }

    collectPackFiles(rootDir, path.resolve(rootDir, settings.sourceDir), settings, resolved.includeEnvFacts, byPath);
    for (const regExt of settings.rules.extends ?? []) {
      addSourceFile(rootDir, path.isAbsolute(regExt) ? regExt : path.resolve(rootDir, regExt), 'registry', byPath);
    }
    if (settings.rules.registryPath) {
      addSourceFile(
        rootDir,
        path.isAbsolute(settings.rules.registryPath)
          ? settings.rules.registryPath
          : path.resolve(rootDir, settings.rules.registryPath),
        'registry',
        byPath,
      );
    }
  }

  if (resolved.sections.length > 0) {
    const bundle = buildContextBundle(rootDir, {
      output: resolved.output,
      header: resolved.header,
      title: resolved.title,
      sections: resolved.sections,
    });
    for (const entry of bundle.entries) addSourceFile(rootDir, path.resolve(rootDir, entry.path), 'section-file', byPath);
  }

  return [...byPath.values()].sort((a, b) => a.record.path.localeCompare(b.record.path));
};
