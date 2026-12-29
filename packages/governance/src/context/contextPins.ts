import fs from 'node:fs';
import path from 'node:path';
import { loadRfcManifest } from '../rfc/rfcManifestLoader.ts';
import type { RfcManifest } from '../rfc/types/score.ts';
import type { AiContextSettings, ContextFinding, RfcPin } from './types.ts';

/** Injectable manifest loader so tests and offline runs never touch the network. */
export type ManifestLoader = (options: Parameters<typeof loadRfcManifest>[0]) => ReturnType<typeof loadRfcManifest>;

/** Derives a deterministic pin (manifest version + sorted RFC ids) from a loaded manifest. */
export const pinFromManifest = (manifest: RfcManifest, fallbackVersion: string): RfcPin => {
  const rfcs = [...new Set(manifest.rules.map((rule) => rule.rfc))].sort();
  const version = manifest.version && manifest.version !== 'unknown' ? manifest.version : fallbackVersion;

  return { manifestVersion: version, rfcs };
};

/** Resolves the RFC pin using the same repo/ref/offline-fallback (FM-4) rules as `rfc-score`. */
export const resolveRfcPin = async (
  rootDir: string,
  settings: AiContextSettings,
  rfcScoreRef: string,
  load: ManifestLoader = loadRfcManifest,
): Promise<RfcPin> => {
  const ref = settings.rfc.ref ?? rfcScoreRef;
  const source = settings.rfc.manifestPath;

  const loaded = await load({
    rootDir,
    rfcRef: ref,
    allowFloatingRef: true,
    warnOnly: true,
    ...(source === undefined ? {} : { rfcSource: source }),
  });

  if (loaded.sourceMode === 'fallback') return { manifestVersion: ref, rfcs: pinFromManifest(loaded.manifest, ref).rfcs };

  return pinFromManifest(loaded.manifest, ref);
};

const PIN_MARKER_RE = /<!-- rfc-pin: manifest=(\S+) -->/;

/** Verifies single-source RFC pin consistency across config (`rfcScore.rfcRef` vs `aiContext.rfc.ref`) and generated adapters. */
export const checkRfcPinConsistency = (input: {
  readonly rootDir: string;
  readonly settings: AiContextSettings;
  readonly rfcScoreRef: string;
  readonly expectedPin?: string;
}): ContextFinding[] => {
  const findings: ContextFinding[] = [];
  const configuredRfcRef = input.settings.rfc.ref;
  if (configuredRfcRef && configuredRfcRef !== input.rfcScoreRef) {
    findings.push({
      code: 'pin-source-mismatch',
      severity: 'error',
      path: 'build-once-spa.config.ts',
      message: `Single-source RFC pin mismatch: aiContext.rfc.ref (${configuredRfcRef}) != rfcScore.rfcRef (${input.rfcScoreRef}).`,
    });
  }

  const effectivePin = input.expectedPin ?? configuredRfcRef ?? input.rfcScoreRef;
  const seenPins = new Set<string>();

  for (const target of input.settings.targets) {
    const absPath = path.isAbsolute(target.path) ? target.path : path.resolve(input.rootDir, target.path);
    if (!fs.existsSync(absPath)) continue;

    const match = PIN_MARKER_RE.exec(fs.readFileSync(absPath, 'utf8'));
    if (!match?.[1]) continue;

    seenPins.add(match[1]);
    if (match[1] !== effectivePin) {
      findings.push({
        code: 'pin-source-mismatch',
        severity: 'error',
        path: target.path,
        message: `Adapter RFC pin (${match[1]}) diverges from single-source config pin (${effectivePin}).`,
      });
    }
  }

  if (seenPins.size > 1) {
    findings.push({
      code: 'pin-source-mismatch',
      severity: 'error',
      path: input.settings.sourceDir,
      message: `Multiple divergent RFC pins detected across adapters: ${[...seenPins].sort().join(', ')}.`,
    });
  }

  return findings;
};
