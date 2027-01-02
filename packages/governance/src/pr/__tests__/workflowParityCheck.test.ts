import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { evaluateChangeset } from '../prGate.ts';
import { detectWorkflowRulesetParityWarnings } from '../workflowParityCheck.ts';

describe('detectWorkflowRulesetParityWarnings', () => {
  it('warns when jobs.<id> or jobs.<id>.name is added, renamed, or removed in .github/workflows/*.yml', () => {
    const patch = [
      '@@ -10,6 +10,8 @@ jobs:',
      '-  old-job:',
      '-    name: Old Check',
      '+  new-job:',
      '+    name: New Check',
      '     runs-on: ubuntu-latest',
    ].join('\n');

    const findings = detectWorkflowRulesetParityWarnings([
      {
        path: '.github/workflows/pr-policy.yml',
        additions: 2,
        deletions: 2,
        patch,
      },
    ]);

    assert.equal(findings.length, 1);
    assert.equal(findings[0]?.code, 'WORKFLOW_RULESET_PARITY_WARN');
    assert.equal(findings[0]?.severity, 'warn');
    assert.match(findings[0]?.message ?? '', /jobs\.old-job/);
    assert.match(findings[0]?.message ?? '', /jobs\.new-job/);
    assert.match(findings[0]?.message ?? '', /Old Check/);
    assert.match(findings[0]?.message ?? '', /New Check/);
  });

  it('ignores step-level name changes and non-workflow files', () => {
    const workflowPatch = [
      '@@ -20,3 +20,3 @@ jobs:',
      '       - name: Run unit tests',
      '-        run: npm test',
      '+        run: npm run test:ci',
    ].join('\n');

    const findings = detectWorkflowRulesetParityWarnings([
      {
        path: '.github/workflows/ci.yml',
        additions: 1,
        deletions: 1,
        patch: workflowPatch,
      },
      {
        path: 'packages/governance/src/index.ts',
        additions: 2,
        deletions: 0,
        patch: '+  myJob:\n+    name: Foo',
      },
    ]);

    assert.equal(findings.length, 0);
  });

  it('emits non-blocking warning inside evaluateChangeset', () => {
    const report = evaluateChangeset({
      title: 'ci(workflows): rename check job',
      body: [
        '## Linked Issue / Ticket',
        '- Closes #590',
        '## Overview',
        'Rename job',
        '## Description',
        'Details',
        '## Testing Instructions',
        'Run CI',
        '## Operational Readiness Checklist',
        '- [x] Rollback / Revert Path',
        '- [x] Compatibility & SemVer',
        '- [x] Monitoring & Post-Merge Verification',
        '- [x] Deterministic Gates & Safety',
      ].join('\n'),
      changedFiles: [
        {
          path: '.github/workflows/ci.yml',
          additions: 1,
          deletions: 1,
          patch: '@@ -12,1 +12,1 @@\n-    name: Build & Test\n+    name: Build & Verify',
        },
      ],
    });

    const parityWarnings = report.findings.filter((f) => f.code === 'WORKFLOW_RULESET_PARITY_WARN');
    assert.equal(parityWarnings.length, 1);
    assert.equal(parityWarnings[0]?.severity, 'warn');
  });
});
