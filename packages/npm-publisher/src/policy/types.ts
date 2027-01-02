import type {
  PRERELEASE_CHANNEL_SUFFIX,
  PUBLISH_CHANNEL,
  PUBLISH_PROFILE_MODE,
  PublishPolicyErrorCode,
  SIGNATURE_POLICY_MODE,
} from '../config/policyEnums.ts';
import type { ProvenanceMode } from '../config/registryEnums.ts';

export type { PublishPolicyErrorCode };

/** Supported release lifecycle profile modes. */
export type PublishProfileMode =
  (typeof PUBLISH_PROFILE_MODE)[keyof typeof PUBLISH_PROFILE_MODE];

/** Supported deployment/publish promotion channels. */
export type PublishChannel = (typeof PUBLISH_CHANNEL)[keyof typeof PUBLISH_CHANNEL];

/** Deterministic prerelease suffix mapped from each publish channel. */
export type PrereleaseChannelSuffix =
  (typeof PRERELEASE_CHANNEL_SUFFIX)[keyof typeof PRERELEASE_CHANNEL_SUFFIX];

/** Signature enforcement policy for a resolved publish profile. */
export type SignaturePolicyMode =
  (typeof SIGNATURE_POLICY_MODE)[keyof typeof SIGNATURE_POLICY_MODE];

/** Caller/CLI input options for resolving a publish policy profile. */
export interface PublishPolicyProfileInput {
  readonly profile?: PublishProfileMode | string;
  readonly channel?: PublishChannel | string;
  readonly prereleaseId?: string | number;
  readonly tag?: string;
  readonly provenance?: boolean | ProvenanceMode;
  readonly protectLatestTag?: boolean;
  readonly forceLatestTag?: boolean;
  readonly requireSignature?: boolean;
  readonly signatureProvided?: boolean;
}

/** Fully resolved, immutable publish policy profile attached to plans and artifacts. */
export interface ResolvedPublishPolicyProfile {
  readonly schemaVersion: '1.0.0';
  readonly profile: PublishProfileMode;
  readonly channel: PublishChannel;
  readonly prereleaseSuffix: PrereleaseChannelSuffix | null;
  readonly prereleaseId: string | null;
  readonly distTag: string;
  readonly provenanceMode: ProvenanceMode;
  readonly signaturePolicy: SignaturePolicyMode;
  readonly signatureSatisfied: boolean;
  readonly protectLatestTag: boolean;
  readonly forceLatestTag: boolean;
}
