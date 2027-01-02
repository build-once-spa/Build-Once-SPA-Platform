import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildReleaseSteps } from '../releasePlan.ts';

describe('deploy-cli deploy releasePlan', () => {
  it('generates immutable release and root promotion steps and rejects empty releaseId', () => {
    assert.throws(() => buildReleaseSteps({
      distDir: 'dist',
      bucket: 'b',
      releasePrefix: 'releases',
      releaseId: ' ',
    }), /non-empty releaseId/);
    const plan = buildReleaseSteps({
      distDir: 'dist',
      bucket: 'spa-bucket',
      releasePrefix: 'releases',
      releaseId: 'v3.0.0',
      cleanSiteUrl: 'https://spa.example.com',
    });
    assert.equal(plan.steps.length, 6);
    assert.equal(plan.targetUrl, 'https://spa.example.com/');
    assert.equal(plan.manifestUrl, 'https://spa.example.com/version.json');
  });
});
