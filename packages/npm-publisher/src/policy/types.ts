import type { PublishPolicyErrorCode } from '../config/policyEnums.ts';
import type { ProvenanceMode } from '../config/registryEnums.ts';

export type { PublishPolicyErrorCode };

/** Supported release lifecycle profile modes. */
export type PublishProfileMode = 'release' | 'prerelease';

/** Supported deployment/publish promotion channels. */
export type PublishChannel = 'dev' | 'stg' | 'prd';

/** Deterministic prerelease suffix mapped from each publish channel. */
export type PrereleaseChannelSuffix = 'alpha' | 'beta' | 'rc';

/** Signature enforcement policy for a resolved publish profile. */
export type SignaturePolicyMode = 'none' | 'optional' | 'required';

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
