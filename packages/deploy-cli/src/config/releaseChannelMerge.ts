import { OVERLAY_LAYER_SOURCE } from './overlayEnums.ts';
import { RELEASE_CHANNEL_ERROR_CODE } from './releaseChannelEnums.ts';
import { ReleaseChannelConfigError } from './releaseChannelSchema.ts';
import type {
  OverlayLayerSource,
  OverlayRecord,
  OverlayValue,
  ReadonlyOverlaySourceMap,
} from './types.ts';

interface ReadonlyPlainObject { readonly [key: string]: unknown; }
interface MutablePlainObject { [key: string]: unknown; }
interface MutableOverlayRecord { [key: string]: OverlayValue; }
interface MutableOverlaySourceMap { [key: string]: OverlayLayerSource; }

const isPlainObject = (value: unknown): value is ReadonlyPlainObject => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const isOverlayRecord = (value: unknown): value is OverlayRecord => {
  if (!isPlainObject(value)) return false;
  for (const v of Object.values(value)) {
    if (
      typeof v !== 'string' &&
      typeof v !== 'number' &&
      typeof v !== 'boolean' &&
      !Array.isArray(v) &&
      !isPlainObject(v)
    ) {
      return false;
    }
  }
  return true;
};

const sortObjectKeysDeep = (record: OverlayRecord): OverlayRecord => {
  const sorted: MutableOverlayRecord = {};
  for (const key of Object.keys(record).sort()) {
    const val = record[key];
    if (val === undefined) continue;
    sorted[key] = isOverlayRecord(val) ? sortObjectKeysDeep(val) : val;
  }
  return sorted;
};

/** Serializes an object with deterministic sorted keys at every nesting level. */
export const canonicalJsonStringify = (value: unknown, pretty = false): string => {
  const normalize = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(normalize);
    if (isPlainObject(node)) {
      const out: MutablePlainObject = {};
      for (const key of Object.keys(node).sort()) {
        const val = node[key];
        if (val !== undefined) out[key] = normalize(val);
      }
      return out;
    }
    return node;
  };
  return pretty
    ? `${JSON.stringify(normalize(value), null, 2)}\n`
    : JSON.stringify(normalize(value));
};

const mergeTwoRecords = (
  target: OverlayRecord,
  overlay: OverlayRecord,
  layer: OverlayLayerSource,
  sources: MutableOverlaySourceMap,
  prefix = '',
  rejectUnknownKeys = false,
): OverlayRecord => {
  const out: MutableOverlayRecord = { ...target };

  for (const key of Object.keys(overlay).sort()) {
    const nextVal = overlay[key];
    if (nextVal === undefined) continue;

    const dottedKey = prefix ? `${prefix}.${key}` : key;
    const prevVal = out[key];
    if (rejectUnknownKeys && prevVal === undefined) {
      throw new ReleaseChannelConfigError(
        RELEASE_CHANNEL_ERROR_CODE.UNKNOWN_KEY,
        `Unknown overlay key "${dottedKey}" in ${layer} layer (not declared in base).`,
      );
    }

    if (isOverlayRecord(prevVal) && isOverlayRecord(nextVal)) {
      out[key] = mergeTwoRecords(prevVal, nextVal, layer, sources, dottedKey, rejectUnknownKeys);
    } else {
      out[key] = isOverlayRecord(nextVal) ? sortObjectKeysDeep(nextVal) : nextVal;
      sources[dottedKey] = layer;
    }
  }

  return sortObjectKeysDeep(out);
};

const recordBaseSources = (
  rec: OverlayRecord,
  sources: MutableOverlaySourceMap,
  prefix = '',
): void => {
  for (const key of Object.keys(rec).sort()) {
    const val = rec[key];
    const dotted = prefix ? `${prefix}.${key}` : key;
    if (isOverlayRecord(val)) {
      recordBaseSources(val, sources, dotted);
    } else {
      sources[dotted] = OVERLAY_LAYER_SOURCE.BASE;
    }
  }
};

/**
 * Deterministically merges `base -> channel -> env` overlays with explicit precedence.
 * Fail-closed when `channel` or `env` introduces keys not declared in `base` (when strict).
 */
export const mergeOverlayLayers = (
  base: OverlayRecord,
  channelOverlay: OverlayRecord,
  envOverlay?: OverlayRecord,
  strictBaseKeys = true,
): { config: OverlayRecord; sources: ReadonlyOverlaySourceMap } => {
  const sources: MutableOverlaySourceMap = {};
  const sortedBase = sortObjectKeysDeep(base);
  recordBaseSources(sortedBase, sources);

  const afterChannel = mergeTwoRecords(
    sortedBase,
    channelOverlay,
    OVERLAY_LAYER_SOURCE.CHANNEL,
    sources,
    '',
    strictBaseKeys,
  );
  const afterEnv = envOverlay
    ? mergeTwoRecords(afterChannel, envOverlay, OVERLAY_LAYER_SOURCE.ENV, sources, '', strictBaseKeys)
    : afterChannel;

  const sortedSources: MutableOverlaySourceMap = {};
  for (const k of Object.keys(sources).sort()) {
    const v = sources[k];
    if (v) sortedSources[k] = v;
  }

  return { config: afterEnv, sources: sortedSources };
};
