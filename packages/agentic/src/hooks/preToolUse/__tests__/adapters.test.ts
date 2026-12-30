import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BUILTIN_HARNESS_DESCRIPTORS } from '#agentic/harnessConfig/adapters';
import { DEFAULT_PRE_TOOL_USE_REGISTRY } from '../adapters.ts';
import { evaluatePreToolUse } from '../engine.ts';

const VALID_CHECKPOINT = '**Running:** Check adapter\n**Why:** Verify parity\n**Next:** Return decision';

describe('PreToolUseHarnessAdapter registry', () => {
  it('registers all 8 BUILTIN_HARNESS_DESCRIPTORS with explicit hookProtocol', () => {
    const adapters = DEFAULT_PRE_TOOL_USE_REGISTRY.list();
    assert.equal(adapters.length, 8);
    assert.equal(adapters.length, BUILTIN_HARNESS_DESCRIPTORS.length);

    for (const descriptor of BUILTIN_HARNESS_DESCRIPTORS) {
      const adapter = DEFAULT_PRE_TOOL_USE_REGISTRY.get(descriptor.id);
      assert.ok(adapter, `missing PreToolUse adapter for ${descriptor.id}`);
      assert.ok(['stdin-json', 'opencode-plugin', 'cli-wrapper'].includes(adapter.hookProtocol));
    }

    assert.equal(DEFAULT_PRE_TOOL_USE_REGISTRY.get('opencode')?.hookProtocol, 'opencode-plugin');
    assert.equal(DEFAULT_PRE_TOOL_USE_REGISTRY.get('codex')?.hookProtocol, 'cli-wrapper');
    assert.equal(DEFAULT_PRE_TOOL_USE_REGISTRY.get('agy')?.hookProtocol, 'stdin-json');
  });

  it('enforces isProtectedPath() across protected and unprotected harnesses', () => {
    const agy = DEFAULT_PRE_TOOL_USE_REGISTRY.get('agy');
    const geminiCli = DEFAULT_PRE_TOOL_USE_REGISTRY.get('gemini-cli');
    const opencode = DEFAULT_PRE_TOOL_USE_REGISTRY.get('opencode');
    assert.ok(agy && geminiCli && opencode);

    assert.equal(agy.isProtectedPath('/home/user/.gemini/antigravity-cli/settings.json'), true);
    assert.equal(geminiCli.isProtectedPath('/home/user/.gemini/config/config.json'), true);
    assert.equal(opencode.isProtectedPath('/home/user/.config/opencode/opencode.json'), false);
    assert.equal(opencode.isProtectedPath('/home/user/.gemini/antigravity-cli/settings.json'), true);
  });

  it('parses raw harness payloads and formats allow/deny decisions per protocol', () => {
    const claude = DEFAULT_PRE_TOOL_USE_REGISTRY.get('claude-code');
    const opencode = DEFAULT_PRE_TOOL_USE_REGISTRY.get('opencode');
    assert.ok(claude && opencode);

    const parsed = claude.parsePayload({
      tool_name: 'Bash',
      tool_input: { command: 'gh pr merge 42' },
      last_assistant_message: VALID_CHECKPOINT,
    });
    assert.ok(parsed);
    const denied = evaluatePreToolUse(parsed);
    assert.equal(denied.decision, 'deny');
    assert.deepEqual(claude.formatDecision(denied), {
      decision: 'deny',
      code: 'ZONE1_APPROVAL_REQUIRED',
      reason: denied.reason,
      ruleId: 'zone1-approval-gate',
    });

    const allowedParsed = opencode.parsePayload(
      JSON.stringify({
        toolCall: { name: 'write_file', args: { TargetFile: '/tmp/safe.txt' } },
        assistantText: VALID_CHECKPOINT,
      }),
    );
    assert.ok(allowedParsed);
    const allowed = evaluatePreToolUse(allowedParsed);
    assert.deepEqual(opencode.formatDecision(allowed), { allow: true, warnings: [] });
    assert.equal(claude.parsePayload('not-json'), null);
  });
});
