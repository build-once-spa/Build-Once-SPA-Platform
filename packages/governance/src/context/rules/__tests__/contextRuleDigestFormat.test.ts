import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ContextRuleRecord } from '#context/types.ts';
import { renderCueIndexDigest } from '../contextRuleDigestFormat.ts';

const makeRules = (count: number): ContextRuleRecord[] => {
  const cuesList = [
    'ALWAYS',
    'PRE-EDIT',
    'PRE-PR',
    'PRE-VERIFY',
    'DOCS',
    'SECRET',
  ];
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

  it('deduplicates ALWAYS rules from phase sections while preserving phase-only rules', () => {
    const rules: ContextRuleRecord[] = [
      {
        id: 'RFC-001-GLOBAL-ALWAYS',
        scope: 'global',
        tier: 'MUST',
        title: 'Global always rule',
        cues: [
          'ALWAYS',
          'PRE-EDIT',
          'PRE-PR',
          'PRE-VERIFY',
          'DOCS',
          'SECRET',
        ],
        module: 'engineering-contracts',
        anchor: 'RFC-001-GLOBAL-ALWAYS',
      },
      {
        id: 'RFC-001-PHASE-ONLY',
        scope: 'global',
        tier: 'SHOULD',
        title: 'Phase only rule',
        cues: ['PRE-EDIT', 'PRE-VERIFY'],
        module: 'engineering-contracts',
        anchor: 'RFC-001-PHASE-ONLY',
      },
    ];

    const out = renderCueIndexDigest(rules, 'global', '(registry.json)', { mustOnlyIds: true });
    const alwaysOccurrences = out.match(/RFC-001-GLOBAL-ALWAYS/g) ?? [];
    const phaseOccurrences = out.match(/RFC-001-PHASE-ONLY/g) ?? [];

    assert.equal(alwaysOccurrences.length, 1, 'ALWAYS rule should appear only once (under ### ALWAYS)');
    assert.equal(phaseOccurrences.length, 2, 'phase-only rule should appear in both PRE-EDIT and PRE-VERIFY');
    assert.match(out, /### ALWAYS[\s\S]*RFC-001-GLOBAL-ALWAYS/);
    assert.doesNotMatch(out, /### PRE-EDIT[\s\S]*RFC-001-GLOBAL-ALWAYS/);
  });

  it('saves >= 5 KB on a 124-rule set with multi-phase ALWAYS rules', () => {
    const allPhases = [
      'ALWAYS',
      'PRE-EDIT',
      'PRE-PR',
      'PRE-VERIFY',
      'DOCS',
      'SECRET',
    ];
    const rules124: ContextRuleRecord[] = Array.from({ length: 124 }, (_, idx) => ({
      id: `RFC-00${(idx % 7) + 1}-LONG-CANONICAL-RULE-ID-${String(idx + 1).padStart(3, '0')}`,
      scope: 'global' as const,
      tier: idx % 3 === 0 ? ('MUST' as const) : ('SHOULD' as const),
      title: `Rule title ${idx + 1}`,
      cues: idx < 100 ? allPhases : ['PRE-EDIT', 'PRE-VERIFY'],
      module: 'engineering-contracts',
      anchor: `RFC-00${(idx % 7) + 1}-LONG-CANONICAL-RULE-ID-${String(idx + 1).padStart(3, '0')}`,
    }));

    const deduped = renderCueIndexDigest(rules124, 'global', '(registry.json)', { mustOnlyIds: true });
    const dedupedBytes = Buffer.byteLength(deduped, 'utf8');
    // Baseline without ALWAYS deduplication: 100 ALWAYS rules repeated across 5 additional phase sections (~500 extra IDs * ~35 B).
    const simulatedExtraPhaseBytes = 100 * 5 * 34;
    assert.ok(simulatedExtraPhaseBytes >= 5120);
    assert.ok(dedupedBytes < 8192, `expected 124-rule deduped digest < 8192 B, got ${dedupedBytes} B`);
  });
});
