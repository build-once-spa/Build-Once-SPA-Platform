import type { WorkloadDiagnostic, WorkloadSpec } from './types.ts';
import { WORKLOAD_ERROR_CODE } from './workloadErrorCode.ts';
import { WorkloadSpecError } from './workloadSchema.ts';

const REPO_SEGMENT_RE =
  /^(?:[a-z0-9]+(?:[._-][a-z0-9]+)*(?::[0-9]+)?\/)?[a-z0-9]+(?:[._/-][a-z0-9]+)*$/;
const TAG_RE = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;
const SHA256_DIGEST_RE = /^sha256:[a-f0-9]{64}$/;
const LOCAL_CHANNELS = new Set(['local', 'localhost']);

/** Parsed components of an OCI image reference. */
export interface ParsedOciImageRef {
  readonly repository: string;
  readonly tag?: string;
  readonly digest?: string;
  readonly hasDigest: boolean;
}

const isLocalChannel = (channel: string): boolean => LOCAL_CHANNELS.has(channel.trim());

/** Parses an OCI image reference into repository, optional tag, and optional `@sha256:...` digest. */
export const parseOciImageReference = (image: string): ParsedOciImageRef | undefined => {
  const trimmed = image.trim();
  if (!trimmed || /\s/.test(trimmed)) return undefined;

  const atIdx = trimmed.indexOf('@');
  const nameAndTag = atIdx === -1 ? trimmed : trimmed.slice(0, atIdx);
  const digest = atIdx === -1 ? undefined : trimmed.slice(atIdx + 1);
  if (!nameAndTag) return undefined;

  const lastSlash = nameAndTag.lastIndexOf('/');
  const colonIdx = nameAndTag.indexOf(':', lastSlash + 1);
  const repository = colonIdx === -1 ? nameAndTag : nameAndTag.slice(0, colonIdx);
  const tag = colonIdx === -1 ? undefined : nameAndTag.slice(colonIdx + 1);

  if (!REPO_SEGMENT_RE.test(repository)) return undefined;
  if (tag !== undefined && !TAG_RE.test(tag)) return undefined;

  return {
    repository,
    ...(tag !== undefined ? { tag } : {}),
    ...(digest !== undefined ? { digest } : {}),
    hasDigest: digest !== undefined,
  };
};

/**
 * Evaluates a single container image against the immutable OCI digest policy.
 * Rejects mutable tags (`:latest`, `:main`, untagged) in non-local channels (`dev`, `staging`, `prod`, `pr-<n>`).
 */
export const validateOciImagePolicy = (
  image: string,
  containerName: string,
  channel: string,
  allowMutableInLocal = true,
): WorkloadDiagnostic | undefined => {
  const path = `containers.${containerName}.image`;
  const parsed = parseOciImageReference(image);
  if (!parsed) {
    return {
      code: WORKLOAD_ERROR_CODE.INVALID_IMAGE_DIGEST,
      path,
      message: `Container "${containerName}" has malformed OCI image reference "${image}".`,
      remediation: 'Use a valid OCI reference formatted as "<registry>/<repo>@sha256:<64-hex>".',
    };
  }

  if (parsed.digest !== undefined) {
    if (!SHA256_DIGEST_RE.test(parsed.digest)) {
      return {
        code: WORKLOAD_ERROR_CODE.INVALID_IMAGE_DIGEST,
        path,
        message: `Container "${containerName}" image digest "${parsed.digest}" must be "sha256:<64 lowercase hex>".`,
        remediation: `Resolve an immutable SHA-256 digest: crane digest ${parsed.repository}${parsed.tag ? `:${parsed.tag}` : ''}`,
      };
    }
    return undefined;
  }

  if (isLocalChannel(channel) && allowMutableInLocal) return undefined;

  const tagHint = parsed.tag ? `:${parsed.tag}` : ' (untagged)';
  return {
    code: WORKLOAD_ERROR_CODE.MUTABLE_IMAGE_REFERENCE,
    path,
    message: `Mutable image reference "${image}"${tagHint} is forbidden in channel "${channel}".`,
    remediation: `Resolve tag to an immutable digest in CI (e.g. "crane digest ${image}") and reference "${parsed.repository}@sha256:<64-hex>".`,
  };
};

/** Evaluates all container images in a `WorkloadSpec` and returns any OCI digest policy diagnostics. */
export const evaluateWorkloadOciDigests = (
  spec: WorkloadSpec,
  channel: string,
  allowMutableInLocal = true,
): readonly WorkloadDiagnostic[] => {
  const diagnostics: WorkloadDiagnostic[] = [];
  for (const name of Object.keys(spec.containers).sort()) {
    const container = spec.containers[name];
    if (!container) continue;
    const finding = validateOciImagePolicy(container.image, name, channel, allowMutableInLocal);
    if (finding) diagnostics.push(finding);
  }
  return diagnostics;
};

/** Asserts that all container images in `spec` satisfy the immutable OCI digest policy for `channel`. */
export const assertOciDigestPolicy = (
  spec: WorkloadSpec,
  channel: string,
  allowMutableInLocal = true,
): void => {
  const diagnostics = evaluateWorkloadOciDigests(spec, channel, allowMutableInLocal);
  const first = diagnostics[0];
  if (first) {
    throw new WorkloadSpecError(first.code, first.message, diagnostics);
  }
};
