import { CONTENT_TYPE, HTTP_METHOD, HTTP_STATUS } from '@build-once-spa/contracts/http';
import { DEFAULT_TIMEOUT_SECONDS } from '@build-once-spa/contracts/governance';
import {
  getCsvFlag,
  getOptionalFlag,
  getOptionalNumberFlag,
  parseRepoSlug,
} from '#cli/core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '#cli/core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '#cli/core/types.ts';
import { CI_COMPLETENESS_CLI_FLAG } from '#config/defaults/ciCompletenessCliDefaults.ts';
import { USER_AGENT } from '#tracker/httpDefaults.ts';
import { CHECK_RUN_STATUS, isCheckRunConclusion, isCheckRunStatus } from '#pr/ciCompleteness/checkRunEnums.ts';
import { CI_COMPLETENESS_STATE } from '#pr/ciCompleteness/enums.ts';
import { evaluateCiCompleteness } from '#pr/ciCompleteness/evaluateCiCompleteness.ts';
import { PROVIDER_DEFAULTS } from '#tracker/providerDefaults.ts';
import type {
  CheckRunConclusion,
  CheckRunStatus,
  CiCompletenessReport,
  ObservedCheckRun,
} from '#pr/ciCompleteness/types.ts';

const DEFAULT_API_BASE = PROVIDER_DEFAULTS.githubApiBaseUrl;
const DEFAULT_TIMEOUT_SEC = DEFAULT_TIMEOUT_SECONDS;
const POLL_INTERVAL_MS = 5000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toCheckRunStatus = (raw: unknown): CheckRunStatus => {
  const upper = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return isCheckRunStatus(upper) ? upper : CHECK_RUN_STATUS.QUEUED;
};

const toCheckRunConclusion = (raw: unknown): CheckRunConclusion | null => {
  const upper = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  return isCheckRunConclusion(upper) ? upper : null;
};

const parseObservedCheckRuns = (payload: unknown, fallbackSha: string): ObservedCheckRun[] => {
  if (!isRecord(payload) || !Array.isArray(payload['check_runs'])) return [];

  const runs: ObservedCheckRun[] = [];
  for (const item of payload['check_runs']) {
    if (!isRecord(item) || typeof item['name'] !== 'string') continue;

    const headSha = typeof item['head_sha'] === 'string' ? item['head_sha'] : fallbackSha;
    const detailsUrl = typeof item['details_url'] === 'string' ? item['details_url'] : undefined;
    runs.push({
      name: item['name'],
      headSha,
      status: toCheckRunStatus(item['status']),
      conclusion: toCheckRunConclusion(item['conclusion']),
      ...(detailsUrl === undefined ? {} : { detailsUrl }),
    });
  }
  return runs;
};

const fetchGithubJson = async (
  fetchImpl: typeof fetch,
  url: string,
  token: string | undefined,
): Promise<{ readonly status: number; readonly json: unknown }> => {
  const headers: Record<string, string> = { Accept: CONTENT_TYPE.GITHUB_JSON, 'User-Agent': USER_AGENT };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetchImpl(url, {
    method: HTTP_METHOD.GET,
    headers,
    signal: AbortSignal.timeout(15_000),
  });
  const text = await res.text();
  return { status: res.status, json: text ? JSON.parse(text) : {} };
};

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const pollCheckRuns = async (
  fetchImpl: typeof fetch,
  runsUrl: string,
  token: string | undefined,
  expectedHeadSha: string,
  expectedChecks: readonly string[],
  wait: boolean,
  timeoutSec: number,
): Promise<{ readonly report?: CiCompletenessReport; readonly error?: GovernanceCliResponse }> => {
  const deadlineMs = Date.now() + Math.max(0, timeoutSec) * 1000;

  while (true) {
    const runsRes = await fetchGithubJson(fetchImpl, runsUrl, token);
    if (runsRes.status >= HTTP_STATUS.BAD_REQUEST) {
      return { error: createGovFailure('GitHub Check-Runs Lookup Failed', `Unable to fetch check-runs for ${expectedHeadSha.slice(0, 7)} (HTTP ${runsRes.status}).`, HTTP_STATUS.BAD_GATEWAY) };
    }

    const report = evaluateCiCompleteness({
      expectedHeadSha,
      expectedChecks,
      observedChecks: parseObservedCheckRuns(runsRes.json, expectedHeadSha),
    });

    const retryable = report.state === CI_COMPLETENESS_STATE.PENDING || report.state === CI_COMPLETENESS_STATE.MISSING_EXPECTED;
    const remainingMs = deadlineMs - Date.now();
    if (report.ok || !wait || !retryable || remainingMs <= 0) return { report };

    await sleep(Math.min(POLL_INTERVAL_MS, remainingMs));
  }
};

/** Handles `build-once-gov check-ci-completeness` to verify SHA-bound remote CI check-run completeness. */
export const handleCheckCiCompleteness = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const repoSlug = getOptionalFlag(event.flags, CI_COMPLETENESS_CLI_FLAG.REPO);
  const prNum = getOptionalNumberFlag(event.flags, CI_COMPLETENESS_CLI_FLAG.PR);
  const parsed = repoSlug ? parseRepoSlug(repoSlug) : null;

  if (!parsed || prNum === undefined || !Number.isSafeInteger(prNum) || prNum <= 0) {
    return createGovFailure('Missing CI Completeness Flags', 'check-ci-completeness requires --repo <owner/repo> and --pr <num>.', HTTP_STATUS.BAD_REQUEST);
  }

  const fetchImpl = event.services.fetchImpl ?? fetch;
  const apiBase = (getOptionalFlag(event.flags, CI_COMPLETENESS_CLI_FLAG.API_BASE_URL) ?? DEFAULT_API_BASE).replace(/\/+$/, '');
  const token = getOptionalFlag(event.flags, CI_COMPLETENESS_CLI_FLAG.TOKEN) ?? event.services.resolveEnv('SYNC_TOKEN') ?? event.services.resolveEnv('GITHUB_TOKEN');

  const prRes = await fetchGithubJson(fetchImpl, `${apiBase}/repos/${parsed.owner}/${parsed.repo}/pulls/${prNum}`, token);
  const prHeadSha = isRecord(prRes.json) && isRecord(prRes.json['head']) && typeof prRes.json['head']['sha'] === 'string' ? prRes.json['head']['sha'] : '';
  if (prRes.status >= HTTP_STATUS.BAD_REQUEST || !prHeadSha) {
    return createGovFailure('GitHub PR Lookup Failed', `Unable to resolve head SHA for ${repoSlug}#${prNum} (HTTP ${prRes.status}).`, HTTP_STATUS.BAD_GATEWAY);
  }

  const explicitSha = getOptionalFlag(event.flags, CI_COMPLETENESS_CLI_FLAG.SHA);
  const expectedChecks = getCsvFlag(event.flags, CI_COMPLETENESS_CLI_FLAG.EXPECTED) ?? [];

  if (explicitSha && prHeadSha !== explicitSha) {
    const mismatch = evaluateCiCompleteness({
      expectedHeadSha: explicitSha,
      expectedChecks,
      observedChecks: [{
        name: 'pr-head',
        headSha: prHeadSha,
        status: CHECK_RUN_STATUS.COMPLETED,
        conclusion: null,
      }],
    });
    return createGovFailure('CI Completeness Gate Failed', mismatch.message, HTTP_STATUS.UNPROCESSABLE_ENTITY, mismatch);
  }

  const expectedHeadSha = explicitSha ?? prHeadSha;
  const runsUrl = `${apiBase}/repos/${parsed.owner}/${parsed.repo}/commits/${encodeURIComponent(expectedHeadSha)}/check-runs?per_page=100`;
  const wait = event.flags[CI_COMPLETENESS_CLI_FLAG.WAIT] === true;
  const timeoutSec = getOptionalNumberFlag(event.flags, CI_COMPLETENESS_CLI_FLAG.TIMEOUT_SEC) ?? DEFAULT_TIMEOUT_SEC;

  const outcome = await pollCheckRuns(fetchImpl, runsUrl, token, expectedHeadSha, expectedChecks, wait, timeoutSec);
  if (outcome.error || !outcome.report) return outcome.error ?? createGovFailure('CI Completeness Error', 'No report.', HTTP_STATUS.INTERNAL_SERVER_ERROR);

  return outcome.report.ok
    ? createGovSuccess(outcome.report.message, outcome.report, HTTP_STATUS.OK)
    : createGovFailure('CI Completeness Gate Failed', outcome.report.message, HTTP_STATUS.UNPROCESSABLE_ENTITY, outcome.report);
};
