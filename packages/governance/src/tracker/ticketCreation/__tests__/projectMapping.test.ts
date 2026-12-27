import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_REPO_PROJECT_RULES, resolveRequiredProjectMemberships } from '../projectMapping.ts';

describe('ticketCreation/projectMapping', () => {
  it('resolves bbcawodu, build-once-spa, and openwebclient required projects and appends cross-project touches', () => {
    assert.equal(DEFAULT_REPO_PROJECT_RULES.length, 3);

    const bbc = resolveRequiredProjectMemberships({
      repo: 'bbcawodu/portfolio',
      actualProjectIds: ['PVT_kwHOAPuoJM4BwLXn'],
    });
    assert.equal(bbc.ok, true);
    assert.deepEqual(bbc.requiredProjectIds, ['PVT_kwHOAPuoJM4BwLXn']);

    const bos = resolveRequiredProjectMemberships({
      repo: 'build-once-spa/Build-Once-SPA-Platform',
      touchedRepos: ['openwebclient/openwebclient'],
      actualProjectIds: ['PVT_kwHOAPuoJM4BwLXn', 'PVT_kwDOFg34Xs4BwLwu'],
    });
    assert.equal(bos.ok, false);
    assert.deepEqual(bos.requiredProjectIds, [
      'PVT_kwHOAPuoJM4BwLXn',
      'PVT_kwDOFg34Xs4BwLwu',
      'PVT_kwDOFg35Hc4BwLwt',
    ]);
    assert.deepEqual(bos.missingProjectIds, ['PVT_kwDOFg35Hc4BwLwt']);
  });

  it('fails closed on unmapped repos unless allowUnmappedRepo=true, and supports explicit subset override', () => {
    const unmapped = resolveRequiredProjectMemberships({ repo: 'external-org/some-repo' });
    assert.equal(unmapped.ok, false);
    assert.deepEqual(unmapped.unmappedRepos, ['external-org/some-repo']);

    const optedOut = resolveRequiredProjectMemberships({
      repo: 'external-org/some-repo',
      allowUnmappedRepo: true,
    });
    assert.equal(optedOut.ok, true);

    const overridden = resolveRequiredProjectMemberships({
      repo: 'build-once-spa/Build-Once-SPA-Platform',
      actualProjectIds: ['PVT_kwDOFg34Xs4BwLwu'],
      projectMembershipOverride: ['PVT_kwDOFg34Xs4BwLwu'],
    });
    assert.equal(overridden.ok, true);
    assert.equal(overridden.usedOverride, true);
    assert.deepEqual(overridden.requiredProjectIds, ['PVT_kwDOFg34Xs4BwLwu']);
  });
});
