import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  DEFAULT_GOVERNANCE_CONFIG,
  DEFAULT_PR_POLICY,
  GOVERNANCE_PRESETS,
  dispatchGovernanceCli,
  evaluateNonAstRuleOnFile,
  evaluatePullRequest,
  mergeGovernanceConfig,
  renderOperationalChecklistMarkdown,
  resolveOperationalChecklist,
  validateOperationalChecklist,
  type RfcRuleSpec,
} from '../index.ts';

const FLOOR_BODY = `## Overview
Implements Wave 2 governance checks.

Closes #69

## Description
- Adds diff-scoped checks.

## Testing Instructions
1. Run npm test.

## Operational Readiness Checklist
- [x] Rollback: revert PR cleanly
- [x] Backward compatibility: additive SemVer patch
- [x] Monitoring: post-merge smoke verification green
- [x] Safety: deterministic gates and publish safety verified
`;

const MAX_WORDS_RULE: RfcRuleSpec = {
  id: 'RFC-DOC-MAX-WORDS',
  rfc: 'RFC-002',
  section: '§3.1',
  title: 'Keep Markdown docs concise',
  docUrl: 'https://example.com/rfc-002',
  tier: 'MUST',
  weight: 10,
  appliesTo: ['**/*.md'],
  exclude: ['CHANGELOG.md'],
  engine: 'file-metric',
  metric: 'max-words',
  threshold: 5,
  why: 'Long docs slow down onboarding.',
  fixSuggestion: 'Split into focused sibling docs.',
};

describe('max-words file-metric engine', () => {
  it('should pass when file is empty, within word threshold, or excluded by glob', () => {
    assert.deepEqual(evaluateNonAstRuleOnFile(MAX_WORDS_RULE, 'docs/guide.md', '   \n\t ', false), []);
    assert.deepEqual(evaluateNonAstRuleOnFile(MAX_WORDS_RULE, 'docs/guide.md', 'one two three four five', false), []);
    assert.deepEqual(evaluateNonAstRuleOnFile(MAX_WORDS_RULE, 'CHANGELOG.md', 'a b c d e f g h', false), []);
    assert.deepEqual(evaluateNonAstRuleOnFile(MAX_WORDS_RULE, 'src/index.ts', 'a b c d e f g h', false), []);
  });

  it('should emit a blocking finding when word count exceeds threshold', () => {
    const findings = evaluateNonAstRuleOnFile(MAX_WORDS_RULE, 'docs/guide.md', 'one two three four five six', false);

    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.ruleId, 'RFC-DOC-MAX-WORDS');
    assert.equal(findings[0]?.blocking, true);
    assert.match(findings[0]?.message ?? '', /6 words \(exceeds 5 words MUST limit\)/);
  });
});

const STRICT_WAVE2_POLICY = {
  ...DEFAULT_PR_POLICY,
  diffSizeBudget: { ...DEFAULT_PR_POLICY.diffSizeBudget, mode: 'error' as const },
  visualEvidence: { ...DEFAULT_PR_POLICY.visualEvidence, mode: 'error' as const },
};

describe('atomic PR diff size ceiling and exempt labels', () => {
  it('should pass at 300 lines, warn above 300, fail above 750, and exclude Cargo.lock and dist artifacts', () => {
    const passAt300 = evaluatePullRequest({
      rootDir: os.tmpdir(),
      title: 'feat(governance): within soft budget',
      body: FLOOR_BODY,
      changedFiles: [{
        path: 'packages/governance/src/pr/prGate.ts',
        additions: 300,
        deletions: 0,
      }],
    });
    assert.equal(passAt300.ok, true);
    assert.equal(passAt300.findings.length, 0);

    const warnAt301 = evaluatePullRequest({
      rootDir: os.tmpdir(),
      title: 'feat(governance): over soft budget',
      body: FLOOR_BODY,
      changedFiles: [{
        path: 'packages/governance/src/pr/prGate.ts',
        additions: 301,
        deletions: 0,
      }],
    });
    assert.equal(warnAt301.ok, true);
    assert.ok(warnAt301.findings.some((f) => f.code === 'DIFF_SIZE_WARN' && f.severity === 'warn'));

    const report = evaluatePullRequest(
      {
        title: 'feat(governance): enforce atomic diff ceiling',
        body: FLOOR_BODY,
        changedFiles: [
          { path: 'Cargo.lock', additions: 3000, deletions: 0 },
          { path: 'packages/governance/dist/index.js', additions: 2000, deletions: 0 },
          { path: 'packages/governance/src/pr/prGate.ts', additions: 751, deletions: 0 },
        ],
      },
      STRICT_WAVE2_POLICY,
    );

    assert.equal(report.ok, false);
    assert.equal(report.countedDiffLines, 751);
    assert.ok(report.findings.some((f) => f.code === 'DIFF_SIZE_MAX' && f.severity === 'error'));
  });

  it('should enforce spa-app warnLines 560 and maxLines 750 while honoring explicit overrides', () => {
    const spaCfg = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, GOVERNANCE_PRESETS['spa-app']);
    assert.equal(spaCfg.changesetPolicy.diffSizeBudget.warnLines, 560);
    assert.equal(spaCfg.changesetPolicy.diffSizeBudget.maxLines, 750);

    const at560 = evaluatePullRequest(
      {
        rootDir: os.tmpdir(),
        title: 'feat(app): within spa-app warn',
        body: FLOOR_BODY,
        changedFiles: [{
          path: 'packages/governance/src/pr/prGate.ts',
          additions: 560,
          deletions: 0,
        }],
      },
      spaCfg.prPolicy,
    );
    assert.equal(at560.ok, true);
    assert.equal(at560.findings.some((f) => f.code === 'DIFF_SIZE_WARN'), false);

    const at561 = evaluatePullRequest(
      {
        rootDir: os.tmpdir(),
        title: 'feat(app): above spa-app warn',
        body: FLOOR_BODY,
        changedFiles: [{
          path: 'packages/governance/src/pr/prGate.ts',
          additions: 561,
          deletions: 0,
        }],
      },
      spaCfg.prPolicy,
    );
    assert.equal(at561.ok, true);
    assert.ok(at561.findings.some((f) => f.code === 'DIFF_SIZE_WARN'));

    const overrideCfg = mergeGovernanceConfig(spaCfg, { changesetPolicy: { diffSizeBudget: { maxLines: 900 } } });
    const at800 = evaluatePullRequest(
      {
        rootDir: os.tmpdir(),
        title: 'feat(app): explicit max override',
        body: FLOOR_BODY,
        changedFiles: [{
          path: 'packages/governance/src/pr/prGate.ts',
          additions: 800,
          deletions: 0,
        }],
      },
      overrideCfg.prPolicy,
    );
    assert.equal(at800.ok, true);
    assert.ok(at800.findings.some((f) => f.code === 'DIFF_SIZE_WARN'));
  });

  it('should downgrade DIFF_SIZE_MAX to DIFF_SIZE_WARN when chore:large-diff-approved label is present', () => {
    const report = evaluatePullRequest({
      rootDir: os.tmpdir(),
      title: 'feat(governance): large approved migration',
      body: FLOOR_BODY,
      labels: ['chore:large-diff-approved'],
      changedFiles: [{
        path: 'packages/governance/src/pr/prGate.ts',
        additions: 900,
        deletions: 0,
      }],
    });

    assert.equal(report.ok, true);
    assert.ok(report.findings.some((f) => f.code === 'DIFF_SIZE_WARN' && f.severity === 'warn'));
    assert.ok(!report.findings.some((f) => f.code === 'DIFF_SIZE_MAX'));
  });
});

describe('diff-scoped RFC-005 visual evidence gate', () => {
  it('should pass with zero visual ceremony when PR touches only non-UI files', () => {
    const report = evaluatePullRequest({
      rootDir: os.tmpdir(),
      title: 'feat(cli): add backend helper',
      body: FLOOR_BODY,
      changedFiles: [
        { path: 'packages/governance/src/cli/router.ts', additions: 10, deletions: 2 },
        { path: 'src/views/button.test.ts', additions: 20, deletions: 0 },
      ],
    });

    assert.equal(report.ok, true);
    assert.equal(report.findings.length, 0);
  });

  it('should fail when UI files change without visual evidence or exemption', () => {
    const report = evaluatePullRequest(
      {
        title: 'feat(ui): update hero styles',
        body: FLOOR_BODY,
        changedFiles: [{ path: 'src/components/heroStyles.ts', additions: 25, deletions: 5 }],
      },
      STRICT_WAVE2_POLICY,
    );

    assert.equal(report.ok, false);
    assert.ok(report.findings.some((f) => f.code === 'MISSING_VISUAL_EVIDENCE'));
  });

  it('should pass UI diffs with >=2 hosted https images, No visual change line, or exempt label', () => {
    const withImages = `${FLOOR_BODY}
## Before & After Visual Evidence
![Before](https://example.com/before.png)
<img src="https://example.com/after.webp" alt="After" />
`;
    const imgReport = evaluatePullRequest({
      rootDir: os.tmpdir(),
      title: 'feat(ui): polish hero spacing',
      body: withImages,
      changedFiles: [{ path: 'packages/ui-kit/src/button.css', additions: 12, deletions: 4 }],
    });
    assert.equal(imgReport.ok, true);

    const noChangeReport = evaluatePullRequest({
      rootDir: os.tmpdir(),
      title: 'refactor(ui): rename internal CSS custom prop',
      body: `${FLOOR_BODY}\nNo visual change: internal token rename with identical computed styles.\n`,
      changedFiles: [{ path: 'packages/ui-kit/src/tokens.css', additions: 5, deletions: 5 }],
    });
    assert.equal(noChangeReport.ok, true);

    const labelReport = evaluatePullRequest({
      title: 'refactor(ui): dead code cleanup',
      body: FLOOR_BODY,
      labels: ['chore:no-ui-visual-change'],
      changedFiles: [{ path: 'examples/demo/src/app.ts', additions: 3, deletions: 8 }],
    });
    assert.equal(labelReport.ok, true);
  });

  it('should reject relative repo image paths in PR body when UI files change', () => {
    const relativeBody = `${FLOOR_BODY}
## Before & After Visual Evidence
![Before](./docs/before.png)
![After](https://example.com/after.png)
![After2](https://example.com/after2.png)
`;
    const report = evaluatePullRequest(
      {
        title: 'feat(ui): update card',
        body: relativeBody,
        changedFiles: [{ path: 'src/views/cardRender.ts', additions: 10, deletions: 2 }],
      },
      STRICT_WAVE2_POLICY,
    );

    assert.equal(report.ok, false);
    assert.ok(report.findings.some((f) => f.code === 'RELATIVE_VISUAL_EVIDENCE_PATH'));
  });

  it('should require 2xN per-surface images and mentions when sharedUiGlobs fan out across configured surfaces (PM-003)', () => {
    const multiSurfaceConfig = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      prPolicy: {
        visualEvidence: {
          mode: 'error',
          sharedUiGlobs: ['examples/shared/**'],
          surfaces: [
            {
              id: 'clinical-portal',
              label: 'Clinical Portal',
              endpoint: '/',
              globs: ['examples/clinical-portal/src/**'],
            },
            {
              id: 'mission-console',
              label: 'Defense FMV',
              endpoint: '/defense/',
              globs: ['examples/mission-console/src/**'],
            },
            {
              id: 'pnl-explorer',
              label: 'Finance PnL',
              endpoint: '/finance/',
              globs: ['examples/pnl-explorer/src/**'],
            },
            {
              id: 'bio-imaging',
              label: 'Bio-Imaging',
              endpoint: '/bio/',
              globs: ['examples/bio-imaging/src/**'],
            },
          ],
        },
      },
    });

    const oneSiteOnlyBody = `${FLOOR_BODY}
## Before & After Visual Evidence
### Clinical Portal
![Before 1](https://example.com/c1.png)
![After 1](https://example.com/c2.png)
![Before 2](https://example.com/c3.png)
![After 2](https://example.com/c4.png)
![Before 3](https://example.com/c5.png)
![After 3](https://example.com/c6.png)
`;
    const failReport = evaluatePullRequest(
      {
        title: 'fix(demos): update shared nav across 4 demos',
        body: oneSiteOnlyBody,
        changedFiles: [{ path: 'examples/shared/inPageNav.ts', additions: 40, deletions: 0 }],
      },
      multiSurfaceConfig.prPolicy,
    );
    assert.equal(failReport.ok, false);
    const missing = failReport.findings.find((f) => f.code === 'MISSING_VISUAL_EVIDENCE');
    assert.ok(missing?.message.includes('>= 8'));
    assert.ok(missing?.message.includes('Defense FMV'));
    assert.ok(missing?.message.includes('Finance PnL'));
    assert.ok(missing?.message.includes('Bio-Imaging'));

    const allFourBody = `${FLOOR_BODY}
## Before & After Visual Evidence
### Clinical Portal
![Before Clinical](https://example.com/c1.png) ![After Clinical](https://example.com/c2.png)
### Defense FMV (/defense/)
![Before Defense](https://example.com/d1.png) ![After Defense](https://example.com/d2.png)
### Finance PnL (/finance/)
![Before Finance](https://example.com/f1.png) ![After Finance](https://example.com/f2.png)
### Bio-Imaging (/bio/)
![Before Bio](https://example.com/b1.png) ![After Bio](https://example.com/b2.png)
`;
    const passReport = evaluatePullRequest(
      {
        title: 'fix(demos): update shared nav across 4 demos',
        body: allFourBody,
        changedFiles: [{ path: 'examples/shared/inPageNav.ts', additions: 40, deletions: 0 }],
      },
      multiSurfaceConfig.prPolicy,
    );
    assert.equal(passReport.ok, true);
  });

  it('should auto-detect multiple examples/<app> surfaces even without explicit surface config', () => {
    const onlyOneAppBody = `${FLOOR_BODY}
## Before & After Visual Evidence
### clinical-portal
![Before](https://example.com/1.png)
![After](https://example.com/2.png)
`;
    const report = evaluatePullRequest(
      {
        title: 'fix(examples): polish two apps',
        body: onlyOneAppBody,
        changedFiles: [
          { path: 'examples/clinical-portal/src/portalStyles.ts', additions: 4, deletions: 2 },
          { path: 'examples/bio-imaging/src/bioStyles.ts', additions: 4, deletions: 2 },
        ],
      },
      STRICT_WAVE2_POLICY,
    );
    assert.equal(report.ok, false);
    assert.ok(report.findings.some((f) => f.code === 'MISSING_VISUAL_EVIDENCE' && f.message.includes('>= 4')));
  });
});

describe('operational readiness checklist and render-checklist CLI', () => {
  it('should resolve all 5 diff-scoped context domains accurately', () => {
    const resolved = resolveOperationalChecklist([
      'packages/ui-kit/src/button.css',
      'packages/runtime-base-path/src/index.ts',
      'packages/ui-player/src/drmAdapter.ts',
      'packages/cdk-spa-preview/src/iamPolicy.ts',
      'packages/governance/package.json',
    ]);

    assert.deepEqual(resolved.domains, [
      'ui-surface',
      'edge-or-routing',
      'smart-tv-or-player',
      'cloud-iam-or-backend',
      'published-package-or-config',
    ]);
    assert.equal(resolved.floorItems.length, 4);
  });

  it('should validate Universal Floor and triggered context domains in warn and error modes', () => {
    const warnResult = validateOperationalChecklist(
      '## Operational Readiness Checklist\n- [x] Done\n',
      ['packages/governance/package.json'],
      { enabled: true, mode: 'warn' },
    );
    assert.equal(warnResult.ok, true);
    assert.equal(warnResult.missingFloorIds.length, 4);
    assert.deepEqual(warnResult.missingDomains, ['published-package-or-config']);
    assert.equal(warnResult.findings[0]?.code, 'OPERATIONAL_CHECKLIST_WARN');

    const errorResult = validateOperationalChecklist(
      '## Operational Readiness Checklist\n- [x] Done\n',
      ['packages/governance/package.json'],
      { enabled: true, mode: 'error' },
    );
    assert.equal(errorResult.ok, false);
    assert.equal(errorResult.findings[0]?.code, 'OPERATIONAL_CHECKLIST_ERROR');

    const rendered = renderOperationalChecklistMarkdown(['packages/governance/package.json']);
    const passResult = validateOperationalChecklist(rendered, ['packages/governance/package.json'], {
      enabled: true,
      mode: 'error',
    });
    assert.equal(passResult.ok, true);
    assert.equal(passResult.findings.length, 0);
  });

  it('should render checklist markdown and JSON via build-once-gov render-checklist CLI', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-cli-checklist-'));

    try {
      const mdRes = await dispatchGovernanceCli(
        [
          'render-checklist',
          '--root',
          dir,
          '--files',
          'packages/cdk-spa-preview/src/stack.ts,packages/governance/package.json',
        ],
        { cwd: dir },
      );
      assert.equal(mdRes.ok, true);
      assert.match(mdRes.rawText ?? '', /## Operational Readiness Checklist/);
      assert.match(mdRes.rawText ?? '', /Cloud IAM \/ Backend/);
      assert.match(mdRes.rawText ?? '', /Published Package \/ Config/);

      const jsonRes = await dispatchGovernanceCli(
        [
          'render-checklist',
          '--root',
          dir,
          '--files',
          'packages/deploy-cli/src/preview.ts',
          '--format',
          'json',
        ],
        { cwd: dir },
      );
      assert.equal(jsonRes.ok, true);
      assert.equal(jsonRes.rawText, undefined);
      const data = jsonRes.body.data as { domains: readonly string[] };
      assert.deepEqual(data.domains, ['edge-or-routing']);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should pass evaluatePullRequest with mode error on release.yml release-pr-body template', () => {
    const releaseBody = `## Overview
Automated version bump and changelog from pending changesets.

## Description
Generated by \`.github/workflows/release.yml\`.

No visual change: version bump + changelog.

Exemption justification: automated release version bump for pending changesets.

## Testing Instructions
Review the version bumps and \`CHANGELOG.md\` entries. CI runs on this PR like any other.

## Operational Readiness Checklist
- [ ] Compatibility & SemVer: version bumps match intent (SemVer) and preserve backward compatibility
- [ ] Rollback: publish a follow-up patch or \`npm deprecate\` the bad version
- [ ] Monitoring: \`publish-packages.yml\` run is green after merge
- [ ] Safety & Release Notes: deterministic gates pass in CI and \`CHANGELOG.md\` release notes match the changesets
`;
    const report = evaluatePullRequest(
      {
        title: 'chore(release): version packages',
        body: releaseBody,
        labels: ['chore:no-ticket'],
        changedFiles: [{ path: 'packages/governance/package.json', additions: 1, deletions: 1 }],
      },
      {
        ...DEFAULT_PR_POLICY,
        operationalChecklist: { enabled: true, mode: 'error' },
      },
    );

    assert.equal(report.ok, true);
    assert.equal(report.findings.length, 0);
  });
});

describe('effectively UI-changing dependency bump visual evidence (PM-010)', () => {
  const manifestFiles = [
    {
      path: 'package.json',
      additions: 1,
      deletions: 1,
      patch: '@@ -12,3 +12,3 @@\n-    "shared-browser-client-components": "^0.1.20",\n+    "shared-browser-client-components": "^0.1.21",',
    },
    {
      path: 'package-lock.json',
      additions: 1,
      deletions: 1,
      patch: '@@ -30,3 +30,3 @@\n     "node_modules/@openwebclient/ui-player": {\n-      "version": "0.1.13",\n+      "version": "0.1.14",',
    },
  ];

  it('should fail when a dependency-only UI/player bump has no visual evidence or escape hatch', () => {
    const report = evaluatePullRequest(
      {
        title: 'chore(deps): bump shared-browser-client-components to ^0.1.21',
        body: FLOOR_BODY,
        changedFiles: manifestFiles,
      },
      STRICT_WAVE2_POLICY,
    );

    assert.equal(report.ok, false);
    const finding = report.findings.find((f) => f.code === 'MISSING_VISUAL_EVIDENCE');
    assert.ok(finding);
    assert.match(finding.message, /shared-browser-client-components/);
    assert.match(finding.message, /@openwebclient\/ui-player/);
    assert.match(finding.message, />= 2 hosted https:\/\/ images/);
  });

  it('should pass a UI dependency bump with hosted Before/After images or verified No visual change escape hatch', () => {
    const withEvidence = `${FLOOR_BODY}
## Before & After Visual Evidence
Before (0.1.20 / ui-player 0.1.13): ![Before](https://gist.githubusercontent.com/example/raw/before.png)
After (0.1.21 / ui-player 0.1.14): ![After](https://gist.githubusercontent.com/example/raw/after.png)
`;
    assert.equal(
      evaluatePullRequest({
        title: 'chore(deps): bump shared-browser-client-components to ^0.1.21',
        body: withEvidence,
        changedFiles: manifestFiles,
      }).ok,
      true,
    );

    const pixelNeutral = `${FLOOR_BODY}
No visual change: dependency-only lockfile normalization with identical resolved versions and zero rendered diff.
`;
    assert.equal(
      evaluatePullRequest({
        title: 'chore(deps): refresh lockfile metadata',
        body: pixelNeutral,
        changedFiles: [{
          path: 'package-lock.json',
          additions: 1,
          deletions: 1,
          patch: manifestFiles[1]!.patch,
        }],
      }).ok,
      true,
    );
  });

  it('should keep non-UI dependency bumps ceremony-free', () => {
    const report = evaluatePullRequest({
      title: 'chore(deps): bump eslint in package.json',
      body: FLOOR_BODY,
      changedFiles: [
        {
          path: 'package.json',
          additions: 1,
          deletions: 1,
          patch: '@@ -20,2 +20,2 @@\n-    "eslint": "^9.0.0",\n+    "eslint": "^9.1.0",',
        },
      ],
    });

    assert.equal(report.ok, true);
    assert.equal(report.findings.length, 0);
  });

  it('should allow custom uiWorkflowGlobs and additive uiDependencyPatterns overrides', () => {
    const config = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      prPolicy: {
        visualEvidence: {
          mode: 'error',
          uiWorkflowGlobs: ['.github/workflows/reusable-render-*.yml'],
          uiDependencyPatterns: ['custom-player-kit'],
        },
      },
    });
    const workflowReport = evaluatePullRequest(
      {
        title: 'ci(workflow): update reusable rendered shell workflow',
        body: FLOOR_BODY,
        changedFiles: [{
          path: '.github/workflows/reusable-render-shell.yml',
          additions: 2,
          deletions: 1,
        }],
      },
      config.prPolicy,
    );
    assert.equal(workflowReport.ok, false);
    assert.ok(workflowReport.findings.some((f) => f.code === 'MISSING_VISUAL_EVIDENCE'));

    const customDepReport = evaluatePullRequest(
      {
        title: 'chore(deps): bump custom player kit',
        body: FLOOR_BODY,
        changedFiles: [
          {
            path: 'package.json',
            additions: 1,
            deletions: 1,
            patch: '@@ -8,2 +8,2 @@\n-    "custom-player-kit": "^1.0.0",\n+    "custom-player-kit": "^1.1.0",',
          },
        ],
      },
      config.prPolicy,
    );
    assert.equal(customDepReport.ok, false);
    assert.ok(customDepReport.findings.some((f) => f.code === 'MISSING_VISUAL_EVIDENCE'));
  });
});
