import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const WORKFLOWS_DIR = path.resolve(import.meta.dirname, '../../../../.github/workflows');

function readWorkflow(fileName: string): string {
  return fs.readFileSync(path.join(WORKFLOWS_DIR, fileName), 'utf8');
}

describe('reusable build-once artifact and npm publish workflows', () => {
  it('reusable-pr-merge-gate exposes opt-in build-once artifact upload and run-parallel inputs', () => {
    const content = readWorkflow('reusable-pr-merge-gate.yml');

    assert.match(content, /^\s+upload-artifact-name:/m);
    assert.match(content, /^\s+upload-artifact-path:/m);
    assert.match(content, /^\s+upload-artifact-retention-days:/m);
    assert.match(content, /^\s+parallel-check-scripts:/m);
    assert.match(content, /^\s+parallel-test-scripts:/m);
    assert.ok(content.includes('uses: actions/upload-artifact@v4'));
    assert.ok(content.includes("inputs.upload-artifact-name != ''"));
    assert.ok(content.includes('run-parallel ${{ inputs.parallel-check-scripts }} --compact'));
    assert.ok(content.includes('run-parallel ${{ inputs.parallel-test-scripts }} --compact'));
  });

  it('reusable-firebase-hosting-deploy supports pre-built artifact download and skips redundant build', () => {
    const content = readWorkflow('reusable-firebase-hosting-deploy.yml');

    assert.match(content, /^\s+artifact-name:\s*\{/m);
    assert.ok(content.includes('uses: actions/download-artifact@v4'));
    assert.ok(content.includes("inputs.artifact-name == ''"));
    assert.ok(content.includes("inputs.artifact-name != ''"));
    assert.ok(content.includes('@build-once-spa/deploy-cli@0.5.10'));
    assert.ok(content.includes('@build-once-spa/governance@0.18.0'));
    assert.ok(content.includes('GOV_ROOT_ARGS=(--root "${RUNNER_TEMP:-/tmp}")'));
    assert.ok(content.includes('SYNC_OK=0'));
  });

  it('reusable-static-deploy supports pre-built artifact download, subpaths, stamp-version, and exposes page-url output', () => {
    const content = readWorkflow('reusable-static-deploy.yml');

    assert.match(content, /^\s+artifact-name:/m);
    assert.match(content, /^\s+verify-subpaths:/m);
    assert.match(content, /^\s+stamp-version:/m);
    assert.match(content, /^\s+page-url:/m);
    assert.ok(content.includes('uses: actions/download-artifact@v4'));
    assert.ok(content.includes("inputs.artifact-name == ''"));
    assert.ok(content.includes('steps.deployment.outputs.page_url'));
    assert.ok(content.includes('GOV_ROOT_ARGS=(--root "${RUNNER_TEMP:-/tmp}")'));
  });

  it('reusable-ticket-sync exposes resolve-closing-prs and delegates safely from ticket-sync.yml', () => {
    const reusable = readWorkflow('reusable-ticket-sync.yml');
    const caller = readWorkflow('ticket-sync.yml');

    assert.match(reusable, /^\s+resolve-closing-prs:/m);
    assert.ok(reusable.includes('--resolve-closing-prs'));
    assert.ok(caller.includes('uses: ./.github/workflows/reusable-ticket-sync.yml'));
  });

  it('build-once-delivery consolidates verification and multi-target deployment without pull_request edited churn', () => {
    const dag = readWorkflow('build-once-delivery.yml');

    assert.ok(!dag.includes('edited'));
    assert.ok(dag.includes('uses: ./.github/workflows/reusable-firebase-hosting-deploy.yml'));
    assert.ok(dag.includes('uses: ./.github/workflows/reusable-static-deploy.yml'));
    assert.ok(dag.includes('artifact-name: platform-demos-dist-${{ github.sha }}'));
  });

  it('reusable-npm-publish parameterizes topological publishing and parallel verification cleanly', () => {
    const reusable = readWorkflow('reusable-npm-publish.yml');
    const caller = readWorkflow('publish-packages.yml');

    for (const inputKey of [
      'scope:',
      'packages-dir:',
      'include-root:',
      'dry-run:',
      'build-command:',
      'parallel-verify-scripts:',
      'publisher-cli:',
      'track-delivery-tickets:',
    ]) {
      assert.ok(reusable.includes(inputKey), `Expected ${inputKey} in reusable-npm-publish.yml`);
    }

    assert.ok(reusable.includes('run-parallel ${{ inputs.parallel-verify-scripts }} --compact'));
    assert.ok(caller.includes('uses: ./.github/workflows/reusable-npm-publish.yml'));
    assert.ok(caller.includes("scope: '@build-once-spa'"));
    assert.ok(caller.includes("parallel-verify-scripts: 'typecheck:only lint quality:check test:unit'"));
  });
});
