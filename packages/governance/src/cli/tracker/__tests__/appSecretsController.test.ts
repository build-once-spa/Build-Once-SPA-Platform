import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleSetupAppSecrets } from '../appSecretsController.ts';

describe('appSecretsController', () => {
  it('validates app-id and visibility flags and delegates to setupGitHubAppSecrets', async () => {
    const missingApp = await handleSetupAppSecrets({
      command: 'setup-app-secrets',
      flags: {},
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(missingApp.statusCode, 400);

    const badVis = await handleSetupAppSecrets({
      command: 'setup-app-secrets',
      flags: { 'app-id': '123', visibility: 'bogus' },
      cwd: '.',
      services: createGovernanceServices(),
    });
    assert.equal(badVis.statusCode, 400);

    const okRes = await handleSetupAppSecrets({
      command: 'setup-app-secrets',
      flags: { 'app-id': '123', orgs: 'acme', 'dry-run': true },
      cwd: '.',
      services: createGovernanceServices({
        setupGitHubAppSecrets: () => ({
          ok: true,
          dryRun: true,
          appId: '123',
          pemPath: '/tmp/key.pem',
          pemDisposition: 'kept',
          targets: [{
            scope: 'org',
            target: 'acme',
            secretName: 'GOV_APP_ID',
            visibility: 'all',
          }],
        }),
      }),
    });
    assert.equal(okRes.ok, true);
    assert.match(okRes.body.message, /dry-run/);
  });
});
