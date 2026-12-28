import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { captureRepoMetrics, diffRepoMetrics, formatDiffReportMarkdown } from '../metrics/index.ts';

describe('agentic metrics subpath', () => {
  it('re-exports repo-agnostic capture, diff, and markdown formatter from governance/metrics', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ag-sub-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'sub-demo', type: 'module' }));
      fs.writeFileSync(path.join(dir, 'src', 'index.ts'), 'export const v = () => 42;\n');

      const before = await captureRepoMetrics({ roots: [dir] });
      const after = await captureRepoMetrics({ roots: [dir] });
      const diff = diffRepoMetrics(before, after);
      const md = formatDiffReportMarkdown(diff);

      assert.equal(diff.entries.length, 1);
      assert.match(md, /sub-demo/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
