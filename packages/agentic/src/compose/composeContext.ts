import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { ContextBundleError, buildContextBundle, loadExtendedContextSources, scanSecrets, type AiContextSettings } from '@build-once-spa/governance/context';
import { ComposeConfigError, readRawComposeConfig, resolveComposeConfig } from './composeConfig.ts';
import { renderComposedMarkdown, type CollectedComposeSource } from './composeRender.ts';
import { resolveComposeRulesInProcess } from './composeRules.ts';
import { verifyComposedOutput } from './composeVerify.ts';
import type { ComposeContextInput, ComposeContextResult, ComposeErrorCode, ComposeManifest, ComposeSourceKind, ResolvedAiContextComposeConfig } from './types.ts';

const WORKSTATION_PATH_RE = /(?:\/Users\/[A-Za-z0-9._-]+|\/home\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\[A-Za-z0-9._-]+)/g;

/** Replaces workstation home directory prefixes (`/Users/<name>`, `/home/<name>`, `C:\Users\<name>`) with `~`. */
export const sanitizeWorkstationPaths = (value: string): string => value.replace(WORKSTATION_PATH_RE, '~');

const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

const toDisplayPath = (rootDir: string, absPath: string): string => {
  const rel = path.relative(path.resolve(rootDir), path.resolve(absPath)).replace(/\\/g, '/');
  return rel.length > 0 && !rel.startsWith('..') && !path.isAbsolute(rel) ? rel : sanitizeWorkstationPaths(path.resolve(absPath).replace(/\\/g, '/'));
};

const writeFileAtomic = (targetPath: string, content: string): void => {
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  const tmpPath = path.join(path.dirname(targetPath), `.${path.basename(targetPath)}.tmp-${process.pid}`);
  fs.writeFileSync(tmpPath, content, 'utf8');
  fs.renameSync(tmpPath, targetPath);
};

const addSourceFile = (rootDir: string, absPath: string, kind: ComposeSourceKind, byPath: Map<string, CollectedComposeSource>): void => {
  if (!fs.existsSync(absPath) || !fs.statSync(absPath).isFile()) return;
  const displayPath = toDisplayPath(rootDir, absPath);
  if (byPath.has(displayPath)) return;

  const body = sanitizeWorkstationPaths(fs.readFileSync(absPath, 'utf8'));
  byPath.set(displayPath, { record: { path: displayPath, bytes: Buffer.byteLength(body, 'utf8'), sha256: sha256Hex(body), kind }, body });
};

const collectPackFiles = (rootDir: string, packDir: string, settings: AiContextSettings, includeEnvFacts: boolean, byPath: Map<string, CollectedComposeSource>): void => {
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

const buildErrorResult = (resolved: Pick<ResolvedAiContextComposeConfig, 'output' | 'manifest' | 'title'>, dryRun: boolean, errorCode: ComposeErrorCode, message: string, exitCode: 1 | 2): ComposeContextResult => ({
  ok: false, exitCode, statusCode: exitCode === 2 ? 400 : 422, message, errorCode,
  outputPath: resolved.output, manifestPath: resolved.manifest, written: false, dryRun, markdown: '',
  manifest: {
    schemaVersion: '1.0', title: resolved.title, outputPath: sanitizeWorkstationPaths(resolved.output), manifestPath: sanitizeWorkstationPaths(resolved.manifest),
    outputBytes: 0, outputSha256: sha256Hex(''), sources: [], counts: { sources: 0, registryRules: 0, rfcActiveRules: 0, rfcAliases: 0, resolvedTotal: 0 },
    gateEvidence: { selfCheckPassed: false, privacyScanPassed: false, missingSources: [], hashMismatches: [], shortResolutions: [] },
  },
  verification: { ok: false, exitCode, missingSources: [], hashMismatches: [], shortResolutions: [], unsafeFindings: [], summary: message },
});

const collectAllSources = (rootDir: string, settings: AiContextSettings, resolved: ResolvedAiContextComposeConfig, hasExtendedSources: boolean): CollectedComposeSource[] => {
  const byPath = new Map<string, CollectedComposeSource>();
  if (hasExtendedSources) {
    for (const ext of settings.extends) {
      const extDir = path.isAbsolute(ext) ? ext : path.resolve(rootDir, ext);
      collectPackFiles(rootDir, extDir, settings, resolved.includeEnvFacts, byPath);
      addSourceFile(rootDir, path.join(extDir, 'rules', 'registry.json'), 'registry', byPath);
    }
    collectPackFiles(rootDir, path.resolve(rootDir, settings.sourceDir), settings, resolved.includeEnvFacts, byPath);
    for (const regExt of settings.rules.extends ?? []) addSourceFile(rootDir, path.isAbsolute(regExt) ? regExt : path.resolve(rootDir, regExt), 'registry', byPath);
    if (settings.rules.registryPath) addSourceFile(rootDir, path.isAbsolute(settings.rules.registryPath) ? settings.rules.registryPath : path.resolve(rootDir, settings.rules.registryPath), 'registry', byPath);
  }

  if (resolved.sections.length > 0) {
    const bundle = buildContextBundle(rootDir, { output: resolved.output, header: resolved.header, title: resolved.title, sections: resolved.sections });
    for (const entry of bundle.entries) addSourceFile(rootDir, path.resolve(rootDir, entry.path), 'section-file', byPath);
  }
  return [...byPath.values()].sort((a, b) => a.record.path.localeCompare(b.record.path));
};

/** Executes lossless multi-repo AI context composition with in-process rule resolution and fail-closed verification. */
export const composeContext = async (input: ComposeContextInput): Promise<ComposeContextResult> => {
  const rootDir = path.resolve(input.rootDir);
  const dryRun = input.dryRun === true;
  const loader = input.loadGovernanceConfig ?? loadGovernanceConfig;

  let loaded: Awaited<ReturnType<typeof loadGovernanceConfig>>;
  let resolved: ResolvedAiContextComposeConfig;
  try {
    loaded = await loader(rootDir, input.configPath);
    const rawCompose = await readRawComposeConfig(loaded.sourcePath);
    resolved = resolveComposeConfig({ rootDir, ...(rawCompose === undefined ? {} : { rawCompose }), bundleFallback: loaded.config.aiContext.bundle, ...(input.out === undefined ? {} : { outFlag: input.out }), ...(input.manifest === undefined ? {} : { manifestFlag: input.manifest }), ...(input.composeOverride === undefined ? {} : { override: input.composeOverride }) });
  } catch (err: unknown) {
    return buildErrorResult({ output: input.out ?? '', manifest: input.manifest ?? '', title: 'Composed AI Context' }, dryRun, err instanceof ComposeConfigError ? 'config-error' : 'config-error', err instanceof Error ? err.message : String(err), 2);
  }

  const settings = loaded.config.aiContext;
  const extended = loadExtendedContextSources(rootDir, settings);
  if (extended.findings.some((f) => f.severity === 'error')) return buildErrorResult(resolved, dryRun, 'source-missing', extended.findings.map((f) => f.message).join('; '), 1);

  let sources: CollectedComposeSource[];
  try { sources = collectAllSources(rootDir, settings, resolved, extended.sources !== null); } catch (err: unknown) {
    if (err instanceof ContextBundleError) return buildErrorResult(resolved, dryRun, err.code, err.message, 1);
    throw err;
  }
  if (sources.length === 0) return buildErrorResult(resolved, dryRun, 'source-missing', 'No context sources or compose sections found to compose.', 1);

  for (const src of sources) {
    const secretHits = scanSecrets(src.record.path, src.body);
    if (secretHits.length > 0) return buildErrorResult(resolved, dryRun, 'unsafe-output', secretHits[0]?.message ?? 'Unsafe secret detected.', 1);
  }

  const resolvedRules = await resolveComposeRulesInProcess({ rootDir, settings, rfcScoreRef: loaded.config.rfcScore.rfcRef, sources: extended.sources, resolved, sanitize: sanitizeWorkstationPaths, loadManifest: input.loadManifest });
  if (!resolvedRules.ok) return buildErrorResult(resolved, dryRun, 'resolution-failed', resolvedRules.message, 1);

  const counts: ComposeManifest['counts'] = { ...resolvedRules.expectedCounts, sources: sources.length, resolvedTotal: resolvedRules.entries.length };
  const markdown = renderComposedMarkdown(resolved, sources, resolvedRules.entries, counts);
  const baseManifest: ComposeManifest = {
    schemaVersion: '1.0', title: resolved.title, outputPath: sanitizeWorkstationPaths(resolved.output), manifestPath: sanitizeWorkstationPaths(resolved.manifest),
    outputBytes: Buffer.byteLength(markdown, 'utf8'), outputSha256: sha256Hex(markdown), sources: sources.map((s) => s.record), counts,
    gateEvidence: { selfCheckPassed: true, privacyScanPassed: true, missingSources: [], hashMismatches: [], shortResolutions: [] },
  };

  const initCheck = verifyComposedOutput({ markdown, manifest: baseManifest, manifestJson: `${JSON.stringify(baseManifest, null, 2)}\n`, expectedCounts: resolvedRules.expectedCounts, resolvedEntries: resolvedRules.entries });
  const finalManifest: ComposeManifest = { ...baseManifest, gateEvidence: { selfCheckPassed: initCheck.ok, privacyScanPassed: initCheck.unsafeFindings.length === 0, missingSources: initCheck.missingSources, hashMismatches: initCheck.hashMismatches, shortResolutions: initCheck.shortResolutions } };
  const finalManifestJson = `${JSON.stringify(finalManifest, null, 2)}\n`;
  const verification = verifyComposedOutput({ markdown, manifest: finalManifest, manifestJson: finalManifestJson, expectedCounts: resolvedRules.expectedCounts, resolvedEntries: resolvedRules.entries });

  if (!verification.ok) {
    return { ok: false, exitCode: 1, statusCode: 422, message: verification.summary, errorCode: verification.unsafeFindings.length > 0 ? 'unsafe-output' : 'self-check-failed', outputPath: resolved.output, manifestPath: resolved.manifest, written: false, dryRun, markdown, manifest: finalManifest, verification };
  }

  if (!dryRun) { writeFileAtomic(resolved.output, markdown); writeFileAtomic(resolved.manifest, finalManifestJson); }
  return { ok: true, exitCode: 0, statusCode: 200, message: verification.summary, outputPath: resolved.output, manifestPath: resolved.manifest, written: !dryRun, dryRun, markdown, manifest: finalManifest, verification };
};
