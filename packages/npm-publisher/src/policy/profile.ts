import { resolvePublisherProcessEnv } from '../config/defaults.ts';
import { PROVENANCE_MODE } from '../config/registryEnums.ts';
import {
  PUBLISH_POLICY_ERROR_CODE,
  PUBLISH_POLICY_ERROR_REGISTRY,
} from '../config/policyEnums.ts';
import { parseProvenanceMode } from '../provenancePolicy.ts';
import type { ProvenanceMode } from '../types.ts';
import type {
  PrereleaseChannelSuffix,
  PublishChannel,
  PublishPolicyErrorCode,
  PublishPolicyProfileInput,
  PublishProfileMode,
  ResolvedPublishPolicyProfile,
  SignaturePolicyMode,
} from './types.ts';

/** Schema version for serialized publish policy profile decisions and plan artifacts. */
export const PUBLISH_POLICY_SCHEMA_VERSION = '1.0.0' as const;

/** Typed error thrown when publish policy profile inputs or safety gates fail. */
export class PublishPolicyError extends Error {
  readonly code: PublishPolicyErrorCode;
  readonly details?: Readonly<Record<string, unknown>>;

  constructor(code: PublishPolicyErrorCode, message?: string, details?: Readonly<Record<string, unknown>>) {
    super(message ?? PUBLISH_POLICY_ERROR_REGISTRY[code].message);
    this.name = 'PublishPolicyError';
    this.code = code;

    if (details !== undefined) {
      this.details = details;
    }
  }
}

interface ChannelPolicyDefaults {
  readonly prereleaseSuffix: PrereleaseChannelSuffix;
  readonly prereleaseTag: string;
  readonly releaseTag: string;
  readonly provenanceMode: ProvenanceMode;
  readonly signaturePolicy: SignaturePolicyMode;
}

const CHANNEL_DEFAULTS: Readonly<Record<PublishChannel, ChannelPolicyDefaults>> = Object.freeze({
  dev: {
    prereleaseSuffix: 'alpha',
    prereleaseTag: 'dev',
    releaseTag: 'dev',
    provenanceMode: PROVENANCE_MODE.NEVER,
    signaturePolicy: 'none',
  },
  stg: {
    prereleaseSuffix: 'beta',
    prereleaseTag: 'stg',
    releaseTag: 'stg',
    provenanceMode: PROVENANCE_MODE.AUTO,
    signaturePolicy: 'optional',
  },
  prd: {
    prereleaseSuffix: 'rc',
    prereleaseTag: 'rc',
    releaseTag: 'latest',
    provenanceMode: PROVENANCE_MODE.ALWAYS,
    signaturePolicy: 'required',
  },
});

const parseProfileMode = (input?: string): PublishProfileMode => {
  const normalized = String(input ?? 'release').trim().toLowerCase();
  if (normalized === 'release' || normalized === 'prerelease') return normalized;

  throw new PublishPolicyError(PUBLISH_POLICY_ERROR_CODE.INVALID_POLICY_PROFILE, `Invalid publish profile "${input}". Expected "release" or "prerelease".`, {
    provided: input,
    allowed: ['release', 'prerelease'],
  });
};

const parseChannel = (input?: string): PublishChannel => {
  const normalized = String(input ?? 'prd').trim().toLowerCase();
  if (normalized === 'dev' || normalized === 'stg' || normalized === 'prd') return normalized;

  throw new PublishPolicyError(PUBLISH_POLICY_ERROR_CODE.INVALID_POLICY_CHANNEL, `Invalid publish channel "${input}". Expected "dev", "stg", or "prd".`, {
    provided: input,
    allowed: ['dev', 'stg', 'prd'],
  });
};

const hasSignatureCredential = (input: PublishPolicyProfileInput, env: Readonly<Record<string, string | undefined>>): boolean => {
  if (input.signatureProvided) return true;

  return Boolean(
    env['NPM_PUBLISH_SIGNATURE_KEY']?.trim()
    || env['COSIGN_EXPERIMENTAL']?.trim()
    || env['ACTIONS_ID_TOKEN_REQUEST_URL']?.trim()
    || env['NPM_ID_TOKEN']?.trim(),
  );
};

/** Resolves a deterministic `ResolvedPublishPolicyProfile`: explicit options > env > channel defaults. */
export const resolvePublishPolicyProfile = (
  input: PublishPolicyProfileInput = {},
  env: Readonly<Record<string, string | undefined>> = resolvePublisherProcessEnv(),
): ResolvedPublishPolicyProfile => {
  const profile = parseProfileMode(input.profile ?? env['NPM_PUBLISH_PROFILE'] ?? 'release');
  const channel = parseChannel(input.channel ?? env['NPM_PUBLISH_CHANNEL'] ?? 'prd');
  const defaults = CHANNEL_DEFAULTS[channel];

  const rawPrereleaseId = input.prereleaseId ?? env['NPM_PUBLISH_PRERELEASE_ID'] ?? '0';
  const prereleaseId = profile === 'prerelease' ? (String(rawPrereleaseId).trim() || '0') : null;
  const prereleaseSuffix = profile === 'prerelease' ? defaults.prereleaseSuffix : null;

  const fallbackTag = profile === 'prerelease' ? defaults.prereleaseTag : defaults.releaseTag;
  const distTag = String(input.tag ?? env['NPM_PUBLISH_TAG'] ?? fallbackTag).trim() || fallbackTag;

  const provenanceMode: ProvenanceMode = input.provenance !== undefined
    ? parseProvenanceMode(input.provenance)
    : env['NPM_PUBLISH_PROVENANCE'] !== undefined
      ? parseProvenanceMode(env['NPM_PUBLISH_PROVENANCE'])
      : defaults.provenanceMode;

  const signaturePolicy: SignaturePolicyMode = input.requireSignature
    ? 'required'
    : profile === 'release'
      ? defaults.signaturePolicy
      : defaults.signaturePolicy === 'required'
        ? 'optional'
        : defaults.signaturePolicy;

  const forceLatestTag = Boolean(
    input.forceLatestTag ?? (env['NPM_PUBLISH_FORCE_LATEST'] === 'true' || env['NPM_PUBLISH_FORCE_LATEST'] === '1'),
  );

  return Object.freeze({
    schemaVersion: PUBLISH_POLICY_SCHEMA_VERSION,
    profile,
    channel,
    prereleaseSuffix,
    prereleaseId,
    distTag,
    provenanceMode,
    signaturePolicy,
    signatureSatisfied: hasSignatureCredential(input, env),
    protectLatestTag: input.protectLatestTag ?? true,
    forceLatestTag,
  });
};

/** Formats a package version according to the resolved policy profile and channel suffix. */
export const formatChannelVersion = (baseVersion: string, policy: ResolvedPublishPolicyProfile): string => {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(baseVersion.trim());
  if (!match) {
    throw new PublishPolicyError('INVALID_SEMVER_FOR_CHANNEL', `Invalid semver "${baseVersion}" for publish policy.`, {
      version: baseVersion,
    });
  }

  const core = `${match[1]}.${match[2]}.${match[3]}`;
  if (policy.profile === 'release') return core;

  return `${core}-${policy.prereleaseSuffix ?? 'alpha'}.${policy.prereleaseId ?? '0'}`;
};
