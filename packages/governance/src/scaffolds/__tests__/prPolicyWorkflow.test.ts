import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import { renderPrPolicyWorkflow } from '../prPolicyWorkflow.ts';
import { planRepoScaffolds } from '../repoSync.ts';

describe('renderPrPolicyWorkflow', () => {
  it('renders standalone PR Policy workflow with empty verification commands', () => {
    const yaml = renderPrPolicyWorkflow({
      configPath: 'build-once-spa.config.ts',
      requireTicket: true,
    });

    assert.match(yaml, /^name: PR Policy$/m);
    assert.match(yaml, /types: \[opened, synchronize, reopened, ready_for_review, edited, labeled, unlabeled\]/);
    assert.match(yaml, /group: pr-policy-\$\{\{ github\.event\.pull_request\.number \}\}/);
    assert.match(yaml, /cancel-in-progress: true/);
    assert.match(yaml, /pr-policy-gate:/);
    assert.match(yaml, /run-pr-gate: true/);
    assert.match(yaml, /run-quality-check: false/);
    assert.match(yaml, /typecheck-command: ''/);
    assert.match(yaml, /lint-command: ''/);
    assert.match(yaml, /build-command: ''/);
    assert.match(yaml, /test-command: ''/);
    assert.match(yaml, /gov-cli: npm exec --no -- build-once-gov/);
  });

  it('plans pr-policy for mergeGate unless runPrGate is false or prPolicy is disabled', () => {
    const withDefaultMergeGate: ResolvedGovernanceConfig = {
      ...DEFAULT_GOVERNANCE_CONFIG,
      repoScaffolds: { workflows: { mergeGate: {} } },
    };
    assert.deepEqual(
      planRepoScaffolds(withDefaultMergeGate).map((f) => f.kind),
      ['merge-gate', 'pr-policy'],
    );

    const withPrGateDisabled: ResolvedGovernanceConfig = {
      ...DEFAULT_GOVERNANCE_CONFIG,
      repoScaffolds: { workflows: { mergeGate: { runPrGate: false } } },
    };
    assert.deepEqual(
      planRepoScaffolds(withPrGateDisabled).map((f) => f.kind),
      ['merge-gate'],
    );
  });
});
