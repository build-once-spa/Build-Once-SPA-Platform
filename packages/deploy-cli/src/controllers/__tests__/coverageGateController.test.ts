import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createServices } from '#deploy-cli/services/createServices';
import { coverageGateController } from '../coverageGateController.ts';

describe('deploy-cli controllers coverageGateController', () => {
  it('requires --tests and maps runCoverageGate pass/fail to 200/422', async () => {
    const baseDeps = await createServices({
      runCoverageGate: () => ({
        ok: true,
        testFiles: 2,
        totals: { linesPct: 90, branchesPct: 85, funcsPct: 92 },
        thresholds: { lines: 80, branches: 0, functions: 0 },
        failures: [],
      }),
    });
    const missing = await coverageGateController({
      command: 'coverage-gate',
      flags: {},
      cwd: process.cwd(),
      dependencies: baseDeps,
    });
    assert.equal(missing.statusCode, 400);

    const pass = await coverageGateController({
      command: 'coverage-gate',
      flags: { tests: 'a.test.ts,b.test.ts', 'min-lines': '80' },
      cwd: process.cwd(),
      dependencies: baseDeps,
    });
    assert.equal(pass.statusCode, 200);

    const failDeps = await createServices({
      runCoverageGate: () => ({
        ok: false,
        testFiles: 1,
        totals: { linesPct: 50, branchesPct: 50, funcsPct: 50 },
        thresholds: { lines: 80, branches: 0, functions: 0 },
        failures: ['lines < 80'],
      }),
    });
    const fail = await coverageGateController({
      command: 'coverage-gate',
      flags: { tests: 'a.test.ts' },
      cwd: process.cwd(),
      dependencies: failDeps,
    });
    assert.equal(fail.statusCode, 422);
  });
});
