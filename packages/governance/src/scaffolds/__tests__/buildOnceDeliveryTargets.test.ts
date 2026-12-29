import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildFirebaseDeployJobLines, buildPagesDeployJobsLines } from '../buildOnceDeliveryTargets.ts';

describe('buildOnceDeliveryTargets', () => {
  it('renders Firebase Hosting deploy job lines with optional verification inputs', () => {
    const lines = buildFirebaseDeployJobLines(
      {
        gcpProjectId: 'proj-1',
        firebaseSiteId: 'site-1',
        basePath: '/app/',
        verifyExpectSelector: '#root',
        verifySubpaths: '/,/about',
        verifyIgnoreUrlPattern: 'analytics',
      },
      'spa-dist-123',
      'dist',
    ).join('\n');

    assert.match(lines, /deploy-firebase:\n    name: Firebase/);
    assert.match(lines, /gcp-project-id: proj-1/);
    assert.match(lines, /base-path: \/app\//);
    assert.match(lines, /verify-expect-selector: '#root'/);
    assert.match(lines, /reusable-firebase-hosting-deploy\.yml@main/);
    assert.match(lines, /action == 'edited' \|\| github\.event\.action == 'labeled' \|\| github\.event\.action == 'unlabeled'/);
  });

  it('renders GitHub Pages deploy job and optional post-deploy sync job', () => {
    const lines = buildPagesDeployJobsLines(
      {
        verifyLiveUrl: 'https://example.test/',
        verifyDeepLink: '/guide/',
        postDeployCommand: 'npm run sync-domain',
        postDeployVerifyCommand: 'npm run verify-domain',
      },
      'spa-dist-123',
      'dist',
    ).join('\n');

    assert.match(lines, /deploy-pages:\n    name: GitHub Pages/);
    assert.match(lines, /post-pages-sync:\n    name: Domain Sync/);
    assert.match(lines, /run: npm run sync-domain/);
    assert.match(lines, /run: npm run verify-domain/);
  });
});
