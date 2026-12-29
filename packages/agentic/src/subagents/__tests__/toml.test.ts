import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseSimpleToml, serializeCodexAgentToml } from '../toml.ts';

describe('subagents/toml (#138)', () => {
  it('round-trips escaped quotes, backslashes, and multiline developer instructions', () => {
    const toml = serializeCodexAgentToml({
      name: 'verifier',
      description: 'Checks "strict" \\ paths',
      developer_instructions: 'Line 1\nLine 2 with "quotes" and """triple"""',
    });

    const parsed = parseSimpleToml(toml);
    assert.equal(parsed['name'], 'verifier');
    assert.equal(parsed['description'], 'Checks "strict" \\ paths');
    assert.ok(parsed['developer_instructions']?.includes('Line 1\nLine 2'));
    assert.throws(() => parseSimpleToml('broken = """unterminated'), /Unterminated/);
  });
});
