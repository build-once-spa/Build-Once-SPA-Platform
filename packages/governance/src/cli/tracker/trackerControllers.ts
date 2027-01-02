import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import {
  createGitHubAppTokenProvider,
  formatDriftAuditMarkdown,
  formatRepoHygieneMarkdown,
} from '#tracker/index.ts';
import { CLI_DEFAULTS } from '../core/cliDefaults.ts';
import { getCsvFlag, getOptionalFlag, getOptionalNumberFlag } from '../core/flagUtils.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';
import { buildTrackerAdapter } from './prCheckController.ts';

/** Handles `build-once-gov audit-ticket-drift` across target repositories. */
export const handleAuditTicketDrift = async (
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const repos = getCsvFlag(event.flags, 'repos') ?? [];
  if (repos.length === 0) {
    return createGovFailure('Missing Required Flag', 'audit-ticket-drift requires --repos <owner/repo,...>.', HTTP_STATUS.BAD_REQUEST);
  }

  const loaded = await event.services.loadGovernanceConfig(
    rootDir,
    getOptionalFlag(event.flags, 'config'),
  );
  const lookbackDays =
    getOptionalNumberFlag(event.flags, 'lookback-days') ??
    loaded.config.ticketSync.driftAudit.lookbackDays;

  const adapter = buildTrackerAdapter(event, loaded.config.ticketSync);
  const report = await event.services.auditTicketDrift(
    adapter,
    repos,
    loaded.config.prPolicy.ticketPolicy,
    { ...loaded.config.ticketSync.driftAudit, lookbackDays },
  );

  const format = getOptionalFlag(event.flags, 'format') ?? CLI_DEFAULTS.format;
  const rawText = format === 'markdown' ? formatDriftAuditMarkdown(report) : undefined;

  if (!report.ok) {
    return createGovFailure(
      'Ticket Drift Detected',
      `Detected ${report.anomalies.length} ticket drift anomaly(ies).`,
      HTTP_STATUS.UNPROCESSABLE_ENTITY,
      report,
      rawText,
    );
  }

  return createGovSuccess('Zero ticket drift anomalies detected', report, HTTP_STATUS.OK, rawText);
};

/** Audits repositories for uniform `delete_branch_on_merge=true` and `Protect main` ruleset hygiene (`PM-004`). */
export const handleAuditRepoHygiene = async (
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> => {
  const rootDir = getOptionalFlag(event.flags, 'root') ?? event.cwd;
  const repos = getCsvFlag(event.flags, 'repos') ?? [];
  if (repos.length === 0) {
    return createGovFailure('Missing Required Flag', 'audit-repo-hygiene requires --repos <owner/repo,...>.', HTTP_STATUS.BAD_REQUEST);
  }

  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, 'config'));
  const apiBaseUrl = getOptionalFlag(event.flags, 'api-base-url') ?? loaded.config.ticketSync.apiBaseUrl;
  const appId = getOptionalFlag(event.flags, 'app-id') ?? event.services.resolveEnv('GOV_APP_ID');
  const appPrivateKey = event.services.resolveEnv('GOV_APP_PRIVATE_KEY');
  const explicitToken = getOptionalFlag(event.flags, 'token');

  const getToken =
    !explicitToken && appId && appPrivateKey
      ? createGitHubAppTokenProvider({
        appId,
        privateKeyPem: appPrivateKey,
        apiBaseUrl,
        timeoutMs: loaded.config.ticketSync.timeoutMs,
      })
      : undefined;

  const token =
    explicitToken ??
    event.services.resolveEnv('GH_TOKEN') ??
    event.services.resolveEnv('SYNC_TOKEN') ??
    event.services.resolveEnv('GITHUB_TOKEN');

  const report = await event.services.auditRepoHygiene({
    repos,
    apiBaseUrl,
    ...(token === undefined ? {} : { token }),
    ...(getToken === undefined ? {} : { getToken }),
    ...(loaded.config.repoHygiene.expectedHomepage === undefined
      ? {}
      : { expectedHomepage: loaded.config.repoHygiene.expectedHomepage }),
    expectedHomepages: loaded.config.repoHygiene.expectedHomepages,
    forbiddenDescriptionTerms: loaded.config.repoHygiene.forbiddenDescriptionTerms,
  });
  const format = getOptionalFlag(event.flags, 'format') ?? CLI_DEFAULTS.format;
  const rawText = format === 'markdown' ? formatRepoHygieneMarkdown(report) : undefined;

  if (!report.ok) {
    return createGovFailure('Repo Hygiene Drift', `Detected ${report.findingCount} repo hygiene finding(s).`, HTTP_STATUS.UNPROCESSABLE_ENTITY, report, rawText);
  }

  return createGovSuccess(`Repo hygiene verified across ${report.reposChecked} repo(s)`, report, HTTP_STATUS.OK, rawText);
};
