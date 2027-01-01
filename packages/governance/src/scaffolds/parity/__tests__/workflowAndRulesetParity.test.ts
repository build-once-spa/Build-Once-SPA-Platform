import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  QUALITY_PARITY_CODE,
  checkWorkflowAndRulesetParity,
  isQualityParityCode,
} from '../workflowAndRulesetParity.ts';

const withTempRepo = (fn: (root: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-parity-'));
  try {
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

const writeFiles = (root: string, files: Record<string, string>): void => {
  for (const [rel, content] of Object.entries(files)) {
    const abs = path.join(root, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, 'utf8');
  }
};

describe('workflowAndRulesetParity', () => {
  it('validates QUALITY_PARITY_CODE guard', () => {
    assert.equal(isQualityParityCode(QUALITY_PARITY_CODE.STALE_GOV_CLI_PIN), true);
    assert.equal(isQualityParityCode(QUALITY_PARITY_CODE.MISSING_RULESET_WORKFLOW_CHECK), true);
    assert.equal(isQualityParityCode('UNKNOWN_CODE'), false);
  });

  it('replays stale @0.34.0 gov-cli pin against declared @build-once-spa/governance ^0.49.0', () => {
    withTempRepo((root) => {
      writeFiles(root, {
        'package.json': JSON.stringify({ devDependencies: { '@build-once-spa/governance': '^0.49.0' } }),
        '.github/workflows/ci.yml': [
          'name: CI',
          'jobs:',
          '  lint:',
          '    name: Lint',
          '    steps:',
          '      - run: npx --yes @build-once-spa/governance@0.34.0 lint --root .',
        ].join('\n'),
      });

      const report = checkWorkflowAndRulesetParity(root);
      assert.equal(report.ok, false);
      assert.equal(report.findings.length, 1);
      assert.equal(report.findings[0]?.code, QUALITY_PARITY_CODE.STALE_GOV_CLI_PIN);
      assert.equal(report.findings[0]?.file, '.github/workflows/ci.yml');
    });
  });

  it('passes when workflows use npm exec --no -- build-once-gov or matching pin', () => {
    withTempRepo((root) => {
      writeFiles(root, {
        'package.json': JSON.stringify({ devDependencies: { '@build-once-spa/governance': '^0.49.0' } }),
        '.github/workflows/ci.yml': [
          'name: CI',
          'jobs:',
          '  lint:',
          '    name: Lint',
          '    steps:',
          '      - run: npm exec --no -- build-once-gov lint --root .',
          '      - run: npx --yes @build-once-spa/governance@0.49.0 check-quality --root .',
        ].join('\n'),
      });

      const report = checkWorkflowAndRulesetParity(root);
      assert.equal(report.ok, true);
      assert.equal(report.findings.length, 0);
    });
  });

  it('skips gov-cli pin check when @build-once-spa/governance is workspace-local or absent', () => {
    withTempRepo((root) => {
      writeFiles(root, {
        'package.json': JSON.stringify({ devDependencies: { '@build-once-spa/governance': 'workspace:*' } }),
        '.github/workflows/ci.yml': [
          'name: CI',
          'jobs:',
          '  lint:',
          '    steps:',
          '      - run: npx --yes @build-once-spa/governance@0.34.0 lint',
        ].join('\n'),
      });

      const report = checkWorkflowAndRulesetParity(root);
      assert.equal(report.ok, true);
      assert.equal(report.findings.length, 0);
    });
  });

  it('replays nonexistent ruleset status check "Compliance / Score" and allows "build-once-gov rfc-score"', () => {
    withTempRepo((root) => {
      writeFiles(root, {
        '.github/workflows/ci.yml': [
          'name: CI',
          'jobs:',
          '  typecheck:',
          '    name: Typecheck & Lint',
          '    steps:',
          '      - run: npm run lint',
          '  demos:',
          '    name: Demos',
          '    uses: ./.github/workflows/reusable-build.yml',
        ].join('\n'),
        '.github/workflows/reusable-build.yml': [
          'name: Reusable Build',
          'jobs:',
          '  build:',
          '    name: Build',
          '    steps:',
          '      - run: npm run build',
        ].join('\n'),
        '.github/rulesets/main.json': JSON.stringify({
          rules: [
            {
              type: 'required_status_checks',
              parameters: {
                required_status_checks: [
                  { context: 'Typecheck & Lint' },
                  { context: 'Demos / Build' },
                  { context: 'build-once-gov rfc-score' },
                  { context: 'Compliance / Score' },
                ],
              },
            },
          ],
        }),
      });

      const report = checkWorkflowAndRulesetParity(root);
      assert.equal(report.ok, false);
      assert.equal(report.rulesetsScanned, 1);
      assert.equal(report.findings.length, 1);
      assert.equal(report.findings[0]?.code, QUALITY_PARITY_CODE.MISSING_RULESET_WORKFLOW_CHECK);
      assert.match(report.findings[0]?.message ?? '', /Compliance \/ Score/);
    });
  });
});
