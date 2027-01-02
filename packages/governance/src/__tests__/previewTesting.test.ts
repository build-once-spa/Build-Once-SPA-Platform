import assert from 'node:assert/strict';
import os from 'node:os';
import { describe, it } from 'node:test';

import {
  DEFAULT_GOVERNANCE_CONFIG,
  GOVERNANCE_PRESETS,
  dispatchGovernanceCli,
  evaluateChangeset,
  injectPreviewUrlIntoBody,
  mergeGovernanceConfig,
  renderChangesetPreviewComment,
  syncChangesetPreview,
} from '../index.ts';

const SPA_POLICY = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
  ...GOVERNANCE_PRESETS['spa-app'],
  prPolicy: {
    ...GOVERNANCE_PRESETS['spa-app'].prPolicy,
    previewTesting: { enabled: true, mode: 'error' },
  },
}).changesetPolicy;
const BACKEND_POLICY = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, GOVERNANCE_PRESETS['backend-service']).changesetPolicy;

const BASE_CLIENT_BODY = `## Overview
Updates client navigation.

Closes #42

## Description
Improves header behavior.

## Before & After Visual Evidence
![Before](https://example.com/before.png)
![After](https://example.com/after.png)

## Operational Readiness Checklist
- [x] Rollback: revert PR cleanly
- [x] Backward compatibility: additive evolution verified
- [x] Monitoring: post-merge live verification green
- [x] Safety: deterministic gates and publish safety verified
- [x] UI Surface: zero console errors, responsive 0px overflow, and visual evidence verified
`;

describe('diff-scoped RFC-001 §10.4 previewTesting gate', () => {
  it('should fail in spa-app preset when client files change without live preview URL, Happy Paths, or Sad Paths', () => {
    const localOnlyBody = `${BASE_CLIENT_BODY}
## Testing Instructions
- Verified \`npm run typecheck\` and \`npm test\` on http://localhost:4173/.
`;
    const report = evaluateChangeset(
      {
        title: 'feat(ui): update header navigation',
        body: localOnlyBody,
        changedFiles: [{ path: 'src/views/header.ts', additions: 15, deletions: 4 }],
      },
      SPA_POLICY,
    );

    assert.equal(report.ok, false);
    const finding = report.findings.find((f) => f.code === 'PREVIEW_TESTING_ERROR');
    assert.ok(finding);
    assert.match(finding.message, /live deployed sandbox\/ephemeral preview https:\/\/ URL/);
    assert.match(finding.message, /Happy Path/);
    assert.match(finding.message, /Sad Path/);
  });

  it('should reject unreplaced template placeholders and github.com/gist URLs as preview URLs', () => {
    const placeholderBody = `${BASE_CLIENT_BODY}
## Testing Instructions
**Deployed Ephemeral Preview URL:** https://<preview-domain>/previews/pr-<number>/

### Happy Paths
1. Open the preview URL and verify navigation.

### Sad Paths / Edge Cases
1. Hard-refresh an unknown route and verify fallback.
`;
    const placeholderReport = evaluateChangeset(
      {
        title: 'feat(ui): add filter bar',
        body: placeholderBody,
        changedFiles: [{ path: 'src/views/filter.ts', additions: 10, deletions: 2 }],
      },
      SPA_POLICY,
    );
    assert.equal(placeholderReport.ok, false);
    assert.match(
      placeholderReport.findings.find((f) => f.code === 'PREVIEW_TESTING_ERROR')?.message ?? '',
      /unreplaced preview URL placeholder/,
    );

    const githubLinkBody = `${BASE_CLIENT_BODY}
## Testing Instructions
See https://github.com/org/repo/pull/57 and https://gist.githubusercontent.com/org/abc/raw/shot.png.

### Happy Paths
1. Verify home page renders.

### Sad Paths / Edge Cases
1. Verify 404 fallback.
`;
    const githubReport = evaluateChangeset(
      {
        title: 'feat(ui): add filter bar',
        body: githubLinkBody,
        changedFiles: [{ path: 'src/views/filter.ts', additions: 10, deletions: 2 }],
      },
      SPA_POLICY,
    );
    assert.equal(githubReport.ok, false);
    assert.ok(githubReport.findings.some((f) => f.code === 'PREVIEW_TESTING_ERROR'));
  });

  it('should pass when Testing Instructions includes a live deployed preview URL plus Happy and Sad Paths', () => {
    const validBody = `${BASE_CLIENT_BODY}
## Testing Instructions
**Deployed Ephemeral Preview URL:** https://bbcawodu-portfolio--pr-57-sktz31x4.web.app/

### Happy Paths
1. Open https://bbcawodu-portfolio--pr-57-sktz31x4.web.app/systems and verify cloud-agnostic cards render.

### Sad Paths / Edge Cases
1. Open https://bbcawodu-portfolio--pr-57-sktz31x4.web.app/systems?lens=unknown and confirm fallback to Default.
`;
    const report = evaluateChangeset(
      {
        title: 'feat(ui): update systems view',
        body: validBody,
        changedFiles: [{ path: 'src/views/systems.ts', additions: 12, deletions: 6 }],
      },
      SPA_POLICY,
    );

    assert.equal(report.ok, true);
    assert.equal(report.findings.length, 0);
  });

  it('should skip non-client files, backend-service preset, and explicit preview exemptions', () => {
    const minimalBody = `${BASE_CLIENT_BODY}
## Testing Instructions
1. Run npm test.
`;
    const nonClientReport = evaluateChangeset(
      {
        rootDir: os.tmpdir(),
        title: 'feat(governance): add rule',
        body: minimalBody,
        changedFiles: [
          { path: 'packages/governance/src/pr/prGate.ts', additions: 5, deletions: 1 },
          { path: 'docs/guide.md', additions: 10, deletions: 0 },
          { path: 'packages/governance/package.json', additions: 1, deletions: 1 },
        ],
      },
      SPA_POLICY,
    );
    assert.equal(nonClientReport.ok, true);

    const backendReport = evaluateChangeset(
      {
        title: 'fix(api): tighten token check',
        body: minimalBody,
        changedFiles: [{ path: 'src/handlers/auth.ts', additions: 8, deletions: 2 }],
      },
      BACKEND_POLICY,
    );
    assert.equal(backendReport.ok, true);

    const exemptLineReport = evaluateChangeset(
      {
        title: 'refactor(ui): target manifest comment',
        body: `${minimalBody}\nNo deployed preview: offline Smart TV packaging script only.\n`,
        changedFiles: [{ path: 'src/views/boot.ts', additions: 4, deletions: 2 }],
      },
      SPA_POLICY,
    );
    assert.equal(exemptLineReport.ok, true);

    const exemptLabelReport = evaluateChangeset(
      {
        title: 'chore(ui): internal helper tweak',
        body: minimalBody,
        labels: ['chore:no-preview-required'],
        changedFiles: [{ path: 'src/views/boot.ts', additions: 4, deletions: 2 }],
      },
      SPA_POLICY,
    );
    assert.equal(exemptLabelReport.ok, true);
  });
});

describe('injectPreviewUrlIntoBody and syncChangesetPreview', () => {
  it('should replace placeholders and stay strictly idempotent on repeated calls', () => {
    const initial = `## Overview
Test

## Testing Instructions

**Deployed Ephemeral Preview URL:** \`https://<preview-domain>/previews/pr-<number>/\`
**Build Provenance Manifest:** \`https://<preview-domain>/previews/pr-<number>/version.json\`

### Happy Paths
1. Verify home page.
`;
    const first = injectPreviewUrlIntoBody(
      initial,
      'https://bbcawodu-portfolio--pr-57-sktz31x4.web.app/',
      'https://bbcawodu-portfolio--pr-57-sktz31x4.web.app/version.json',
    );
    assert.equal(first.updated, true);
    assert.match(first.body, /\*\*Deployed Ephemeral Preview URL:\*\* https:\/\/bbcawodu-portfolio--pr-57-sktz31x4\.web\.app\//);
    assert.match(first.body, /\*\*Build Provenance Manifest:\*\* https:\/\/bbcawodu-portfolio--pr-57-sktz31x4\.web\.app\/version\.json/);

    const second = injectPreviewUrlIntoBody(
      first.body,
      'https://bbcawodu-portfolio--pr-57-sktz31x4.web.app/',
      'https://bbcawodu-portfolio--pr-57-sktz31x4.web.app/version.json',
    );
    assert.equal(second.updated, false);
    assert.equal(second.body, first.body);
  });

  it('should upsert GitHub sticky preview comment, retry body PATCH with fallbackToken on 403, and support subpaths', async () => {
    const calls: { url: string; method: string; auth?: string }[] = [];
    const fetchImpl = async (
      url: string,
      init?: { readonly method?: string; readonly headers?: Record<string, string>; readonly body?: string },
    ): Promise<Response> => {
      const headers = init?.headers ?? {};
      const auth = headers['Authorization'];
      calls.push({ url, method: init?.method ?? 'GET', ...(auth === undefined ? {} : { auth }) });

      if (url.includes('/issues/57/comments') && (init?.method ?? 'GET') === 'GET') {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (url.includes('/issues/57/comments') && init?.method === 'POST') {
        return new Response(JSON.stringify({ id: 900 }), { status: 201 });
      }
      if (url.endsWith('/pulls/57') && (init?.method ?? 'GET') === 'GET') {
        return new Response(
          JSON.stringify({ body: '## Testing Instructions\n### Happy Paths\n1. Check app.\n' }),
          { status: 200 },
        );
      }
      if (url.endsWith('/pulls/57') && init?.method === 'PATCH') {
        if (headers['Authorization'] === 'Bearer app-tok') {
          return new Response('Resource not accessible by integration', { status: 403 });
        }
        return new Response(JSON.stringify({ number: 57 }), { status: 200 });
      }

      return new Response('not found', { status: 404 });
    };

    const result = await syncChangesetPreview({
      target: {
        provider: 'github-pr',
        owner: 'bbcawodu',
        repo: 'portfolio',
        number: 57,
      },
      previewUrl: 'https://bbcawodu-portfolio--pr-57-sktz31x4.web.app/',
      manifestUrl: 'https://bbcawodu-portfolio--pr-57-sktz31x4.web.app/version.json',
      commitSha: 'da75124000000000',
      subpaths: ['defense', 'finance'],
      verified: true,
      token: 'app-tok',
      fallbackToken: 'gh-tok',
      fetchImpl,
    });

    assert.equal(result.commentAction, 'created');
    assert.equal(result.bodyUpdated, true);
    assert.match(result.commentBody, /`\/defense\/`: https:\/\/bbcawodu-portfolio--pr-57-sktz31x4\.web\.app\/defense\//);
    assert.equal(calls.filter((c) => c.method === 'PATCH').length, 2);
  });

  it('should render subpaths in renderChangesetPreviewComment and support sync-preview --dry-run CLI', async () => {
    const md = renderChangesetPreviewComment({
      previewUrl: 'https://build-once-spa-platform--pr-114-ngix6k5f.web.app/',
      manifestUrl: 'https://build-once-spa-platform--pr-114-ngix6k5f.web.app/version.json',
      commitSha: '6e2e724000',
      subpaths: ['defense', 'finance', 'bio'],
      verified: true,
    });
    assert.match(md, /\/bio\//);

    const cliRes = await dispatchGovernanceCli([
      'sync-preview',
      '--repo', 'bbcawodu/portfolio',
      '--pr', '57',
      '--preview-url', 'https://bbcawodu-portfolio--pr-57-sktz31x4.web.app/',
      '--sha', 'da751240',
      '--verified',
      '--dry-run',
    ]);
    assert.equal(cliRes.ok, true);
    const data = cliRes.body.data as { commentAction: string; commentBody: string };
    assert.equal(data.commentAction, 'dry-run');
    assert.match(data.commentBody, /bbcawodu-portfolio--pr-57-sktz31x4\.web\.app/);
  });
});
