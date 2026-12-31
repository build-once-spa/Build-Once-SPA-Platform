import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { GOVERNANCE_PRESETS, GOVERNANCE_PRESET_NAMES, mergeGovernanceConfig } from '../presets.ts';

describe('GovernancePresetName <-> GOVERNANCE_PRESETS expansion parity', () => {
  it('covers every GovernancePresetName and expands cleanly via mergeGovernanceConfig', () => {
    const matrixKeys = Object.keys(GOVERNANCE_PRESETS).sort();
    const declaredKeys = [...GOVERNANCE_PRESET_NAMES].sort();
    assert.deepEqual(matrixKeys, declaredKeys);

    for (const name of GOVERNANCE_PRESET_NAMES) {
      const preset = GOVERNANCE_PRESETS[name];
      assert.ok(Object.keys(preset).length > 0, `Preset "${name}" must declare at least one config section.`);
      const merged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, preset);
      assert.ok(merged.lint);
      assert.ok(merged.coverage);
      assert.ok(merged.prPolicy);
    }

    const brownfieldMerged = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, GOVERNANCE_PRESETS.brownfield);
    assert.equal(brownfieldMerged.lint.placement.genericBuckets, false);
    assert.equal(brownfieldMerged.lint.structure.directoryLandingReadmes.mode, 'off');
    assert.equal(brownfieldMerged.lint.structure.spaSrcTopology.mode, 'off');
  });
});
