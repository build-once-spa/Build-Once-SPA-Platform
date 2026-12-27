import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseStackConfig } from '../parseStackConfig.ts';

describe('example-cdk-app parseStackConfig', () => {
  it('parses defaults, preview access lists, clamped canary rollout, and validates custom domains', () => {
    const def = parseStackConfig();
    assert.equal(def.appName, 'build-once-spa');
    assert.equal(def.environment, 'dev');
    assert.equal(def.previewRetentionDays, 14);

    const full = parseStackConfig({
      appName: 'portal',
      env: 'prod',
      previewToken: 't1, t2',
      allowedPreviewIps: '10.0.0.1',
      canaryReleasePath: '/releases/v2',
      canaryRolloutPct: '150',
      domainName: 'app.example.com',
      hostedZoneId: 'Z1',
      zoneName: 'example.com',
    });
    assert.deepEqual(full.previewAccessControl, { allowedTokens: ['t1', 't2'], allowedIps: ['10.0.0.1'] });
    assert.equal(full.canary?.rolloutPercentage, 100);
    assert.equal(full.domain?.domainName, 'app.example.com');

    assert.throws(() => parseStackConfig({ domainName: 'app.example.com' }), /Custom domain requires/);
  });
});
