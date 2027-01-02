import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { formatEvalText, loadRegisteredRuleIds, parseEvalCliFlags } from '../evalHelpers.ts';

describe('evalHelpers', () => {
  it('parses flags, loads registry rule IDs, and formats compact text', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-eval-help-'));
    try {
      const regPath = path.join(dir, 'registry.json');
      fs.writeFileSync(regPath, JSON.stringify({ rules: [{ id: 'CUSTOM-1', anchor: 'CUSTOM-ANCHOR-1' }] }), 'utf8');

      const parsed = parseEvalCliFlags({
        harness: 'codex',
        'global-budget': '1024',
        threshold: '0.8',
      });
      assert.equal(parsed.harness, 'codex');
      assert.equal(parsed.globalBudgetBytes, 1024);
      assert.equal(parsed.threshold, 0.8);
      assert.throws(() => parseEvalCliFlags({ harness: 'invalid' }));
      assert.deepEqual(
        loadRegisteredRuleIds(dir, { 'registered-rules': 'EXTRA-1', registry: regPath }),
        ['EXTRA-1', 'CUSTOM-1', 'CUSTOM-ANCHOR-1'],
      );

      const text = formatEvalText({ schemaVersion: '1.0', ok: true, results: [] }, undefined, true);
      assert.equal(text, 'EVAL load-matrix PASS harnesses=0/0');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
