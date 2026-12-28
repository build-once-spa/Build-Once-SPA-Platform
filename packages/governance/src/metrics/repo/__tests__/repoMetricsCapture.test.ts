import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { captureRepoMetrics } from '../repoMetricsCapture.ts';

describe('repoMetricsCapture', () => {
  it('captures deterministic metrics for both single-package and multi-package arbitrary repos', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rm-cap-'));
    try {
      const single = path.join(tmp, 'single-repo');
      fs.mkdirSync(path.join(single, 'src'), { recursive: true });
      fs.writeFileSync(path.join(single, 'package.json'), JSON.stringify({ name: 'single-app', type: 'module' }));
      fs.writeFileSync(path.join(single, 'src', 'main.ts'), 'export const run = () => 1;\n');

      const multi = path.join(tmp, 'multi-repo');
      fs.mkdirSync(path.join(multi, 'packages', 'a', 'src'), { recursive: true });
      fs.mkdirSync(path.join(multi, 'packages', 'b', 'src'), { recursive: true });
      fs.writeFileSync(path.join(multi, 'package.json'), JSON.stringify({ name: 'multi-ws', private: true }));
      fs.writeFileSync(path.join(multi, 'packages', 'a', 'package.json'), JSON.stringify({ name: '@m/a', exports: { '.': './src/index.ts' } }));
      fs.writeFileSync(path.join(multi, 'packages', 'a', 'src', 'index.ts'), 'export const a = 1;\n');
      fs.writeFileSync(path.join(multi, 'packages', 'b', 'package.json'), JSON.stringify({ name: '@m/b', dependencies: { '@m/a': '1.0.0' } }));
      fs.writeFileSync(path.join(multi, 'packages', 'b', 'src', 'index.ts'), "import { a } from '@m/a';\nexport const b = a + 1;\n");

      const report = await captureRepoMetrics({
        roots: [single, multi],
        now: () => new Date('2026-01-01T00:00:00.000Z'),
      });

      assert.equal(report.schemaVersion, '1.0');
      assert.equal(report.capturedAt, '2026-01-01T00:00:00.000Z');
      assert.equal(report.repos.length, 2);

      const s = report.repos[0];
      assert.equal(s?.repoName, 'single-app');
      assert.equal(s?.topology.workspacePackageCount, 0);
      assert.equal(s?.encapsulation.filesScanned, 1);

      const m = report.repos[1];
      assert.equal(m?.repoName, 'multi-ws');
      assert.equal(m?.topology.workspacePackageCount, 2);
      assert.equal(m?.topology.maxWaveDepth, 2);
      assert.equal(m?.topology.dependencyEdges, 1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
