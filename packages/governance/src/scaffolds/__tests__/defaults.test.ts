import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_DOC_BUDGET_CONFIG, DEFAULT_SCAFFOLD_CLI, DEFAULT_SCAFFOLD_REFS } from '../defaults.ts';

describe('scaffolds/defaults', () => {
  it('defines canonical reusable workflow refs, CLI pins, and doc budget defaults', () => {
    assert.ok(DEFAULT_SCAFFOLD_REFS.mergeGate.includes('reusable-pr-merge-gate.yml'));
    assert.ok(DEFAULT_SCAFFOLD_REFS.firebaseDeploy.includes('reusable-firebase-hosting-deploy.yml'));
    assert.ok(DEFAULT_SCAFFOLD_CLI.govCli.includes('@build-once-spa/governance'));
    assert.equal(DEFAULT_DOC_BUDGET_CONFIG.maxWords, 2500);
    assert.ok(DEFAULT_DOC_BUDGET_CONFIG.includeGlobs.includes('README.md'));
  });
});
