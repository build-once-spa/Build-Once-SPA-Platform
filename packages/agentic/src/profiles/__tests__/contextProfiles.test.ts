import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ContextSources } from '#agentic/context/types';
import {
  evaluateAllContextProfiles,
  evaluateContextProfile,
  formatContextProfilesReport,
  resolveContextProfileSpec,
} from '../contextProfiles.ts';

const mockSources: ContextSources = {
  core: '',
  modules: [
    { name: 'code-and-ts-style', description: 'style', body: 'a'.repeat(400) },
    { name: 'cloud-ci-and-delivery', description: 'cloud', body: 'b'.repeat(400) },
  ],
  environment: [{ text: 'Node 24', verifiedAt: '2026-12-01' }],
};

describe('agentic profiles contextProfiles', () => {
  it('selects task-relevant modules, applies overrides, and formats budget report', () => {
    const spec = resolveContextProfileSpec('docs-only', { 'docs-only': { maxActiveBytes: 9999 } });
    assert.equal(spec.maxActiveBytes, 9999);

    const evaluated = evaluateContextProfile('code-and-unit-test', mockSources, 1000);
    assert.deepEqual(evaluated.selectedModules, ['code-and-ts-style']);
    assert.deepEqual(evaluated.omittedModules, ['cloud-ci-and-delivery']);
    assert.equal(evaluated.withinBudget, true);

    const all = evaluateAllContextProfiles(mockSources, 1000);
    assert.equal(all.length, 6);
    assert.match(formatContextProfilesReport(all), /Focused context profiles/);
  });
});
