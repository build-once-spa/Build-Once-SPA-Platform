import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import { detectOverlapClusters, loadWaiverHotspots } from '#auditRules/overlapAnalyzer.ts';
import type { RfcRuleSpec } from '#rfc/types/score.ts';

const tempDirs: string[] = [];

const makeRule = (overrides: Partial<RfcRuleSpec> & { id: string }): RfcRuleSpec => ({
  rfc: 'RFC-001',
  section: '§1.1',
  title: `Rule ${overrides.id}`,
  docUrl: 'https://example.com/rfc-001',
  tier: 'MUST',
  weight: 10,
  appliesTo: ['**/*.ts'],
  engine: 'ast',
  why: 'Maintain deterministic code quality.',
  fixSuggestion: 'Refactor to comply.',
  examplesRef: `examples/${overrides.id}.md`,
  ...overrides,
});

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('overlapAnalyzer', () => {
  it('detects subsumed SHOULD+MUST pairs and waiver hotspots', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-waivers-'));
    tempDirs.push(dir);
    const waiversPath = path.join(dir, 'waivers.json');
    fs.writeFileSync(
      waiversPath,
      JSON.stringify({
        waivers: [
          { ruleId: 'RFC-001-STRICT-BARREL-MUST', reason: 'Legacy adapter' },
          { ruleId: 'RFC-001-STRICT-BARREL-MUST', reason: 'Generated barrel' },
        ],
      }),
      'utf8',
    );

    const rules = [
      makeRule({
        id: 'RFC-001-STRICT-BARREL-MUST',
        tier: 'MUST',
        title: 'Forbid internal barrel exports across packages',
        why: 'Internal barrel exports break tree-shaking.',
      }),
      makeRule({
        id: 'RFC-001-PREFER-SUBPATH-SHOULD',
        tier: 'SHOULD',
        title: 'Avoid internal barrel exports in favor of subpath imports',
        why: 'Internal barrel exports hinder modularity.',
      }),
    ];

    const hotspots = loadWaiverHotspots(waiversPath);
    assert.equal(hotspots.length, 1);
    assert.equal(hotspots[0]?.waiverCount, 2);

    const clusters = detectOverlapClusters(rules, hotspots);
    assert.ok(clusters.some((c) => c.kind === 'subsumed-should-must'));
    assert.ok(clusters.some((c) => c.kind === 'waiver-hotspot'));
  });
});
