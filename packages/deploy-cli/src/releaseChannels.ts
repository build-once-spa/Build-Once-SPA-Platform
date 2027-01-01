import fs from 'node:fs/promises';
import path from 'node:path';
import { OVERLAY_LAYER_SOURCE } from './config/overlayEnums.ts';
import { RELEASE_CHANNEL_ERROR_CODE } from './config/releaseChannelEnums.ts';
import {
  computeLockfileFingerprint, computeLockfileFingerprintFromContent,
  computeLockfileFingerprintFromFile, computeManifestHash,
} from './config/releaseChannelFingerprint.ts';
import { canonicalJsonStringify, mergeOverlayLayers } from './config/releaseChannelMerge.ts';
import {
  DEFAULT_RELEASE_CHANNELS, RELEASE_CHANNEL_JSON_SCHEMA,
  RELEASE_CHANNEL_SCHEMA_VERSION, ReleaseChannelConfigError,
} from './config/releaseChannelSchema.ts';
import { validateReleaseChannelConfig } from './config/releaseChannelValidate.ts';
import type {
  BuiltInReleaseChannel, EmitChannelManifestsOptions, EmitChannelManifestsResult,
  OverlayLayerSource, OverlayPrimitive, OverlayRecord, OverlayValue,
  ReleaseChannelErrorCode, ReleaseChannelManifest, ReleaseChannelOverlayConfig,
  ResolveReleaseChannelOptions, ResolvedReleaseChannel,
} from './config/types.ts';

export {
  DEFAULT_RELEASE_CHANNELS, RELEASE_CHANNEL_JSON_SCHEMA, RELEASE_CHANNEL_SCHEMA_VERSION,
  ReleaseChannelConfigError, computeLockfileFingerprint, computeLockfileFingerprintFromContent,
  computeLockfileFingerprintFromFile, validateReleaseChannelConfig,
};
export type {
  BuiltInReleaseChannel, EmitChannelManifestsOptions, EmitChannelManifestsResult,
  OverlayLayerSource, OverlayPrimitive, OverlayRecord, OverlayValue,
  ReleaseChannelErrorCode, ReleaseChannelManifest, ReleaseChannelOverlayConfig,
  ResolveReleaseChannelOptions, ResolvedReleaseChannel,
};

const SAFE_ENV_SLUG_RE = /^[a-z][a-z0-9-]{0,63}$/;
const SHA256_HEX_RE = /^[a-f0-9]{64}$/;

/** Resolves a deterministic `base -> channel -> env` overlay with fail-closed validation. */
export const resolveReleaseChannelOverlay = (
  rawConfig: unknown,
  options: ResolveReleaseChannelOptions,
): ResolvedReleaseChannel => {
  const validated = validateReleaseChannelConfig(rawConfig, {
    ...(options.allowedChannels ? { allowedChannels: options.allowedChannels } : {}),
    ...(options.allowedKeys ? { allowedKeys: options.allowedKeys } : {}),
  });

  const channel = options.channel.trim();
  const allowedChannels = validated.allowedChannels ?? DEFAULT_RELEASE_CHANNELS;
  const channelOverlay = validated.channels[channel];
  if (!allowedChannels.includes(channel) || !channelOverlay) {
    throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_CHANNEL, `Channel "${channel}" is not configured or allowed.`);
  }

  const envName = options.env?.trim() || 'default';
  if (envName !== 'default' && !SAFE_ENV_SLUG_RE.test(envName)) {
    throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_ENV, `Invalid environment "${envName}".`);
  }

  const envOverlay =
    envName !== 'default' && validated.environments ? validated.environments[envName] : undefined;
  if (envName !== 'default' && validated.environments && !envOverlay) {
    throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.INVALID_ENV, `Environment "${envName}" is not declared.`);
  }

  const { config, sources } = mergeOverlayLayers(validated.base, channelOverlay, envOverlay, true);
  return {
    schemaVersion: RELEASE_CHANNEL_SCHEMA_VERSION,
    channel,
    environment: envName,
    precedence: [OVERLAY_LAYER_SOURCE.BASE, OVERLAY_LAYER_SOURCE.CHANNEL, OVERLAY_LAYER_SOURCE.ENV],
    config,
    sources,
  };
};

/** Builds a deterministic per-channel manifest with sorted JSON keys and SHA-256 manifestHash. */
export const buildChannelManifest = (
  resolved: ResolvedReleaseChannel,
  lockfileFingerprint: string,
): ReleaseChannelManifest => {
  if (!SHA256_HEX_RE.test(lockfileFingerprint)) {
    throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.LOCKFILE_ERROR, 'Invalid lockfileFingerprint SHA-256 digest.');
  }

  const corePayload = {
    schemaVersion: resolved.schemaVersion,
    channel: resolved.channel,
    environment: resolved.environment,
    precedence: resolved.precedence,
    lockfileFingerprint,
    config: resolved.config,
    sources: resolved.sources,
  };

  const manifestHash = computeManifestHash(corePayload);
  const fullBody = { ...corePayload, manifestHash };
  return { ...fullBody, json: canonicalJsonStringify(fullBody, true) };
};

/** Validates, resolves, and emits deterministic per-channel manifests (or dry-run preview). */
export const emitChannelManifests = async (
  rawConfig: unknown,
  outputDir: string,
  options: EmitChannelManifestsOptions = {},
): Promise<EmitChannelManifestsResult> => {
  const validated = validateReleaseChannelConfig(rawConfig, {
    ...(options.allowedKeys ? { allowedKeys: options.allowedKeys } : {}),
  });

  const lockfileFingerprint = await computeLockfileFingerprint({
    ...(options.lockfileFingerprint !== undefined ? { lockfileFingerprint: options.lockfileFingerprint } : {}),
    ...(options.lockfileContent !== undefined ? { lockfileContent: options.lockfileContent } : {}),
    ...(options.lockfilePath !== undefined ? { lockfilePath: options.lockfilePath } : {}),
  });

  const targetChannels = options.channels && options.channels.length > 0
    ? [...options.channels].sort()
    : Object.keys(validated.channels).sort();

  const manifests = targetChannels.map((channel) => {
    const resolved = resolveReleaseChannelOverlay(validated, {
      channel,
      ...(options.env !== undefined ? { env: options.env } : {}),
      ...(options.allowedKeys ? { allowedKeys: options.allowedKeys } : {}),
    });
    return buildChannelManifest(resolved, lockfileFingerprint);
  });

  const writtenFiles: string[] = [];
  if (!options.dryRun) {
    await fs.mkdir(outputDir, { recursive: true });
    for (const manifest of manifests) {
      const filePath = path.join(outputDir, `channel.${manifest.channel}.manifest.json`);
      await fs.writeFile(filePath, manifest.json, 'utf8');
      writtenFiles.push(filePath);
    }
  }

  return {
    schemaVersion: RELEASE_CHANNEL_SCHEMA_VERSION,
    environment: options.env?.trim() || 'default',
    lockfileFingerprint,
    dryRun: options.dryRun === true,
    outputDir,
    manifests,
    writtenFiles,
  };
};
