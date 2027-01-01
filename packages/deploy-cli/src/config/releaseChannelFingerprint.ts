import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import { RELEASE_CHANNEL_ERROR_CODE } from './releaseChannelEnums.ts';
import { canonicalJsonStringify } from './releaseChannelMerge.ts';
import { ReleaseChannelConfigError } from './releaseChannelSchema.ts';

const SHA256_HEX_RE = /^[a-f0-9]{64}$/;

/** Computes a deterministic SHA-256 fingerprint from raw lockfile text (LF-normalized). */
export const computeLockfileFingerprintFromContent = (content: string): string => {
  if (typeof content !== 'string' || content.trim().length === 0) {
    throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.LOCKFILE_ERROR, 'Lockfile content must be a non-empty string.');
  }
  const normalized = content.replace(/\r\n/g, '\n');
  return createHash('sha256').update(normalized, 'utf8').digest('hex');
};

/** Reads a lockfile from disk and returns its deterministic SHA-256 fingerprint. */
export const computeLockfileFingerprintFromFile = async (lockfilePath: string): Promise<string> => {
  let content: string;
  try {
    content = await fs.readFile(lockfilePath, 'utf8');
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.LOCKFILE_ERROR, `Failed to read lockfile "${lockfilePath}": ${detail}`);
  }
  return computeLockfileFingerprintFromContent(content);
};

/** Resolves a deterministic SHA-256 lockfile fingerprint from explicit hash, content, or file path. */
export const computeLockfileFingerprint = async (options: {
  lockfileFingerprint?: string;
  lockfileContent?: string;
  lockfilePath?: string;
}): Promise<string> => {
  if (options.lockfileFingerprint !== undefined) {
    const normalized = options.lockfileFingerprint.trim().toLowerCase();
    if (!SHA256_HEX_RE.test(normalized)) {
      throw new ReleaseChannelConfigError(RELEASE_CHANNEL_ERROR_CODE.LOCKFILE_ERROR, 'lockfileFingerprint must be a 64-char hex SHA-256 digest.');
    }
    return normalized;
  }

  if (options.lockfileContent !== undefined) return computeLockfileFingerprintFromContent(options.lockfileContent);
  if (options.lockfilePath !== undefined) return computeLockfileFingerprintFromFile(options.lockfilePath);

  throw new ReleaseChannelConfigError(
    RELEASE_CHANNEL_ERROR_CODE.LOCKFILE_ERROR,
    'Lockfile fingerprint requires lockfilePath, lockfileContent, or lockfileFingerprint.',
  );
};

/** Computes a deterministic SHA-256 hash over canonical manifest fields. */
export const computeManifestHash = (payload: Record<string, unknown>): string => {
  return createHash('sha256').update(canonicalJsonStringify(payload, false), 'utf8').digest('hex');
};
