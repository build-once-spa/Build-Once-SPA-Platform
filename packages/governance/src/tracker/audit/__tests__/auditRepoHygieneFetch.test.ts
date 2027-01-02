import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { auditSingleRepoHygiene } from '../auditRepoHygieneFetch.ts';

describe('auditSingleRepoHygiene', () => {
  it('detects homepage drift, forbidden description terms, and private-plan ruleset fallback', async () => {
    const privOk = await auditSingleRepoHygiene(
      'acme/priv',
      'https://api.example.test',
      {
        repos: ['acme/priv'],
        expectedHomepage: 'https://acme.test',
        forbiddenDescriptionTerms: ['legacy'],
      },
      async (url) => {
        if (url.endsWith('/rulesets')) return new Response('forbidden', { status: 403 });
        return new Response(JSON.stringify({
          private: true,
          default_branch: 'main',
          delete_branch_on_merge: true,
          homepage: 'https://other.test',
          description: 'A legacy client',
        }), { status: 200 });
      },
    );

    assert.equal(privOk.rulesetStatus, 'private-plan-hook-fallback');
    assert.ok(privOk.findings.some((f) => f.startsWith('HOMEPAGE_DRIFT')));
    assert.ok(privOk.findings.some((f) => f.startsWith('FORBIDDEN_DESCRIPTION_TERM')));

    const fetchErr = await auditSingleRepoHygiene('acme/err', 'https://api.example.test', { repos: [] }, async () => new Response('', { status: 404 }));
    assert.match(fetchErr.findings[0] ?? '', /REPO_FETCH_FAILED/);
  });
});
