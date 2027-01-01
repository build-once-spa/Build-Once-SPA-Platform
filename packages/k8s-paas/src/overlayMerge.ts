import { isPlainRecord } from './validatePrimitives.ts';

/** Frozen closed-world map of `WorkloadSpec` overlay precedence sources. */
export const WORKLOAD_OVERLAY_SOURCE = Object.freeze({
  BASE: 'base',
  CHANNEL: 'channel',
  ENV: 'env',
} as const);

const WORKLOAD_OVERLAY_SOURCE_SET: ReadonlySet<string> = new Set(Object.values(WORKLOAD_OVERLAY_SOURCE));

/** Precedence layer that supplied a resolved `WorkloadSpec` field. */
export type WorkloadOverlaySource = (typeof WORKLOAD_OVERLAY_SOURCE)[keyof typeof WORKLOAD_OVERLAY_SOURCE];

/** Runtime type guard for `WorkloadOverlaySource`. */
export const isWorkloadOverlaySource = (value: unknown): value is WorkloadOverlaySource =>
  typeof value === 'string' && WORKLOAD_OVERLAY_SOURCE_SET.has(value);

/** Partial recursive overlay record applied on top of a base `WorkloadSpec`. */
export interface WorkloadOverlayLayer {
  readonly [key: string]: unknown;
}

/** Mutable cloned `WorkloadSpec` tree used during deterministic overlay merging. */
export interface WorkloadOverlayRecord {
  [key: string]: unknown;
}

/** Mutable provenance map tracking which layer supplied each dotted `WorkloadSpec` path. */
export type WorkloadOverlayProvenanceMap = Record<string, WorkloadOverlaySource>;

/** Readonly provenance map returned by `mergeWorkloadChannelOverlay`. */
export type ReadonlyWorkloadOverlayProvenanceMap = Readonly<Record<string, WorkloadOverlaySource>>;

/** Deep-clones a JSON-compatible value without mutating the source object tree. */
export const cloneDeep = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(cloneDeep);
  if (isPlainRecord(value)) {
    const out: WorkloadOverlayRecord = {};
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
  record: WorkloadOverlayRecord,
  sources: WorkloadOverlayProvenanceMap,
  prefix = '',
): void => {
  for (const key of Object.keys(record).sort()) {
    const val = record[key];
    const dotted = prefix ? `${prefix}.${key}` : key;
    if (isPlainRecord(val)) {
      recordBaseSources(val, sources, dotted);
    } else if (val !== undefined) {
      sources[dotted] = WORKLOAD_OVERLAY_SOURCE.BASE;
    }
  }
};

/** Deterministically deep-merges an overlay layer into a target record while updating `sources`. */
export const mergeLayerIntoTarget = (
  target: WorkloadOverlayRecord,
  overlay: WorkloadOverlayLayer,
  layer: WorkloadOverlaySource,
  sources: WorkloadOverlayProvenanceMap,
  prefix = '',
): WorkloadOverlayRecord => {
  const out: WorkloadOverlayRecord = { ...target };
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
