import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  auditRepoHygiene,
  dispatchGovernanceCli,
  formatRepoHygieneMarkdown,
  type AuditRepoHygieneOptions,
  type TrackerFetchLike,
} from '../index.ts';

function mockRes(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async json() {
      return body;
    },
    async text() {
      return JSON.stringify(body);
    },
  };
}

describe('auditRepoHygiene (PM-004, RFC-001 §10.4)', () => {
  it('should pass when public repos have delete_branch_on_merge=true + active ruleset and private repos fall back cleanly on HTTP 403', async () => {
    const fetchImpl: TrackerFetchLike = async (url) => {
      if (url.endsWith('/repos/org/public-app')) {
        return mockRes(200, {
          private: false,
          default_branch: 'main',
          delete_branch_on_merge: true,
        });
      }
      if (url.endsWith('/repos/org/public-app/rulesets')) {
        return mockRes(200, [{
          enforcement: 'active',
          target: 'branch',
          current_user_can_bypass: 'never',
        }]);
      }
      if (url.endsWith('/repos/org/private-ctx')) {
        return mockRes(200, {
          private: true,
          default_branch: 'main',
          delete_branch_on_merge: true,
        });
      }
      return mockRes(403, { message: 'Upgrade to GitHub Pro' });
    };

    const report = await auditRepoHygiene({
      repos: ['org/public-app', 'org/private-ctx'],
      token: 'ghp_test',
      fetchImpl,
    });

    assert.equal(report.ok, true);
    assert.equal(report.reposChecked, 2);
    assert.equal(report.findingCount, 0);
    assert.equal(report.results[0]?.rulesetStatus, 'active');
    assert.equal(report.results[1]?.rulesetStatus, 'private-plan-hook-fallback');
    assert.match(formatRepoHygieneMarkdown(report), /PASS — 2 repos, 0 findings/);
  });

  it('should flag DELETE_BRANCH_ON_MERGE_DISABLED and MISSING_MAIN_RULESET on drifted repos', async () => {
    const fetchImpl: TrackerFetchLike = async (url) => {
      if (url.endsWith('/repos/org/drifted')) {
        return mockRes(200, {
          private: false,
          default_branch: 'main',
          delete_branch_on_merge: false,
        });
      }
      return mockRes(200, []);
    };

    const report = await auditRepoHygiene({ repos: ['org/drifted'], fetchImpl });

    assert.equal(report.ok, false);
    assert.equal(report.findingCount, 2);
    assert.ok(report.results[0]?.findings.some((f) => f.includes('DELETE_BRANCH_ON_MERGE_DISABLED')));
    assert.ok(report.results[0]?.findings.some((f) => f.includes('MISSING_MAIN_RULESET')));
  });

  it('should flag homepage drift/missing metadata and forbidden provider-specific description terms', async () => {
    const fetchImpl: TrackerFetchLike = async (url) => {
      if (url.endsWith('/repos/org/drifted-about')) {
        return mockRes(200, {
          private: false,
          default_branch: 'main',
          delete_branch_on_merge: true,
          homepage: 'https://org.github.io/drifted-about/',
          description: 'Build-once SPA platform with AWS CDK S3 OAC previews.',
        });
      }
      if (url.endsWith('/repos/org/clean-about')) {
        return mockRes(200, {
          private: false,
          default_branch: 'main',
          delete_branch_on_merge: true,
          homepage: 'https://clean.example.com',
          description: 'Cloud-agnostic SPA platform.',
        });
      }
      return mockRes(200, [{
        enforcement: 'active',
        target: 'branch',
        current_user_can_bypass: 'never',
      }]);
    };

    const report = await auditRepoHygiene({
      repos: ['org/drifted-about', 'org/clean-about'],
      expectedHomepages: {
        'org/drifted-about': 'https://org.example.com/',
        'org/clean-about': 'https://clean.example.com/',
      },
      forbiddenDescriptionTerms: ['AWS CDK S3 OAC'],
      fetchImpl,
    });

    assert.equal(report.ok, false);
    const drifted = report.results[0];
    assert.ok(drifted?.findings.some((finding) => finding.includes('HOMEPAGE_DRIFT')));
    assert.ok(drifted?.findings.some((finding) => finding.includes('FORBIDDEN_DESCRIPTION_TERM')));
    assert.equal(report.results[1]?.findings.length, 0);
  });

  it('should forward repoHygiene config into audit-repo-hygiene CLI options', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-hygiene-config-'));
    fs.writeFileSync(
      path.join(dir, 'build-once-spa.config.json'),
      JSON.stringify({
        repoHygiene: {
          expectedHomepage: 'https://platform.example.com/',
          expectedHomepages: { 'org/a': 'https://a.example.com/' },
          forbiddenDescriptionTerms: ['AWS CDK S3 OAC'],
        },
      }),
    );
    let captured: AuditRepoHygieneOptions | undefined;
    try {
      const res = await dispatchGovernanceCli(
        ['audit-repo-hygiene', '--repos', 'org/a', '--root', dir],
        {
          serviceOverrides: {
            auditRepoHygiene: async (options) => {
              captured = options;
              return {
                ok: true,
                reposChecked: 1,
                findingCount: 0,
                results: [{
                  repo: 'org/a',
                  isPrivate: false,
                  defaultBranch: 'main',
                  deleteBranchOnMerge: true,
                  rulesetStatus: 'active',
                  findings: [],
                }],
              };
            },
          },
        },
      );
      assert.equal(res.ok, true);
      assert.equal(captured?.expectedHomepage, 'https://platform.example.com/');
      assert.equal(captured?.expectedHomepages?.['org/a'], 'https://a.example.com/');
      assert.deepEqual(captured?.forbiddenDescriptionTerms, ['AWS CDK S3 OAC']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should dispatch audit-repo-hygiene CLI command cleanly', async () => {
    const res = await dispatchGovernanceCli([
      'audit-repo-hygiene',
      '--repos',
      'org/a',
      '--format',
      'markdown',
    ], {
      serviceOverrides: {
        auditRepoHygiene: async () => ({
          ok: true,
          reposChecked: 1,
          findingCount: 0,
          results: [{
            repo: 'org/a',
            isPrivate: false,
            defaultBranch: 'main',
            deleteBranchOnMerge: true,
            rulesetStatus: 'active',
            findings: [],
          }],
        }),
      },
    });

    assert.equal(res.ok, true);
    assert.equal(res.statusCode, 200);
    assert.match(res.rawText ?? '', /org\/a: delete_branch_on_merge=true/);
  });
});
