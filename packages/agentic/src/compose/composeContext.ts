import path from 'node:path';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import {
  ContextBundleError,
  loadExtendedContextSources,
  scanSecrets,
} from '@build-once-spa/governance/context';
import { ComposeConfigError, readRawComposeConfig, resolveComposeConfig } from './composeConfig.ts';
import { renderComposedMarkdown, type CollectedComposeSource } from './composeRender.ts';
import { resolveComposeRulesInProcess } from './composeRules.ts';
import {
  buildComposeErrorResult,
  collectAllComposeSources,
  sanitizeWorkstationPaths,
  sha256Hex,
  writeFileAtomic,
} from './composeSources.ts';
import { verifyComposedOutput } from './composeVerify.ts';
import type {
  ComposeContextInput,
  ComposeContextResult,
  ComposeManifest,
  ResolvedAiContextComposeConfig,
} from './types.ts';

export { sanitizeWorkstationPaths };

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
    resolved = resolveComposeConfig({
      rootDir,
      ...(rawCompose === undefined ? {} : { rawCompose }),
      bundleFallback: loaded.config.aiContext.bundle,
      ...(input.out === undefined ? {} : { outFlag: input.out }),
      ...(input.manifest === undefined ? {} : { manifestFlag: input.manifest }),
      ...(input.composeOverride === undefined ? {} : { override: input.composeOverride }),
    });
  } catch (err: unknown) {
    return buildComposeErrorResult({
      output: input.out ?? '',
      manifest: input.manifest ?? '',
      title: 'Composed AI Context',
    }, dryRun, err instanceof ComposeConfigError ? 'config-error' : 'config-error', err instanceof Error ? err.message : String(err), 2);
  }

  const settings = loaded.config.aiContext;
  const extended = loadExtendedContextSources(rootDir, settings);
  if (extended.findings.some((f) => f.severity === 'error')) return buildComposeErrorResult(resolved, dryRun, 'source-missing', extended.findings.map((f) => f.message).join('; '), 1);

  let sources: CollectedComposeSource[];
  try { sources = collectAllComposeSources(rootDir, settings, resolved, extended.sources !== null); } catch (err: unknown) {
    if (err instanceof ContextBundleError) return buildComposeErrorResult(resolved, dryRun, err.code, err.message, 1);
    throw err;
  }
  if (sources.length === 0) return buildComposeErrorResult(resolved, dryRun, 'source-missing', 'No context sources or compose sections found to compose.', 1);

  for (const src of sources) {
    const secretHits = scanSecrets(src.record.path, src.body);
    if (secretHits.length > 0) return buildComposeErrorResult(resolved, dryRun, 'unsafe-output', secretHits[0]?.message ?? 'Unsafe secret detected.', 1);
  }

  const resolvedRules = await resolveComposeRulesInProcess({
    rootDir,
    settings,
    rfcScoreRef: loaded.config.rfcScore.rfcRef,
    sources: extended.sources,
    resolved,
    sanitize: sanitizeWorkstationPaths,
    loadManifest: input.loadManifest,
  });
  if (!resolvedRules.ok) return buildComposeErrorResult(resolved, dryRun, 'resolution-failed', resolvedRules.message, 1);

  const counts: ComposeManifest['counts'] = {
    ...resolvedRules.expectedCounts,
    sources: sources.length,
    resolvedTotal: resolvedRules.entries.length,
  };
  const markdown = renderComposedMarkdown(resolved, sources, resolvedRules.entries, counts);
  const baseManifest: ComposeManifest = {
    schemaVersion: '1.0', title: resolved.title, outputPath: sanitizeWorkstationPaths(resolved.output), manifestPath: sanitizeWorkstationPaths(resolved.manifest),
    outputBytes: Buffer.byteLength(markdown, 'utf8'), outputSha256: sha256Hex(markdown), sources: sources.map((s) => s.record), counts,
    gateEvidence: {
      selfCheckPassed: true,
      privacyScanPassed: true,
      missingSources: [],
      hashMismatches: [],
      shortResolutions: [],
    },
  };

  const initCheck = verifyComposedOutput({
    markdown,
    manifest: baseManifest,
    manifestJson: `${JSON.stringify(baseManifest, null, 2)}\n`,
    expectedCounts: resolvedRules.expectedCounts,
    resolvedEntries: resolvedRules.entries,
  });

  const finalManifest: ComposeManifest = {
    ...baseManifest, gateEvidence: {
      selfCheckPassed: initCheck.ok,
      privacyScanPassed: initCheck.unsafeFindings.length === 0,
      missingSources: initCheck.missingSources,
      hashMismatches: initCheck.hashMismatches,
      shortResolutions: initCheck.shortResolutions,
    }
  };
  const finalManifestJson = `${JSON.stringify(finalManifest, null, 2)}\n`;

  const verification = verifyComposedOutput({
    markdown,
    manifest: finalManifest,
    manifestJson: finalManifestJson,
    expectedCounts: resolvedRules.expectedCounts,
    resolvedEntries: resolvedRules.entries,
  });

  if (!verification.ok) {
    return {
      ok: false,
      exitCode: 1,
      statusCode: 422,
      message: verification.summary,
      errorCode: verification.unsafeFindings.length > 0 ? 'unsafe-output' : 'self-check-failed',
      outputPath: resolved.output,
      manifestPath: resolved.manifest,
      written: false,
      dryRun,
      markdown,
      manifest: finalManifest,
      verification,
    };
  }

  if (!dryRun) {
    writeFileAtomic(resolved.output, markdown);
    writeFileAtomic(resolved.manifest, finalManifestJson);
  }
  return {
    ok: true,
    exitCode: 0,
    statusCode: HTTP_STATUS.OK,
    message: verification.summary,
    outputPath: resolved.output,
    manifestPath: resolved.manifest,
    written: !dryRun,
    dryRun,
    markdown,
    manifest: finalManifest,
    verification,
  };
};
