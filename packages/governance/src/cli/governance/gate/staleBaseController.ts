import {
  STALE_BASE_CLI_FLAG,
  STALE_BASE_HTTP_STATUS,
} from '#config/defaults/staleBaseCliDefaults.ts';
import { STALE_BASE_DEFAULT_REFS, STALE_BASE_MODE } from '#config/defaults/staleBaseDefaults.ts';
import { evaluateStaleBaseBranch, probeLocalBaseFreshness } from '#pr/staleBase/staleBaseBranchCheck.ts';
import { getOptionalFlag, getOptionalNumberFlag } from '#cli/core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '#cli/core/types.ts';

/** Handles `build-once-gov check-stale-base` to detect merge-base staleness and conflict risk. */
export const handleCheckStaleBase = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, STALE_BASE_CLI_FLAG.ROOT) ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, STALE_BASE_CLI_FLAG.CONFIG),
  );
  const baseRef = getOptionalFlag(event.flags, STALE_BASE_CLI_FLAG.BASE) ?? STALE_BASE_DEFAULT_REFS.BASE;
  const headRef = getOptionalFlag(event.flags, STALE_BASE_CLI_FLAG.HEAD) ?? STALE_BASE_DEFAULT_REFS.HEAD;
  const maxCommitsBehind = getOptionalNumberFlag(event.flags, STALE_BASE_CLI_FLAG.MAX_COMMITS_BEHIND);
  const maxMergeBaseAgeHours = getOptionalNumberFlag(event.flags, STALE_BASE_CLI_FLAG.MAX_AGE_HOURS);

  const basePolicy = loaded.config.changesetPolicy.staleBaseBranch;
  const policy = {
    ...basePolicy,
    ...(maxCommitsBehind === undefined ? {} : { maxCommitsBehind }),
    ...(maxMergeBaseAgeHours === undefined ? {} : { maxMergeBaseAgeHours }),
  };

  const metrics = probeLocalBaseFreshness({ cwd: rootDir, baseRef, headRef });
  const finding = evaluateStaleBaseBranch(metrics, policy);

  if (finding && finding.severity === STALE_BASE_MODE.ERROR) {
    return createGovFailure(
      'Stale Base Branch',
      finding.message,
      STALE_BASE_HTTP_STATUS.UNPROCESSABLE_ENTITY,
      { ok: false, metrics, finding },
    );
  }

  return createGovSuccess('Base branch freshness check passed', {
    ok: true,
    metrics,
    ...(finding ? { finding } : {}),
  });
};
