import { STALE_BASE_DEFAULT_REFS, STALE_BASE_MODE } from '#config/defaults/staleBaseDefaults.ts';
import { evaluateStaleBaseBranch, probeLocalBaseFreshness } from '#pr/staleBase/staleBaseBranchCheck.ts';
import { getOptionalFlag, getOptionalNumberFlag } from '#cli/core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '#cli/core/types.ts';

/** Handles `build-once-gov check-stale-base` to detect merge-base staleness and conflict risk. */
export const handleCheckStaleBase = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
  const baseRef = getOptionalFlag(event.flags, 'base') ?? STALE_BASE_DEFAULT_REFS.BASE;
  const headRef = getOptionalFlag(event.flags, 'head') ?? STALE_BASE_DEFAULT_REFS.HEAD;
  const maxCommitsBehind = getOptionalNumberFlag(event.flags, 'max-commits-behind');
  const maxMergeBaseAgeHours = getOptionalNumberFlag(event.flags, 'max-age-hours');

  const basePolicy = loaded.config.changesetPolicy.staleBaseBranch;
  const policy = {
    ...basePolicy,
    ...(maxCommitsBehind === undefined ? {} : { maxCommitsBehind }),
    ...(maxMergeBaseAgeHours === undefined ? {} : { maxMergeBaseAgeHours }),
  };

  const metrics = probeLocalBaseFreshness({ cwd: rootDir, baseRef, headRef });
  const finding = evaluateStaleBaseBranch(metrics, policy);

  if (finding && finding.severity === STALE_BASE_MODE.ERROR) {
    return createGovFailure('Stale Base Branch', finding.message, 422, { ok: false, metrics, finding });
  }

  return createGovSuccess('Base branch freshness check passed', {
    ok: true,
    metrics,
    ...(finding ? { finding } : {}),
  });
};
