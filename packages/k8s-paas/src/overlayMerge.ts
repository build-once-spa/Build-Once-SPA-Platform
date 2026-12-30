import { isPlainRecord } from './validatePrimitives.ts';

/** Precedence layer that supplied a resolved `WorkloadSpec` field. */
export type WorkloadOverlaySource = 'base' | 'channel' | 'env';

/** Partial recursive overlay record applied on top of a base `WorkloadSpec`. */
export type WorkloadOverlayLayer = Readonly<Record<string, unknown>>;

/** Deep-clones a JSON-compatible value without mutating the source object tree. */
export const cloneDeep = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(cloneDeep);
  if (isPlainRecord(value)) {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) {
      const entry = value[key];
      if (entry !== undefined) out[key] = cloneDeep(entry);
    }
    return out;
  }
  return value;
};

/** Records `'base'` provenance for every leaf key in a cloned base `WorkloadSpec`. */
export const recordBaseSources = (
  record: Record<string, unknown>,
  sources: Record<string, WorkloadOverlaySource>,
  prefix = '',
): void => {
  for (const key of Object.keys(record).sort()) {
    const val = record[key];
    const dotted = prefix ? `${prefix}.${key}` : key;
    if (isPlainRecord(val)) {
      recordBaseSources(val, sources, dotted);
    } else if (val !== undefined) {
      sources[dotted] = 'base';
    }
  }
};

/** Deterministically deep-merges an overlay layer into a target record while updating `sources`. */
export const mergeLayerIntoTarget = (
  target: Record<string, unknown>,
  overlay: WorkloadOverlayLayer,
  layer: WorkloadOverlaySource,
  sources: Record<string, WorkloadOverlaySource>,
  prefix = '',
): Record<string, unknown> => {
  const out: Record<string, unknown> = { ...target };
  for (const key of Object.keys(overlay).sort()) {
    const nextVal = overlay[key];
    if (nextVal === undefined) continue;
    const dotted = prefix ? `${prefix}.${key}` : key;
    const prevVal = out[key];
    if (isPlainRecord(prevVal) && isPlainRecord(nextVal)) {
      out[key] = mergeLayerIntoTarget(prevVal, nextVal, layer, sources, dotted);
    } else {
      out[key] = cloneDeep(nextVal);
      sources[dotted] = layer;
    }
  }
  return out;
};
