import fs from 'node:fs';
import path from 'node:path';
import type { ContextFinding } from './contextTypes.ts';
import type { ManifestLoader } from './contextPins.ts';
import { evaluateRuleRegistry } from './contextRules.ts';
import { resolveRfcPin } from './contextPins.ts';
import { renderTargets } from './contextRender.ts';
import { loadExtendedContextSources } from './contextSource.ts';
import type { AiContextSettings } from './contextTypes.ts';

/** Outcome of syncing one adapter target. */
export interface ContextSyncEntry {
  readonly path: string;
  readonly status: 'created' | 'updated' | 'unchanged';
}

/** Result of `context sync`; `sourceMissing` means nothing was rendered. */
export interface ContextSyncResult {
  readonly sourceMissing: boolean;
  readonly dryRun: boolean;
  readonly entries: readonly ContextSyncEntry[];
  readonly findings: readonly ContextFinding[];
}

/** Regenerates every adapter from `.ai/` sources; with `dryRun` it only reports what would change. */
export async function syncContext(input: {
  readonly rootDir: string;
  readonly settings: AiContextSettings;
  readonly rfcScoreRef: string;
  readonly dryRun: boolean;
  readonly loadManifest?: ManifestLoader;
}): Promise<ContextSyncResult> {
  const { rootDir, settings, dryRun } = input;
  const loaded = loadExtendedContextSources(rootDir, settings);
  const sources = loaded.sources;
  if (!sources) return { sourceMissing: true, dryRun, entries: [], findings: [] };

  const ruleEvaluation = evaluateRuleRegistry(sources, settings.rules);
  const findings = [...loaded.findings, ...ruleEvaluation.findings];
  if (findings.some((finding) => finding.severity === 'error')) {
    return { sourceMissing: false, dryRun, entries: [], findings };
  }

  const pin = await resolveRfcPin(rootDir, settings, input.rfcScoreRef, input.loadManifest);
  const entries = renderTargets(rootDir, settings, sources, pin).map((target): ContextSyncEntry => {
    const exists = fs.existsSync(target.path);
    const unchanged = exists && fs.readFileSync(target.path, 'utf8') === target.content;
    if (!unchanged && !dryRun) {
      fs.mkdirSync(path.dirname(target.path), { recursive: true });
      fs.writeFileSync(target.path, target.content);
    }

    return { path: target.configuredPath, status: unchanged ? 'unchanged' : exists ? 'updated' : 'created' };
  });

  return { sourceMissing: false, dryRun, entries, findings };
}
