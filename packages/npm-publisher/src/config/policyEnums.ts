import { createEnumGuard } from './enumGuard.ts';

/** Frozen runtime enum-object for consumer dependency sync modes. */
export const CONSUMER_SYNC_MODE = /*#__PURE__*/ Object.freeze({
  REGISTRY: 'registry',
  LOCAL_FILE: 'local-file',
} as const);

/** Dependency resolution mode for `syncConsumerPackageDependencies`. */
export type ConsumerSyncMode = (typeof CONSUMER_SYNC_MODE)[keyof typeof CONSUMER_SYNC_MODE];

/** Runtime type guard validating whether an unknown value is a `ConsumerSyncMode`. */
export const isConsumerSyncMode: (value: unknown) => value is ConsumerSyncMode =
  createEnumGuard(CONSUMER_SYNC_MODE);

/** Frozen runtime enum-object for publish policy profile validation error codes. */
export const PUBLISH_POLICY_ERROR_CODE = /*#__PURE__*/ Object.freeze({
  INVALID_POLICY_PROFILE: 'INVALID_POLICY_PROFILE',
  INVALID_POLICY_CHANNEL: 'INVALID_POLICY_CHANNEL',
  INVALID_SEMVER_FOR_CHANNEL: 'INVALID_SEMVER_FOR_CHANNEL',
  LATEST_TAG_PROTECTED: 'LATEST_TAG_PROTECTED',
  SIGNATURE_REQUIRED: 'SIGNATURE_REQUIRED',
} as const);

/** Stable typed error codes emitted by publish policy profile validation and gates. */
export type PublishPolicyErrorCode =
  (typeof PUBLISH_POLICY_ERROR_CODE)[keyof typeof PUBLISH_POLICY_ERROR_CODE];

/** Runtime type guard validating whether an unknown value is a `PublishPolicyErrorCode`. */
export const isPublishPolicyErrorCode: (value: unknown) => value is PublishPolicyErrorCode =
  createEnumGuard(PUBLISH_POLICY_ERROR_CODE);

/** Descriptor metadata for a `PublishPolicyErrorCode` entry. */
export interface PublishPolicyErrorDescriptor {
  readonly code: PublishPolicyErrorCode;
  readonly message: string;
}

/** Exhaustive frozen descriptor registry for `PublishPolicyErrorCode`. */
export const PUBLISH_POLICY_ERROR_REGISTRY: Readonly<
  Record<PublishPolicyErrorCode, PublishPolicyErrorDescriptor>
> = Object.freeze({
  INVALID_POLICY_PROFILE: Object.freeze({
    code: 'INVALID_POLICY_PROFILE',
    message: 'Publish policy profile configuration is invalid.',
  }),
  INVALID_POLICY_CHANNEL: Object.freeze({
    code: 'INVALID_POLICY_CHANNEL',
    message: 'Publish policy channel is invalid or unsupported.',
  }),
  INVALID_SEMVER_FOR_CHANNEL: Object.freeze({
    code: 'INVALID_SEMVER_FOR_CHANNEL',
    message: 'Package SemVer version does not match the target publish channel.',
  }),
  LATEST_TAG_PROTECTED: Object.freeze({
    code: 'LATEST_TAG_PROTECTED',
    message: 'Publishing to the protected "latest" dist-tag is forbidden by policy.',
  }),
  SIGNATURE_REQUIRED: Object.freeze({
    code: 'SIGNATURE_REQUIRED',
    message: 'Package provenance or signature is required by publish policy.',
  }),
});
