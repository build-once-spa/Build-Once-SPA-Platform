import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { GOV_ENV_VAR } from '#config/defaults/envDefaults.ts';
import { syncChangesetPreview, type SyncPreviewTarget } from '#pr/previewSync.ts';
import { createGitHubAppTokenProvider } from '#tracker/index.ts';
import { PROVIDER_DEFAULTS } from '#tracker/providerDefaults.ts';
import {
  getCsvFlag,
  getOptionalFlag,
  getOptionalNumberFlag,
  parseRepoSlug,
} from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { checkGovernanceKillSwitch } from '../core/killSwitch.ts';
import { createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

/** Handles `build-once-gov sync-preview` to post sticky preview comments and backfill `## Testing Instructions`. */
export const handleSyncPreview = async (event: GovernanceCliEvent): Promise<GovernanceCliResponse> => {
  const blocked = checkGovernanceKillSwitch(event, 'sync-preview');
  if (blocked) return blocked;

  const rootDir = getOptionalFlag(event.flags, GOV_CLI_FLAG.ROOT) ?? event.cwd;
  const loaded = await event.services.loadGovernanceConfig(rootDir, getOptionalFlag(event.flags, GOV_CLI_FLAG.CONFIG));
  const previewUrl = getOptionalFlag(event.flags, 'preview-url')?.trim();
  const commitSha = getOptionalFlag(event.flags, 'sha')?.trim();

  if (!previewUrl || !commitSha) {
    return createGovFailure('Missing Preview Flags', 'sync-preview requires --preview-url <url> and --sha <commitSha>.', HTTP_STATUS.BAD_REQUEST);
  }

  const normalizedPreview = previewUrl.endsWith('/') ? previewUrl : `${previewUrl}/`;
  const manifestUrl = getOptionalFlag(event.flags, 'manifest-url')?.trim() || `${normalizedPreview}version.json`;
  const subpaths = getCsvFlag(event.flags, 'subpaths');
  const retentionDays = getOptionalNumberFlag(event.flags, 'retention-days') ?? loaded.config.changesetPolicy.previewRetentionDays;

  const retentionMechanism = getOptionalFlag(event.flags, 'retention-mechanism');
  const verified = event.flags['verified'] === true ? true : event.flags['failed'] === true ? false : undefined;
  const updateBody = event.flags['no-update-body'] !== true;
  const dryRun = event.flags['dry-run'] === true;

  const projectFlag = getOptionalFlag(event.flags, 'project') ?? event.services.resolveEnv('CI_PROJECT_PATH');
  const mrFlag = getOptionalNumberFlag(event.flags, 'mr') ?? (event.services.resolveEnv('CI_MERGE_REQUEST_IID') ? Number(event.services.resolveEnv('CI_MERGE_REQUEST_IID')) : undefined);
  const repoFlag = getOptionalFlag(event.flags, 'repo');
  const prNum = getOptionalNumberFlag(event.flags, 'pr');
  const provider = getOptionalFlag(event.flags, 'provider') ?? (projectFlag && mrFlag !== undefined ? 'gitlab-mr' : 'github-pr');

  let target: SyncPreviewTarget;
  let apiBaseUrl: string;
  let token: string | undefined;
  let fallbackToken: string | undefined;
  let getToken: ((owner: string) => Promise<string>) | undefined;

  if (provider === 'gitlab-mr') {
    if (!projectFlag || mrFlag === undefined || !Number.isFinite(mrFlag)) {
      return createGovFailure('Missing GitLab Flags', 'sync-preview with gitlab-mr requires --project <group/repo> and --mr <iid>.', HTTP_STATUS.BAD_REQUEST);
    }

    target = { provider: 'gitlab-mr', projectPath: projectFlag, iid: mrFlag };
    apiBaseUrl = getOptionalFlag(event.flags, 'gitlab-url') ?? event.services.resolveEnv('CI_API_V4_URL') ?? PROVIDER_DEFAULTS.gitlabApiBaseUrl;
    token = getOptionalFlag(event.flags, GOV_CLI_FLAG.TOKEN) ?? event.services.resolveEnv('GITLAB_TOKEN') ?? event.services.resolveEnv('CI_JOB_TOKEN');
  } else {
    if (!repoFlag || prNum === undefined) {
      return createGovFailure('Missing GitHub Flags', 'sync-preview with github-pr requires --repo <owner/repo> and --pr <num>.', HTTP_STATUS.BAD_REQUEST);
    }

    const parsed = parseRepoSlug(repoFlag);
    if (!parsed) return createGovFailure('Invalid Repo', `Expected owner/repo, received "${repoFlag}".`, HTTP_STATUS.BAD_REQUEST);

    target = {
      provider: 'github-pr',
      owner: parsed.owner,
      repo: parsed.repo,
      number: prNum,
    };
    apiBaseUrl = getOptionalFlag(event.flags, GOV_CLI_FLAG.API_BASE_URL) ?? loaded.config.ticketSync.apiBaseUrl;
    const explicitToken = getOptionalFlag(event.flags, GOV_CLI_FLAG.TOKEN);
    const appId = getOptionalFlag(event.flags, GOV_CLI_FLAG.APP_ID) ?? event.services.resolveEnv(GOV_ENV_VAR.APP_ID);
    const appKey = event.services.resolveEnv(GOV_ENV_VAR.APP_PRIVATE_KEY);

    getToken = !explicitToken && appId && appKey ? createGitHubAppTokenProvider({
      appId,
      privateKeyPem: appKey,
      apiBaseUrl,
    }) : undefined;
    fallbackToken = event.services.resolveEnv('SYNC_TOKEN') ?? event.services.resolveEnv('GITHUB_TOKEN');
    token = explicitToken ?? fallbackToken;
  }

  const result = await syncChangesetPreview({
    target,
    previewUrl,
    manifestUrl,
    commitSha,
    ...(subpaths === undefined ? {} : { subpaths }),
    retentionDays,
    ...(retentionMechanism === undefined ? {} : { retentionMechanism }),
    ...(verified === undefined ? {} : { verified }),
    commentMarker: loaded.config.changesetPolicy.previewCommentMarker,
    updateBody,
    dryRun,
    ...(token === undefined ? {} : { token }),
    ...(fallbackToken === undefined ? {} : { fallbackToken }),
    ...(getToken === undefined ? {} : { getToken }),
    apiBaseUrl,
  });

  if (result.warning) event.services.warn?.(result.warning);

  return createGovSuccess('Changeset preview synced', result);
};
