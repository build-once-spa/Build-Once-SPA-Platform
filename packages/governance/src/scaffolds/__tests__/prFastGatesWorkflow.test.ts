import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import type { ResolvedGovernanceConfig } from '#config/types/resolved.ts';
import { renderPrFastGatesWorkflow } from '../prFastGatesWorkflow.ts';
import { planRepoScaffolds } from '../repoSync.ts';

describe('renderPrFastGatesWorkflow', () => {
  it('coalesces PR Policy, PR Tickets, and RFC Gate onto one runner VM', () => {
    const yaml = renderPrFastGatesWorkflow({
      configPath: 'build-once-spa.config.ts',
      rfcRef: 'v2.49',
      failUnder: 85,
      warnUnder: 95,
    });

    assert.match(yaml, /^name: PR Fast Gates$/m);
    assert.match(yaml, /pr-fast-gates:\n    name: PR Fast Gates\n    runs-on: ubuntu-latest/);
    assert.equal((yaml.match(/runs-on:/g) ?? []).length, 1);
    assert.equal((yaml.match(/actions\/checkout@v4/g) ?? []).length, 1);
    assert.equal((yaml.match(/npm ci/g) ?? []).length, 1);
    assert.match(yaml, /check-changeset/);
    assert.match(yaml, /ticket-delivery/);
    assert.match(yaml, /id: pr_tickets\n\s+if:[\s\S]*github\.event\.action == 'edited'[\s\S]*continue-on-error: true/);
    assert.match(yaml, /PR Tickets — Surface non-blocking sync warning\n\s+if: \$\{\{ steps\.pr_tickets\.outcome == 'failure' \}\}/);
    assert.match(yaml, /::warning title=PR ticket delivery sync failed \(non-blocking\)::/);
    assert.match(yaml, /GITHUB_STEP_SUMMARY/);
    assert.match(yaml, /rfc-score/);
    assert.match(yaml, /upload-sarif@v3/);
    assert.match(yaml, /--config build-once-spa\.config\.ts/);
  });

  it('suppresses redundant pr-policy and rfc-compliance when prFastGates is enabled in planRepoScaffolds', () => {
    const config: ResolvedGovernanceConfig = {
      ...DEFAULT_GOVERNANCE_CONFIG,
      repoScaffolds: {
        workflows: {
          prFastGates: { rfcRef: 'v2.49' },
          prPolicy: {},
          rfcCompliance: {},
        },
      },
    };
    assert.deepEqual(
      planRepoScaffolds(config).map((f) => f.kind),
      ['pr-fast-gates'],
    );
  });

  it('emits --auto-verify-on-merge for merge-terminal repos and docs-only merged PRs', () => {
    const mergeTerminalYaml = renderPrFastGatesWorkflow({ deliveryMode: 'merge-terminal' });
    assert.match(mergeTerminalYaml, /if \[ "\$DELIVERY_EVENT" = "pr-merged" \]; then EXTRA_ARGS="--auto-verify-on-merge"; fi/);

    const docsAwareYaml = renderPrFastGatesWorkflow({});
    assert.match(docsAwareYaml, /git diff --name-only/);
    assert.match(docsAwareYaml, /--auto-verify-on-merge/);
    assert.match(docsAwareYaml, /--event ready-for-review/);
  });
});
