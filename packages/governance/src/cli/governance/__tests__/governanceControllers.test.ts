import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { createGovernanceServices } from '#cli/core/router.ts';
import { handleCheckQuality, handleCoverageGate, handleLint } from '../governanceControllers.ts';

describe('governanceControllers', () => {
  const defaultCfg = async () => ({
    config: DEFAULT_GOVERNANCE_CONFIG,
    sourcePath: null,
    sourceKind: 'default' as const,
  });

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

    let capturedRegexCfg: unknown;
    await handleLint({
      command: 'lint',
      flags: { 'strict-all': 'warn' },
      cwd: '.',
      services: createGovernanceServices({
        loadGovernanceConfig: defaultCfg,
        runRfcLint: async (opts) => {
          capturedRegexCfg = opts.regexDiscipline;
          return { ok: true, filesScanned: 1, violations: [] };
        },
      }),
    });
    assert.deepEqual(capturedRegexCfg, {
      statefulMode: 'warn',
      repeatedMode: 'warn',
      allowedFiles: [],
    });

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
        checkRepoQualityContract: async () => ({
          ok: true,
          templatePath: 'PR.md',
          missingSections: [],
        }),
      }),
    });
    assert.equal(qualOk.ok, true);
    assert.match(qualOk.rawText ?? '', /^PASS check-quality:/);

    const fs = await import('node:fs');
    const os = await import('node:os');
    const path = await import('node:path');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-ctrl-parity-'));
    try {
      fs.mkdirSync(path.join(tmpDir, '.github', 'workflows'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'package.json'), JSON.stringify({ devDependencies: { '@build-once-spa/governance': '^0.49.0' } }));
      fs.writeFileSync(path.join(tmpDir, '.github', 'workflows', 'ci.yml'), 'name: CI\njobs:\n  gate:\n    steps:\n      - run: npx --yes @build-once-spa/governance@0.34.0 lint\n');
      const qualParityFail = await handleCheckQuality({
        command: 'check-quality',
        flags: { compact: true, root: tmpDir },
        cwd: tmpDir,
        services: createGovernanceServices({
          loadGovernanceConfig: defaultCfg,
          checkRepoQualityContract: async () => ({
            ok: true,
            templatePath: 'PR.md',
            missingSections: [],
          }),
        }),
      });
      assert.equal(qualParityFail.ok, false);
      assert.equal(qualParityFail.statusCode, 422);
      assert.match(qualParityFail.rawText ?? '', /STALE_GOV_CLI_PIN/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
