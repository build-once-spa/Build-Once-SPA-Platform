import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { attachExampleRemediations } from '../rfcExamplesRemediation.ts';
import type { RfcRuleSpec, RfcScoreFinding } from '#rfc/types/score.ts';

describe('attachExampleRemediations', () => {
  it('returns findings unchanged when no examplesRef is configured', async () => {
    const finding: RfcScoreFinding = {
      ruleId: 'RFC-001-TS-NO-ANY',
      rfc: 'RFC-001',
      section: '§10.4',
      tier: 'MUST',
      engine: 'ast',
      blocking: true,
      file: 'src/a.ts',
      line: 1,
      message: 'explicit any',
      why: 'Safety',
      fixSuggestion: 'Use unknown',
      docUrl: 'https://example.test',
      penalty: 15,
    };
    const rulesById = new Map<string, RfcRuleSpec>();
    const out = await attachExampleRemediations([finding], rulesById, { rootDir: process.cwd() });
    assert.deepEqual(out, [finding]);
  });
});
