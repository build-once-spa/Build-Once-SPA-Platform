import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkWorkflowHygiene, checkWorkflowHygieneWarnings } from '../workflowHygieneCheck.ts';

describe('checkWorkflowHygiene', () => {
  it('flags duplicate test chains, redundant npm run build alongside shared-build, long names, and sha/artifact job names', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-wf-hygiene-'));
    try {
      const wfDir = path.join(dir, '.github/workflows');
      fs.mkdirSync(wfDir, { recursive: true });
      fs.writeFileSync(path.join(wfDir, 'ci.yml'), [
        'name: This Workflow Name Is Way Too Long For GitHub Checks',
        'jobs:',
        '  shared-build:',
        '    uses: ./.github/workflows/reusable-shared-build.yml',
        '  verify:',
        '    name: Verify (${{ github.sha }})',
        '    runs-on: ubuntu-latest',
        '    steps:',
        '      - run: npm run build',
        '      - run: npm run test:run && npm run test:coverage:gate',
      ].join('\n'));
      fs.writeFileSync(path.join(wfDir, 'reusable-shared-build.yml'), [
        'name: Reusable Build',
        'on:',
        '  workflow_call:',
        'jobs:',
        '  build:',
        '    name: Shared Build (${{ inputs.artifact-name }})',
        '    runs-on: ubuntu-latest',
      ].join('\n'));

      const hits = checkWorkflowHygiene(dir, new Set(), DEFAULT_STRUCTURE_CONFIG);
      assert.equal(hits.length, 5);
      assert.ok(hits.some((h) => h.includes('exceeds 36 chars')));
      assert.ok(hits.some((h) => h.includes('must not embed github.sha or inputs.artifact-name') && h.includes('ci.yml')));
      assert.ok(hits.some((h) => h.includes('chains test:run with test:coverage:gate')));
      assert.ok(hits.some((h) => h.includes('executes "npm run build" in 2 jobs')));
      assert.ok(hits.some((h) => h.includes('reusable-shared-build.yml') && h.includes('must not embed')));

      const exempted = checkWorkflowHygiene(
        dir,
        new Set(['.github/workflows/ci.yml', '.github/workflows/reusable-shared-build.yml']),
        DEFAULT_STRUCTURE_CONFIG,
      );
      assert.deepEqual(exempted, []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('passes concise workflows using build:packages alongside shared-build', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-wf-hygiene-ok-'));
    try {
      const wfDir = path.join(dir, '.github/workflows');
      fs.mkdirSync(wfDir, { recursive: true });
      fs.writeFileSync(path.join(wfDir, 'ci.yml'), [
        'name: CI',
        'jobs:',
        '  shared-build:',
        '    name: Build',
        '    uses: ./.github/workflows/reusable-shared-build.yml',
        '  coverage:',
        '    runs-on: ubuntu-latest',
        '    steps:',
        '      - run: npm run build:packages',
        '      - run: npm run test:coverage:gate',
      ].join('\n'));

      assert.deepEqual(checkWorkflowHygiene(dir, new Set(), DEFAULT_STRUCTURE_CONFIG), []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('warns on caller==callee <X> / <X> job-name stutters without failing checkWorkflowHygiene', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-wf-stutter-'));
    try {
      const wfDir = path.join(dir, '.github/workflows');
      fs.mkdirSync(wfDir, { recursive: true });
      fs.writeFileSync(path.join(wfDir, 'reusable-shared-build.yml'), [
        'name: Reusable Build',
        'on:',
        '  workflow_call:',
        'jobs:',
        '  build:',
        '    name: Build',
        '    runs-on: ubuntu-latest',
      ].join('\n'));
      fs.writeFileSync(path.join(wfDir, 'ci.yml'), [
        'name: CI',
        'jobs:',
        '  shared-build:',
        '    name: Build',
        '    uses: ./.github/workflows/reusable-shared-build.yml',
      ].join('\n'));
      fs.writeFileSync(path.join(wfDir, 'ci-clean.yml'), [
        'name: CI Clean',
        'jobs:',
        '  demos-build:',
        '    name: Demos',
        '    uses: ./.github/workflows/reusable-shared-build.yml',
      ].join('\n'));

      assert.deepEqual(checkWorkflowHygiene(dir, new Set(), DEFAULT_STRUCTURE_CONFIG), []);
      const warnings = checkWorkflowHygieneWarnings(dir, new Set(), DEFAULT_STRUCTURE_CONFIG);
      assert.equal(warnings.length, 1);
      assert.match(warnings[0] ?? '', /shared-build.*Build \/ Build.*stutter/);
      assert.deepEqual(checkWorkflowHygieneWarnings(dir, new Set(['.github/workflows/ci.yml']), DEFAULT_STRUCTURE_CONFIG), []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
