import {
  WORKLOAD_OVERLAY_SOURCE,
  cloneDeep,
  isWorkloadOverlaySource,
  mergeLayerIntoTarget,
  recordBaseSources,
  type ReadonlyWorkloadOverlayProvenanceMap,
  type WorkloadOverlayLayer,
  type WorkloadOverlayProvenanceMap,
  type WorkloadOverlayRecord,
  type WorkloadOverlaySource,
} from './overlayMerge.ts';
import type { ContainerWorkloadPort } from './ports.ts';
import type { WorkloadSpec } from './types.ts';
import { WORKLOAD_ERROR_CODE } from './workloadErrorCode.ts';
import { isPlainRecord } from './validatePrimitives.ts';
import { WorkloadSpecError } from './workloadSchema.ts';
import { assertValidWorkloadSpec, toContainerWorkloadPort } from './workloadValidate.ts';

export { WORKLOAD_OVERLAY_SOURCE, isWorkloadOverlaySource };
export type {
  ReadonlyWorkloadOverlayProvenanceMap,
  WorkloadOverlayLayer,
  WorkloadOverlayProvenanceMap,
  WorkloadOverlayRecord,
  WorkloadOverlaySource,
};

const CHANNEL_SLUG_RE = /^[a-z][a-z0-9-]{0,63}$/;

/** Configuration pairing a base `WorkloadSpec` with per-channel and optional per-environment overlays. */
export interface WorkloadChannelOverlayConfig {
  readonly base: WorkloadSpec;
  readonly channels: Readonly<Record<string, WorkloadOverlayLayer>>;
  readonly environments?: Readonly<Record<string, WorkloadOverlayLayer>>;
}

/** Structural contract matching `#390` `ResolvedReleaseChannel` from `@build-once-spa/deploy-cli`. */
export interface ReleaseChannelOverlayLike {
  readonly channel: string;
  readonly environment?: string;
  readonly config: Readonly<Record<string, unknown>>;
}

/** Options controlling `mergeWorkloadChannelOverlay`. */
export interface MergeWorkloadOverlayOptions {
  readonly channel: string;
  readonly env?: string;
  readonly allowMutableInLocal?: boolean;
}

/** Deterministic result of merging `base -> channel -> env` onto a `WorkloadSpec`. */
export interface ResolvedWorkloadOverlay {
  readonly channel: string;
  readonly environment: string;
  readonly precedence: readonly [
    typeof WORKLOAD_OVERLAY_SOURCE.BASE,
    typeof WORKLOAD_OVERLAY_SOURCE.CHANNEL,
    typeof WORKLOAD_OVERLAY_SOURCE.ENV,
  ];
  readonly spec: WorkloadSpec;
  readonly port: ContainerWorkloadPort;
  readonly sources: ReadonlyWorkloadOverlayProvenanceMap;
}

const validateChannelSlug = (channel: string): string => {
  const trimmed = channel.trim();
  if (!CHANNEL_SLUG_RE.test(trimmed)) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_CHANNEL, `Invalid release channel slug "${channel}".`);
  }
  return trimmed;
};

/**
 * Deterministically merges `base -> channel -> env` overlays without mutating `config.base`,
 * validates the resulting `WorkloadSpec`, and enforces the OCI digest policy for `options.channel`.
 */
export const mergeWorkloadChannelOverlay = (
  config: WorkloadChannelOverlayConfig,
  options: MergeWorkloadOverlayOptions,
): ResolvedWorkloadOverlay => {
  const channel = validateChannelSlug(options.channel);
  const channelOverlay = config.channels[channel];
  if (!channelOverlay) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_CHANNEL, `Channel "${channel}" is not declared in channels.`);
  }

  const envName = options.env?.trim() || 'default';
  if (envName !== 'default' && !CHANNEL_SLUG_RE.test(envName)) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_OVERLAY, `Invalid environment slug "${envName}".`);
  }

  const envOverlay = envName !== 'default' && config.environments ? config.environments[envName] : undefined;
  if (envName !== 'default' && config.environments && !envOverlay) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_OVERLAY, `Environment "${envName}" is not declared in environments.`);
  }

  const baseClone = cloneDeep(config.base);
  if (!isPlainRecord(baseClone)) {
    throw new WorkloadSpecError(WORKLOAD_ERROR_CODE.INVALID_SCHEMA, 'Base WorkloadSpec must be a plain object.');
  }

  const sources: WorkloadOverlayProvenanceMap = {};
  recordBaseSources(baseClone, sources);
  const afterChannel = mergeLayerIntoTarget(baseClone, channelOverlay, WORKLOAD_OVERLAY_SOURCE.CHANNEL, sources);
  const merged = envOverlay ? mergeLayerIntoTarget(afterChannel, envOverlay, WORKLOAD_OVERLAY_SOURCE.ENV, sources) : afterChannel;

  const spec = assertValidWorkloadSpec(merged, {
    channel,
    ...(options.allowMutableInLocal !== undefined ? { allowMutableInLocal: options.allowMutableInLocal } : {}),
  });

  return {
    channel,
    environment: envName,
    precedence: [WORKLOAD_OVERLAY_SOURCE.BASE, WORKLOAD_OVERLAY_SOURCE.CHANNEL, WORKLOAD_OVERLAY_SOURCE.ENV],
    spec,
    port: toContainerWorkloadPort(spec),
    sources,
  };
};

/**
 * Applies a `#390` `ResolvedReleaseChannel` overlay onto a base `WorkloadSpec` without mutating `baseSpec`,
 * then validates the merged `WorkloadSpec` and enforces the OCI digest policy for `resolvedChannel.channel`.
 */
export const applyReleaseChannelToWorkload = (
  baseSpec: WorkloadSpec,
  resolvedChannel: ReleaseChannelOverlayLike,
  options: { readonly allowMutableInLocal?: boolean } = {},
): ResolvedWorkloadOverlay => {
  const channel = validateChannelSlug(resolvedChannel.channel);
  const envName = resolvedChannel.environment?.trim() || 'default';
  return mergeWorkloadChannelOverlay(
    {
      base: baseSpec,
      channels: { [channel]: resolvedChannel.config },
    },
    {
      channel,
      ...(envName !== 'default' ? { env: envName } : {}),
      ...(options.allowMutableInLocal !== undefined ? { allowMutableInLocal: options.allowMutableInLocal } : {}),
    },
  );
};
