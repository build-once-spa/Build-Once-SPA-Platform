import { SEMVER_BUMP } from '../config/apiSurfaceEnums.ts';
import { API_SURFACE_SCHEMA_VERSION, ApiSurfaceError } from './errors.ts';
import type {
  SemverBump,
  SemverComplianceOptions,
  SemverComplianceResult,
} from './types.ts';

interface ParsedSemver {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
}

const BUMP_RANK: Readonly<Record<SemverBump, number>> = {
  none: 0,
  patch: 1,
  minor: 2,
  major: 3,
};

const parseStrictSemver = (version: string): ParsedSemver => {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.exec(version.trim());
  if (!match) {
    throw new ApiSurfaceError('INVALID_SEMVER_VERSION', `Invalid SemVer version "${version}".`, { version });
  }
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
  };
};

/** Computes the actual SemVer bump level between `baseVersion` and `proposedVersion`. */
export const classifyVersionBump = (baseVersion: string, proposedVersion: string): SemverBump => {
  const base = parseStrictSemver(baseVersion);
  const proposed = parseStrictSemver(proposedVersion);

  if (proposed.major > base.major) return SEMVER_BUMP.MAJOR;
  if (proposed.major < base.major) return SEMVER_BUMP.NONE;
  if (proposed.minor > base.minor) return SEMVER_BUMP.MINOR;
  if (proposed.minor < base.minor) return SEMVER_BUMP.NONE;
  if (proposed.patch > base.patch) return SEMVER_BUMP.PATCH;
  return SEMVER_BUMP.NONE;
};

/**
 * Evaluates whether `proposedVersion` satisfies the SemVer bump required by `diff`.
 * Fails closed when a breaking or additive change is under-declared unless a non-empty `waiverReason` is provided.
 */
export const evaluateSemverCompliance = (options: SemverComplianceOptions): SemverComplianceResult => {
  const { baseVersion, proposedVersion, diff, waiverReason } = options;
  const actualBump = classifyVersionBump(baseVersion, proposedVersion);
  const requiredBump = diff.recommendedBump;

  if (BUMP_RANK[actualBump] >= BUMP_RANK[requiredBump]) {
    return {
      schemaVersion: API_SURFACE_SCHEMA_VERSION,
      ok: true,
      baseVersion,
      proposedVersion,
      actualBump,
      requiredBump,
      waived: false,
      waiverReason: null,
      reason: `Proposed bump (${actualBump}) satisfies required bump (${requiredBump}).`,
    };
  }

  const trimmedWaiver = waiverReason?.trim();
  if (trimmedWaiver && trimmedWaiver.length > 0) {
    return {
      schemaVersion: API_SURFACE_SCHEMA_VERSION,
      ok: true,
      baseVersion,
      proposedVersion,
      actualBump,
      requiredBump,
      waived: true,
      waiverReason: trimmedWaiver,
      reason: `Under-declared bump (${actualBump} < ${requiredBump}) explicitly waived: ${trimmedWaiver}`,
    };
  }

  return {
    schemaVersion: API_SURFACE_SCHEMA_VERSION,
    ok: false,
    baseVersion,
    proposedVersion,
    actualBump,
    requiredBump,
    waived: false,
    waiverReason: null,
    reason: `SemVer compliance failed: ${baseVersion} -> ${proposedVersion} is "${actualBump}", but API surface diff requires "${requiredBump}".`,
  };
};
