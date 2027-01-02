import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { getCsvFlag, getOptionalFlag } from '../core/flagUtils.ts';
import { GOV_CLI_FLAG } from '../core/govCliFlagEnums.ts';
import { checkGovernanceKillSwitch } from '../core/killSwitch.ts';
import { CLI_ERROR_TYPE, createGovFailure, createGovSuccess } from '../core/responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from '../core/types.ts';

/** CLI controller provisioning validated GitHub App secrets across orgs and repos. */
export const handleSetupAppSecrets = async (
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> => {
  const blocked = checkGovernanceKillSwitch(event, 'setup-app-secrets');
  if (blocked) return blocked;

  const appId = getOptionalFlag(event.flags, GOV_CLI_FLAG.APP_ID);
  if (!appId) {
    return createGovFailure(
      CLI_ERROR_TYPE.MISSING_REQUIRED_FLAG,
      'setup-app-secrets requires --app-id <id> and at least one --orgs or --repos target.',
      HTTP_STATUS.BAD_REQUEST,
    );
  }

  const orgs = getCsvFlag(event.flags, 'orgs') ?? [];
  const repos = getCsvFlag(event.flags, 'repos') ?? [];
  const rawVis = getOptionalFlag(event.flags, 'visibility') ?? 'all';
  if (rawVis !== 'all' && rawVis !== 'private' && rawVis !== 'selected') {
    return createGovFailure('Invalid Flag', '--visibility must be all, private, or selected.', HTTP_STATUS.BAD_REQUEST);
  }

  const pemPath = getOptionalFlag(event.flags, 'pem');
  const vaultDir = getOptionalFlag(event.flags, 'vault-dir');
  const appIdSecretName = getOptionalFlag(event.flags, 'app-id-secret');
  const privateKeySecretName = getOptionalFlag(event.flags, 'key-secret');

  try {
    const result = event.services.setupGitHubAppSecrets({
      appId,
      ...(pemPath === undefined ? {} : { pemPath }),
      ...(vaultDir === undefined ? {} : { vaultDir }),
      orgs,
      repos,
      visibility: rawVis,
      ...(appIdSecretName === undefined ? {} : { appIdSecretName }),
      ...(privateKeySecretName === undefined ? {} : { privateKeySecretName }),
      moveToVault: Boolean(event.flags['vault']),
      cleanupPem: Boolean(event.flags['cleanup-pem']),
      dryRun: Boolean(event.flags['dry-run']),
    });

    const summary = result.dryRun
      ? `Validated PEM and planned ${result.targets.length} secret upload(s) (dry-run).`
      : `Uploaded ${result.targets.length} GitHub App secret(s) (PEM ${result.pemDisposition}: ${result.pemPath}).`;
    return createGovSuccess(summary, result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return createGovFailure('Setup Failed', msg, HTTP_STATUS.BAD_REQUEST);
  }
};
