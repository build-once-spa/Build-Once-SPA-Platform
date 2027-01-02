import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildDelegationEnvelope } from '#agentic/subagents/delegationEnvelope';
import { buildHeadlessLaunchCommand, runHeadlessDelegation } from '#agentic/subagents/headlessLauncher';
import { validateSubagentsConfig } from '#agentic/subagents/subagentConfig';
import type { SubagentHarnessId } from '#agentic/subagents/types/config';

describe('subagents/headlessLauncher (#138 Slice 2)', () => {
  const validation = validateSubagentsConfig({
    verifier: {
      description: 'Runs unit tests and lint',
      taskClass: 'code-and-unit-test',
      skills: ['multi-repo-verify'],
    },
  });
  const spec = validation.subagents[0];
  assert.ok(spec);

  it('constructs deterministic headless commands for all 5 harnesses', () => {
    const harnesses: readonly SubagentHarnessId[] = [
      'opencode',
      'claude',
      'codex',
      'copilot',
      'agy',
    ];
    const expectedBins: Record<SubagentHarnessId, string> = {
      opencode: 'opencode',
      claude: 'claude',
      codex: 'codex',
      copilot: 'copilot',
      agy: 'agy',
    };

    for (const harness of harnesses) {
      const envelope = buildDelegationEnvelope({
        parentSessionId: 'p1',
        spec,
        harness,
        depth: 1,
        objective: 'Run checks',
        workspace: '/tmp/repo',
      });
      const cmd = buildHeadlessLaunchCommand({
        harness,
        spec,
        envelope,
        cwd: '/tmp/repo',
        modelId: 'test-model',
      });

      assert.equal(cmd.bin, expectedBins[harness]);
      assert.equal(cmd.cwd, '/tmp/repo');
      assert.equal(cmd.prompt.includes(`CONTEXT_ECHO: ${envelope.contextEchoDigest}`), true);
    }

    const opencodeCmd = buildHeadlessLaunchCommand({
      harness: 'opencode',
      spec,
      envelope: buildDelegationEnvelope({
        parentSessionId: 'p1',
        spec,
        harness: 'opencode',
        depth: 1,
        objective: 'Run',
        workspace: '/tmp/repo',
      }),
      cwd: '/tmp/repo',
    });
    assert.equal(opencodeCmd.args[0], 'run');

    const codexCmd = buildHeadlessLaunchCommand({
      harness: 'codex',
      spec,
      envelope: buildDelegationEnvelope({
        parentSessionId: 'p1',
        spec,
        harness: 'codex',
        depth: 1,
        objective: 'Run',
        workspace: '/tmp/repo',
      }),
      cwd: '/tmp/repo',
    });
    assert.equal(codexCmd.args[0], 'exec');
  });

  it('executes command through injectable executor', async () => {
    const envelope = buildDelegationEnvelope({
      parentSessionId: 'p1',
      spec,
      harness: 'copilot',
      depth: 1,
      objective: 'Run',
      workspace: '/tmp/repo',
    });
    const cmd = buildHeadlessLaunchCommand({
      harness: 'copilot',
      spec,
      envelope,
      cwd: '/tmp/repo',
    });
    const out = await runHeadlessDelegation(cmd, async (received) => ({
      exitCode: 0,
      stdout: `ran ${received.bin}`,
      stderr: '',
    }));
    assert.equal(out.exitCode, 0);
    assert.equal(out.stdout, 'ran copilot');
  });
});
