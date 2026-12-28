import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleCheckQuality, handleCoverageGate, handleLint } from '../governanceControllers.ts';

describe('governanceControllers', () => {
  const defaultCfg = async () => ({ config: DEFAULT_GOVERNANCE_CONFIG, sourcePath: null, sourceKind: 'default' as const });

  it('handles lint, coverage-gate, and check-quality with injected services', async () => {
    const lintFail = await handleLint({
      command: 'lint',
      flags: { compact: true },
      cwd: '.',
      services: createGovernanceServices({
        loadGovernanceConfig: defaultCfg,
        runRfcLint: async () => ({ ok: false, filesScanned: 1, violations: ['a.ts:1: bad'] }),
      }),
    });
    assert.equal(lintFail.statusCode, 422);
    assert.match(lintFail.rawText ?? '', /^FAIL lint:/);

    const covMissing = await handleCoverageGate({
      command: 'coverage-gate',
      flags: {},
      cwd: '.',
      services: createGovernanceServices({ loadGovernanceConfig: defaultCfg }),
    });
    assert.equal(covMissing.statusCode, 400);

    const qualOk = await handleCheckQuality({
      command: 'check-quality',
      flags: { compact: true },
      cwd: '.',
      services: createGovernanceServices({
        loadGovernanceConfig: defaultCfg,
        checkRepoQualityContract: async () => ({ ok: true, templatePath: 'PR.md', missingSections: [] }),
      }),
    });
    assert.equal(qualOk.ok, true);
    assert.match(qualOk.rawText ?? '', /^PASS check-quality:/);
  });
});
