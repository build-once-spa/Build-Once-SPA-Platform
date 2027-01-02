import { checkRfcPinConsistency, resolveRfcPin, type ManifestLoader } from './contextPins.ts';
import { renderContextBody, renderForKind, renderTargets } from './contextRender.ts';
import { evaluateRuleRegistry } from './rules/contextRules.ts';
import { findMissingManifestRfcRules, resolveLiveManifestForSync } from './rules/liveManifestSync.ts';
import { loadExtendedContextSources } from './contextSource.ts';
import { checkContextSources, checkContextTarget } from './tools/contextCheckHelpers.ts';
import type { AiContextSettings, ContextFinding, RfcPin } from './types.ts';

/** Inputs for a deterministic `context check` run. */
export interface ContextCheckInput {
  readonly rootDir: string;
  readonly settings: AiContextSettings;
  readonly rfcScoreRef: string;
  readonly now?: Date;
  readonly loadManifest?: ManifestLoader;
  readonly fromManifest?: string;
  readonly allowOfflineFallback?: boolean;
}

/** Result of `context check`: ok means zero error-severity findings (warnings never fail). */
export interface ContextCheckResult {
  readonly ok: boolean;
  readonly findings: readonly ContextFinding[];
  readonly l0Bytes: number;
  readonly budgetBytes: number;
  readonly pin: RfcPin | null;
}

/** Runs every deterministic context check: drift, budget, pins, paths, secrets, stale env facts. */
export const checkContext = async (input: ContextCheckInput): Promise<ContextCheckResult> => {
  const { rootDir, settings } = input;
  const loaded = loadExtendedContextSources(rootDir, settings);
  const sources = loaded.sources;

  if (!sources) {
    const missing: ContextFinding = {
      code: 'source-missing',
      severity: 'error',
      path: settings.sourceDir,
      message: 'No .ai/core.md found; run `context init`.',
    };

    return {
      ok: false,
      findings: [missing],
      l0Bytes: 0,
      budgetBytes: settings.budgets.alwaysLoadedBytes,
      pin: null,
    };
  }

  const useLiveManifest = Boolean(input.fromManifest || settings.rfc.liveManifestSync);
  const liveSync = useLiveManifest
    ? await resolveLiveManifestForSync({
      rootDir,
      settings,
      rfcScoreRef: input.rfcScoreRef,
      sources,
      ...(input.fromManifest === undefined ? {} : { fromManifest: input.fromManifest }),
      ...(input.loadManifest === undefined ? {} : { loadManifest: input.loadManifest }),
      ...(input.allowOfflineFallback === undefined ? {} : { allowOfflineFallback: input.allowOfflineFallback }),
    })
    : null;

  const effectiveSources = liveSync ? liveSync.sources : sources;
  const pin = liveSync ? liveSync.pin : await resolveRfcPin(rootDir, settings, input.rfcScoreRef, input.loadManifest);
  const budget = settings.budgets.alwaysLoadedBytes;
  const targets = renderTargets(rootDir, settings, effectiveSources, pin);
  const ruleEvaluation = evaluateRuleRegistry(effectiveSources, settings.rules);

  const missingRuleFindings =
    liveSync && liveSync.sourceMode !== 'fallback' && settings.rules !== undefined && !ruleEvaluation.findings.some((f) => f.severity === 'error')
      ? findMissingManifestRfcRules(liveSync.manifest, ruleEvaluation.registry, settings.rules.registryPath ?? settings.sourceDir)
      : [];

  const findings = [
    ...loaded.findings,
    ...(liveSync?.diagnostics ?? []),
    ...targets.flatMap((target) => checkContextTarget(target, pin, budget)),
    ...checkRfcPinConsistency({
      rootDir,
      settings,
      rfcScoreRef: input.rfcScoreRef,
      expectedPin: pin.manifestVersion,
    }),
    ...checkContextSources(effectiveSources, settings, input.now ?? new Date()),
    ...ruleEvaluation.findings,
    ...missingRuleFindings,
  ];
  const l0Bytes = Buffer.byteLength(renderForKind('agents-md', renderContextBody(effectiveSources, pin, settings.rules)), 'utf8');

  return {
    ok: findings.every((f) => f.severity !== 'error'),
    findings,
    l0Bytes,
    budgetBytes: budget,
    pin,
  };
};
