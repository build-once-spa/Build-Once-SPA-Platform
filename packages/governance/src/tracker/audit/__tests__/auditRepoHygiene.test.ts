import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { auditRepoHygiene, formatRepoHygieneMarkdown } from '../auditRepoHygiene.ts';

describe('auditRepoHygiene', () => {
  it('audits multiple repos and formats markdown pass/fail summaries', async () => {
    const report = await auditRepoHygiene({
      repos: ['acme/clean', ' ', 'acme/dirty'],
      fetchImpl: async (url) => {
        if (url.endsWith('/repos/acme/clean')) {
          return new Response(JSON.stringify({
            private: false,
            default_branch: 'main',
            delete_branch_on_merge: true,
          }), { status: 200 });
        }
        if (url.endsWith('/repos/acme/clean/rulesets')) {
          return new Response(JSON.stringify([{
            enforcement: 'active',
            target: 'branch',
            current_user_can_bypass: 'pull_requests_only',
          }]), { status: 200 });
        }
        if (url.endsWith('/repos/acme/dirty')) {
          return new Response(JSON.stringify({
            private: false,
            default_branch: 'main',
            delete_branch_on_merge: false,
          }), { status: 200 });
        }
        return new Response('[]', { status: 200 });
      },
    });

    assert.equal(report.ok, false);
    assert.equal(report.reposChecked, 2);
    assert.equal(report.findingCount, 2);
    const md = formatRepoHygieneMarkdown(report);
    assert.match(md, /Repo Hygiene Audit \(FAIL — 2 repos, 2 findings\)/);
  });
});
