import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { execFile } from 'node:child_process';
import {
  getCsvFlag,
  getOptionalFlag,
  getOptionalNumberFlag,
  parseRepoSlug,
} from '#cli/core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliFlags, GovernanceCliResponse } from '#cli/core/types.ts';
import { WATCH_CI_CLI_FLAG, WATCH_CI_DEFAULTS } from '#config/defaults/watchCiCliDefaults.ts';
import { createGithubWatchCiTransport } from '#pr/watchCi/githubGraphqlTransport.ts';
import { formatWatchCiReport } from '#pr/watchCi/formatWatchCiReport.ts';
import type { WatchCiPolicy, WatchCiReport, WatchCiRepoTarget } from '#pr/watchCi/types.ts';
import { runWatchCiLoop } from '#pr/watchCi/watchCiLoop.ts';

const ENV_SYNC_TOKEN = 'SYNC_TOKEN';
const ENV_GITHUB_TOKEN = 'GITHUB_TOKEN';
const TERMINAL_BELL = '\x07';

const defaultWatchCiNotify = (report: WatchCiReport): void => {
  process.stdout.write(TERMINAL_BELL);
  if (process.platform === 'darwin') {
    const escaped = JSON.stringify(report.message);
    execFile('osascript', ['-e', `display notification ${escaped} with title "build-once-gov watch-ci"`], () => { });
  }
};

const resolveTargets = (flags: GovernanceCliFlags): { readonly targets?: WatchCiRepoTarget[]; readonly error?: string } => {
  const reposCsv = getCsvFlag(flags, WATCH_CI_CLI_FLAG.REPOS);
  const singleRepo = getOptionalFlag(flags, WATCH_CI_CLI_FLAG.REPO);
  const prNum = getOptionalNumberFlag(flags, WATCH_CI_CLI_FLAG.PR);

  if (flags[WATCH_CI_CLI_FLAG.PR] !== undefined && (prNum === undefined || !Number.isSafeInteger(prNum) || prNum <= 0)) {
    return { error: '--pr must be a positive integer.' };
  }

  const slugs = reposCsv ?? (singleRepo ? [singleRepo] : []);
  if (slugs.length === 0) {
    return { error: 'watch-ci requires --repos <owner/repo,...> or --repo <owner/repo>.' };
  }
  if (prNum !== undefined && slugs.length > 1) {
    return { error: '--pr can only be used with a single repository.' };
  }

  const targets: WatchCiRepoTarget[] = [];
  for (const slug of slugs) {
    const parsed = parseRepoSlug(slug);
    if (!parsed) return { error: `Invalid repository slug "${slug}". Expected <owner/repo>.` };
    targets.push({ ...parsed, ...(prNum === undefined ? {} : { prNumber: prNum }) });
  }
  return { targets };
};

const resolvePolicy = (flags: GovernanceCliFlags): { readonly policy?: WatchCiPolicy; readonly error?: string } => {
  const timeoutSec = getOptionalNumberFlag(flags, WATCH_CI_CLI_FLAG.TIMEOUT_SEC) ?? WATCH_CI_DEFAULTS.TIMEOUT_SEC;
  const initialSec = getOptionalNumberFlag(flags, WATCH_CI_CLI_FLAG.INITIAL_INTERVAL_SEC) ?? WATCH_CI_DEFAULTS.INITIAL_INTERVAL_SEC;
  const maxSec = getOptionalNumberFlag(flags, WATCH_CI_CLI_FLAG.MAX_INTERVAL_SEC) ?? WATCH_CI_DEFAULTS.MAX_INTERVAL_SEC;
  const logTailLines = getOptionalNumberFlag(flags, WATCH_CI_CLI_FLAG.LOG_TAIL_LINES) ?? WATCH_CI_DEFAULTS.LOG_TAIL_LINES;

  if (timeoutSec < 0 || initialSec < 0 || maxSec < 0 || logTailLines < 0) {
    return { error: 'Numeric timing/log flags must be non-negative.' };
  }

  const failFast = flags[WATCH_CI_CLI_FLAG.NO_FAIL_FAST] !== true && flags[WATCH_CI_CLI_FLAG.FAIL_FAST] !== 'false';
  return {
    policy: {
      expectedChecks: getCsvFlag(flags, WATCH_CI_CLI_FLAG.EXPECTED) ?? [],
      failFast,
      timeoutMs: timeoutSec * 1000,
      initialIntervalMs: initialSec * 1000,
      maxIntervalMs: Math.max(initialSec, maxSec) * 1000,
      logTailLines: Math.floor(logTailLines),
    },
  };
};

/** Handles `build-once-gov watch-ci` for reactive multi-repo GraphQL CI polling. */
export const handleWatchCi = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const targetResolution = resolveTargets(event.flags);
  if (targetResolution.error || !targetResolution.targets) {
    return createGovFailure('Invalid Watch CI Flags', targetResolution.error ?? 'Invalid repository targets.', HTTP_STATUS.BAD_REQUEST);
  }

  const policyResolution = resolvePolicy(event.flags);
  if (policyResolution.error || !policyResolution.policy) {
    return createGovFailure('Invalid Watch CI Policy', policyResolution.error ?? 'Invalid policy flags.', HTTP_STATUS.BAD_REQUEST);
  }

  const fetchImpl = event.services.fetchImpl ?? fetch;
  const apiBase = (getOptionalFlag(event.flags, WATCH_CI_CLI_FLAG.API_BASE_URL) ?? WATCH_CI_DEFAULTS.API_BASE_URL).replace(/\/+$/, '');
  const token = getOptionalFlag(event.flags, WATCH_CI_CLI_FLAG.TOKEN)
    ?? event.services.resolveEnv(ENV_SYNC_TOKEN)
    ?? event.services.resolveEnv(ENV_GITHUB_TOKEN);

  const transport = createGithubWatchCiTransport({
    apiBase,
    fetchImpl,
    ...(token ? { token } : {}),
  });
  const notifyEnabled = event.flags[WATCH_CI_CLI_FLAG.NOTIFY] === true;
  const notify = notifyEnabled ? (event.services.watchCiNotify ?? defaultWatchCiNotify) : undefined;

  let report: WatchCiReport;
  try {
    report = await runWatchCiLoop({
      targets: targetResolution.targets,
      policy: policyResolution.policy,
      transport,
      ...(notify ? { notify } : {}),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return createGovFailure('Watch CI Transport Error', msg, HTTP_STATUS.BAD_GATEWAY);
  }

  const rawText = event.flags[WATCH_CI_CLI_FLAG.JSON] === true ? undefined : formatWatchCiReport(report);
  return report.ok
    ? createGovSuccess(report.message, report, HTTP_STATUS.OK, rawText)
    : createGovFailure('Watch CI Gate Failed', report.message, HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
};
