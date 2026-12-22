import { getCsvFlag, getOptionalFlag } from './flagUtils.ts';
import { checkGovernanceKillSwitch } from './killSwitch.ts';
import { createGovFailure, createGovSuccess } from './responses.ts';
import type { GovernanceCliEvent, GovernanceCliResponse } from './types.ts';

/** CLI controller provisioning validated GitHub App secrets across orgs and repos. */
export async function handleSetupAppSecrets(
  event: GovernanceCliEvent,
): Promise<GovernanceCliResponse> {
  const blocked = checkGovernanceKillSwitch(event, 'setup-app-secrets');
  if (blocked) return blocked;

  const appId = getOptionalFlag(event.flags, 'app-id');
  if (!appId) {
    return createGovFailure(
      'Missing Required Flag',
      'setup-app-secrets requires --app-id <id> and at least one --orgs or --repos target.',
      400,
    );
  }

  const orgs = getCsvFlag(event.flags, 'orgs') ?? [];
  const repos = getCsvFlag(event.flags, 'repos') ?? [];
  const rawVis = getOptionalFlag(event.flags, 'visibility') ?? 'all';
  if (rawVis !== 'all' && rawVis !== 'private' && rawVis !== 'selected') {
    return createGovFailure('Invalid Flag', '--visibility must be all, private, or selected.', 400);
  }

  try {
    const result = event.services.setupGitHubAppSecrets({
      appId,
      pemPath: getOptionalFlag(event.flags, 'pem'),
      vaultDir: getOptionalFlag(event.flags, 'vault-dir'),
      orgs,
      repos,
      visibility: rawVis,
      appIdSecretName: getOptionalFlag(event.flags, 'app-id-secret'),
      privateKeySecretName: getOptionalFlag(event.flags, 'key-secret'),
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
    return createGovFailure('Setup Failed', msg, 400);
  }
}
