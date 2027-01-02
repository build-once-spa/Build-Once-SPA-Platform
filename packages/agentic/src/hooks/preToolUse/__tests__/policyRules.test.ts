import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { humanOnlyLabelsRule, prepushAndPrGateRule, zone1ApprovalGateRule } from '../policyRules.ts';

describe('preToolUse policyRules', () => {
  it('enforces prepushAndPrGateRule for --no-verify, unverified pushes, and raw PR create', () => {
    const noVerify = prepushAndPrGateRule.evaluate({
      event: { kind: 'shell', toolName: 'run_command', command: 'git push --no-verify' },
    });
    assert.equal(noVerify?.code, 'NO_VERIFY_FORBIDDEN');

    const unverified = prepushAndPrGateRule.evaluate({
      event: { kind: 'shell', toolName: 'run_command', command: 'git push origin feat/619-s1' },
    });
    assert.equal(unverified?.code, 'UNVERIFIED_VCS_PUSH');

    const verified = prepushAndPrGateRule.evaluate({
      verifiedTree: { exists: true, matchesActiveTree: true },
      event: { kind: 'shell', toolName: 'run_command', command: 'git push origin feat/619-s1' },
    });
    assert.equal(verified, null);

    const rawPr = prepushAndPrGateRule.evaluate({
      event: { kind: 'shell', toolName: 'run_command', command: 'gh pr create --title test' },
    });
    assert.equal(rawPr?.decision, 'warn');
    assert.equal(rawPr?.code, 'UNVALIDATED_PR_CREATE');
  });

  it('enforces zone1ApprovalGateRule and humanOnlyLabelsRule', () => {
    const merge = zone1ApprovalGateRule.evaluate({
      event: { kind: 'shell', toolName: 'run_command', command: 'gh pr merge 10 --squash' },
    });
    assert.equal(merge?.code, 'ZONE1_APPROVAL_REQUIRED');

    const pushMain = zone1ApprovalGateRule.evaluate({
      event: { kind: 'shell', toolName: 'run_command', command: 'git push origin main' },
    });
    assert.equal(pushMain?.code, 'ZONE1_APPROVAL_REQUIRED');

    const labelMutate = humanOnlyLabelsRule.evaluate({
      event: {
        kind: 'shell',
        toolName: 'run_command',
        command: 'gh pr edit 10 --add-label hotfix',
      },
    });
    assert.equal(labelMutate?.code, 'HUMAN_ONLY_LABEL_FORBIDDEN');

    const labelReadOnly = humanOnlyLabelsRule.evaluate({
      event: { kind: 'shell', toolName: 'run_command', command: 'gh pr list --label hotfix' },
    });
    assert.equal(labelReadOnly, null);
  });
});
