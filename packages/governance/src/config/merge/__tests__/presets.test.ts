import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { GOVERNANCE_PRESETS, GOVERNANCE_PRESET_NAMES, mergeGovernanceConfig } from '../presets.ts';

describe('GOVERNANCE_PRESETS', () => {
  it('merges org-recommended with personal-preference rules disabled and author-strict with org defaults', () => {
    assert.ok(GOVERNANCE_PRESET_NAMES.includes('org-recommended'));
    assert.ok(GOVERNANCE_PRESET_NAMES.includes('author-strict'));

    const orgMerged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, GOVERNANCE_PRESETS['org-recommended']);
    assert.equal(orgMerged.lint.functions.mode, 'off');
    assert.equal(orgMerged.lint.placement.genericBuckets, false);
    assert.equal(orgMerged.lint.structure.directoryLandingReadmes.mode, 'off');
    assert.equal(orgMerged.lint.structure.spaSrcTopology.mode, 'off');

    const authorMerged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, GOVERNANCE_PRESETS['author-strict']);
    assert.equal(authorMerged.lint.functions.mode, 'enforce');
    assert.equal(authorMerged.lint.placement.genericBuckets, true);
    assert.equal(authorMerged.rfcScore.rfcRepo, 'bbcawodu/engineering-rfcs');
  });
});
