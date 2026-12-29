import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ContextRuleRecord } from '#context/types.ts';
import { renderCueIndexDigest } from '../contextRuleDigestFormat.ts';

const makeRules = (count: number): ContextRuleRecord[] => {
  const cuesList = ['ALWAYS', 'PRE-EDIT', 'PRE-PR', 'PRE-VERIFY', 'DOCS', 'SECRET'];
  return Array.from({ length: count }, (_, idx) => ({
    id: `RFC-00${(idx % 7) + 1}-RULE-${String(idx + 1).padStart(3, '0')}`,
    scope: 'global' as const,
    tier: idx % 3 === 0 ? ('MUST' as const) : ('SHOULD' as const),
    title: `Rule title number ${idx + 1} enforcing deterministic platform invariants across modules`,
    cues: [cuesList[idx % cuesList.length]!, cuesList[(idx + 1) % cuesList.length]!],
    module: 'engineering-contracts',
    anchor: `RFC-00${(idx % 7) + 1}-RULE-${String(idx + 1).padStart(3, '0')}`,
  }));
};

describe('renderCueIndexDigest', () => {
  it('groups MUST and SHOULD rules by cue and fits 110+ rules well under 16,384 B', () => {
    const rules = makeRules(110);
    const out = renderCueIndexDigest(rules, 'global', '(registry.json)', { mustOnlyIds: true });
    const bytes = Buffer.byteLength(out, 'utf8');

    assert.ok(bytes <= 16384, `expected <= 16384 B, got ${bytes} B`);
    assert.ok(bytes <= 6500, `expected compact cue-index <= 6500 B, got ${bytes} B`);
    assert.match(out, /### ALWAYS/);
    assert.match(out, /\*\*MUST:\*\*/);
    assert.match(out, /\*\*SHOULD:\*\*/);
  });

  it('auto-compacts to fit maxBytes when full titles exceed budget', () => {
    const rules = makeRules(110);
    const out = renderCueIndexDigest(rules, 'global', '(registry.json)', { maxBytes: 8192 });
    assert.ok(Buffer.byteLength(out, 'utf8') <= 8192);
  });
});
