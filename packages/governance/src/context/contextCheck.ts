import fs from 'node:fs';
import { checkRfcPinConsistency, resolveRfcPin, type ManifestLoader } from './contextPins.ts';
import {
  scanAbsolutePaths,
  scanHandTypedPins,
  scanSecrets,
  scanStaleEnvFacts,
  sourceTexts,
} from './contextFindings.ts';
import { PIN_COMMENT, renderContextBody, renderForKind, renderTargets } from './contextRender.ts';
import { evaluateRuleRegistry } from './rules/contextRules.ts';
import { loadExtendedContextSources } from './contextSource.ts';
import type {
  AiContextSettings,
  ContextFinding,
  ContextSources,
  RenderedTarget,
  RfcPin,
} from './types.ts';

/** Inputs for a deterministic `context check` run. */
export interface ContextCheckInput {
  readonly rootDir: string;
  readonly settings: AiContextSettings;
  readonly rfcScoreRef: string;
  readonly now?: Date;
  readonly loadManifest?: ManifestLoader;
}

/** Result of `context check`: ok means zero error-severity findings (warnings never fail). */
export interface ContextCheckResult {
  readonly ok: boolean;
  readonly findings: readonly ContextFinding[];
  readonly l0Bytes: number;
  readonly budgetBytes: number;
  readonly pin: RfcPin | null;
}

const checkPins = (target: RenderedTarget, actual: string, pin: RfcPin): ContextFinding[] => {
  const match = PIN_COMMENT.exec(actual);
  if (!match) return [{ code: 'pin-missing', severity: 'error', path: target.configuredPath, message: 'Adapter has no generated RFC pin; run `context sync`.' }];
  if (match[1] === pin.manifestVersion) return [];

  return [{ code: 'pin-stale', severity: 'error', path: target.configuredPath, message: `Adapter pins manifest ${match[1]} but current is ${pin.manifestVersion}; run \`context sync\`.` }];
};

const checkTarget = (target: RenderedTarget, pin: RfcPin, budget: number): ContextFinding[] => {
  const label = target.configuredPath;
  if (!fs.existsSync(target.path)) {
    return [{ code: 'adapter-missing', severity: 'error', path: label, message: 'Generated adapter is missing; run `context sync`.' }];
  }

  const actual = fs.readFileSync(target.path, 'utf8');
  const findings: ContextFinding[] = [...checkPins(target, actual, pin)];
  if (actual !== target.content) findings.push({ code: 'adapter-drift', severity: 'error', path: label, message: 'Adapter differs from generated output; run `context sync`.' });

  const bytes = Buffer.byteLength(target.content, 'utf8');
  if (bytes > budget) findings.push({ code: 'budget-exceeded', severity: 'error', path: label, message: `Always-loaded context is ${bytes} bytes, over the ${budget}-byte budget; move detail into .ai/modules/.` });

  if (target.repoScoped) findings.push(...scanAbsolutePaths(label, actual));
  findings.push(...scanSecrets(label, actual));

  return findings;
};

const checkSources = (sources: ContextSources, settings: AiContextSettings, now: Date): ContextFinding[] => {
  const label = settings.sourceDir;
  const text = sourceTexts(sources);
  const hasRepoTarget = settings.targets.some((t) => !/^(?:\/|[A-Za-z]:\\)/.test(t.path));

  return [
    ...(hasRepoTarget ? scanAbsolutePaths(label, text) : []),
    ...scanSecrets(label, text),
    ...scanHandTypedPins(label, text),
    ...scanStaleEnvFacts(label, sources, settings.handoff.staleEnvDays, now),
  ];
};

/** Runs every deterministic context check: drift, budget, pins, paths, secrets, stale env facts. */
export const checkContext = async (input: ContextCheckInput): Promise<ContextCheckResult> => {
  const { rootDir, settings } = input;
  const loaded = loadExtendedContextSources(rootDir, settings);
  const sources = loaded.sources;
  if (!sources) {
    const missing: ContextFinding = { code: 'source-missing', severity: 'error', path: settings.sourceDir, message: 'No .ai/core.md found; run `context init`.' };

    return { ok: false, findings: [missing], l0Bytes: 0, budgetBytes: settings.budgets.alwaysLoadedBytes, pin: null };
  }

  const pin = await resolveRfcPin(rootDir, settings, input.rfcScoreRef, input.loadManifest);
  const budget = settings.budgets.alwaysLoadedBytes;
  const targets = renderTargets(rootDir, settings, sources, pin);
  const findings = [
    ...loaded.findings,
    ...targets.flatMap((target) => checkTarget(target, pin, budget)),
    ...checkRfcPinConsistency({ rootDir, settings, rfcScoreRef: input.rfcScoreRef, expectedPin: pin.manifestVersion }),
    ...checkSources(sources, settings, input.now ?? new Date()),
    ...evaluateRuleRegistry(sources, settings.rules).findings,
  ];
  const l0Bytes = Buffer.byteLength(renderForKind('agents-md', renderContextBody(sources, pin, settings.rules)), 'utf8');

  return { ok: findings.every((f) => f.severity !== 'error'), findings, l0Bytes, budgetBytes: budget, pin };
};
