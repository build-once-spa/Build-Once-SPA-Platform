import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { DEFAULT_STRUCTURE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkWorkflowStageDag } from '../workflowDagCheck.ts';

describe('checkWorkflowStageDag', () => {
  it('flags deploy/publish jobs missing needs: or advancing on unsafe always()', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-wf-dag-'));
    try {
      const wfDir = path.join(dir, '.github/workflows');
      fs.mkdirSync(wfDir, { recursive: true });
      fs.writeFileSync(path.join(wfDir, 'ci.yml'), [
        'jobs:',
        '  build-and-verify:',
        '    runs-on: ubuntu-latest',
        '  deploy-prod:',
        '    if: ${{ always() }}',
        '    runs-on: ubuntu-latest',
      ].join('\n'));

      const hits = checkWorkflowStageDag(dir, new Set(), DEFAULT_STRUCTURE_CONFIG);
      assert.equal(hits.length, 2);
      assert.ok(hits.some((h) => h.includes('must declare needs:')));
      assert.ok(hits.some((h) => h.includes('must fail closed')));

      fs.writeFileSync(path.join(wfDir, 'ci.yml'), [
        'jobs:',
        '  build-and-verify:',
        '    runs-on: ubuntu-latest',
        '  deploy-prod:',
        '    needs: build-and-verify',
        "    if: ${{ needs.build-and-verify.result == 'success' }}",
        '    runs-on: ubuntu-latest',
      ].join('\n'));
      assert.deepEqual(checkWorkflowStageDag(dir, new Set(), DEFAULT_STRUCTURE_CONFIG), []);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
