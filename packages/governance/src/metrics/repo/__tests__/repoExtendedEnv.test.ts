import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { collectRepoExtendedEnv } from '../repoExtendedEnv.ts';
import type { RepoBundleSpaceMetrics } from '../repoMetricsModel.ts';

const emptyBundleSpace = (): RepoBundleSpaceMetrics => ({
  distDirs: [{
    path: 'dist-lib',
    fileCount: 2,
    rawBytes: 20480,
    gzipBytes: 10240,
  }],
  totalRawBytes: 20480,
  totalGzipBytes: 10240,
  totalDistFiles: 2,
  tarballs: [],
  totalTarballBytes: 0,
  totalTarballEntries: 0,
});

describe('repoExtendedEnv', () => {
  it('collects DX scripts, budgets, test health, and AI context', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ext-env-'));
    try {
      fs.writeFileSync(
        path.join(tmp, 'package.json'),
        JSON.stringify({
          scripts: {
            typecheck: 'tsc --noEmit',
            build: 'vite build',
            'bench:tv': 'node b.ts',
          }
        }),
      );
      fs.writeFileSync(path.join(tmp, 'AGENTS.md'), 'hello agents');
      fs.mkdirSync(path.join(tmp, '.ai'));

      const env = collectRepoExtendedEnv(
        tmp,
        [path.join(tmp, 'src', 'a.ts'), path.join(tmp, 'src', 'a.test.ts')],
        emptyBundleSpace(),
        [{
          command: 'npm test',
          ok: true,
          exitCode: 0,
          durationMs: 42,
        }],
      );

      assert.equal(env.dxLatency.availableScripts.typecheck, 'typecheck');
      assert.equal(env.dxLatency.totalDurationMs, 42);
      assert.equal(env.runtimeBudgets.hasBenchTvScript, true);
      assert.equal(env.runtimeBudgets.distLibGzipKb, 10);
      assert.equal(env.runtimeBudgets.distLibUnderSmartTvCap, true);
      assert.equal(env.testHealth.testFileCount, 1);
      assert.equal(env.aiContext.hasAiDir, true);
      assert.equal(env.aiContext.agentsMdBytes, 12);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
