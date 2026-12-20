import { loadRfcManifest } from '../rfc/rfcManifestLoader.ts';
import type { RfcManifest } from '../rfc/rfcScoreTypes.ts';
import type { AiContextSettings, RfcPin } from './contextTypes.ts';

/** Injectable manifest loader so tests and offline runs never touch the network. */
export type ManifestLoader = (options: Parameters<typeof loadRfcManifest>[0]) => ReturnType<typeof loadRfcManifest>;

/** Derives a deterministic pin (manifest version + sorted RFC ids) from a loaded manifest. */
export function pinFromManifest(manifest: RfcManifest, fallbackVersion: string): RfcPin {
  const rfcs = [...new Set(manifest.rules.map((rule) => rule.rfc))].sort();
  const version = manifest.version && manifest.version !== 'unknown' ? manifest.version : fallbackVersion;

  return { manifestVersion: version, rfcs };
}

/** Resolves the RFC pin using the same repo/ref/offline-fallback (FM-4) rules as `rfc-score`. */
export async function resolveRfcPin(
  rootDir: string,
  settings: AiContextSettings,
  rfcScoreRef: string,
  load: ManifestLoader = loadRfcManifest,
): Promise<RfcPin> {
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
}
