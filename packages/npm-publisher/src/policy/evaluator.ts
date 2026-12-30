import type { DiscoveredPackage } from '../types.ts';
import type { ResolvedPublishPolicyProfile } from './types.ts';

interface ParsedSemver {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
  readonly prerelease: string | null;
}

const parseSemver = (version: string): ParsedSemver | null => {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(version.trim());
  if (!m) return null;

  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] ?? null,
  };
};

/** Deterministic semver comparison returning -1, 0, or 1. */
export const compareSemver = (a: string, b: string): number => {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  if (!pa || !pb) return a.localeCompare(b);

  if (pa.major !== pb.major) return pa.major < pb.major ? -1 : 1;
  if (pa.minor !== pb.minor) return pa.minor < pb.minor ? -1 : 1;
  if (pa.patch !== pb.patch) return pa.patch < pb.patch ? -1 : 1;

  if (pa.prerelease === pb.prerelease) return 0;
  if (pa.prerelease === null) return 1;
  if (pb.prerelease === null) return -1;

  return pa.prerelease < pb.prerelease ? -1 : 1;
};

/**
 * Enforces latest-tag protection: blocks prereleases targeting `latest` and
 * blocks overwriting or downgrading an existing `dist-tags.latest` unless `forceLatestTag` is set.
 */
export const evaluateLatestTagProtection = (options: {
  readonly packageName: string;
  readonly effectiveVersion: string;
  readonly distTag: string;
  readonly policy: ResolvedPublishPolicyProfile;
  readonly registryLatestVersion?: string | null;
}): string | null => {
  const { packageName, effectiveVersion, distTag, policy, registryLatestVersion } = options;
  if (distTag !== 'latest' || !policy.protectLatestTag || policy.forceLatestTag) {
    return null;
  }

  if (policy.profile === 'prerelease') {
    return `[${packageName}] Blocked: prerelease channel "${policy.channel}" (${effectiveVersion}) cannot target "latest" tag without --force-latest.`;
  }

  if (registryLatestVersion && compareSemver(effectiveVersion, registryLatestVersion) <= 0) {
    return `[${packageName}] Blocked: publishing ${effectiveVersion} to "latest" would overwrite/downgrade existing latest (${registryLatestVersion}) without --force-latest.`;
  }

  return null;
};

/** Validates signature and latest-tag policy gates for a single package entry. */
export const validateEntryAgainstPolicy = (options: {
  readonly pkg: DiscoveredPackage;
  readonly effectiveVersion: string;
  readonly distTag: string;
  readonly policy: ResolvedPublishPolicyProfile;
  readonly dryRun: boolean;
  readonly registryLatestVersion?: string | null;
}): string[] => {
  const errors: string[] = [];
  const { pkg, effectiveVersion, distTag, policy, dryRun, registryLatestVersion } = options;

  const latestErr = evaluateLatestTagProtection({
    packageName: pkg.name,
    effectiveVersion,
    distTag,
    policy,
    ...(registryLatestVersion !== undefined ? { registryLatestVersion } : {}),
  });
  if (latestErr) errors.push(latestErr);

  if (policy.signaturePolicy === 'required' && !policy.signatureSatisfied && !dryRun) {
    errors.push(
      `[${pkg.name}] Signature required by "${policy.channel}" policy profile; provide signature credentials or run with --dry-run.`,
    );
  }

  return errors;
};
