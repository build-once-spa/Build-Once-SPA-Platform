import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { readRawSubagentsConfig } from '../readSubagentConfig.ts';

describe('subagents/readSubagentConfig (#138)', () => {
  it('reads subagents and delegation from JSON config and returns empty when missing', async () => {
    assert.deepEqual(await readRawSubagentsConfig(null), {});
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rsub-'));
    try {
      const cfgPath = path.join(tmp, 'build-once-spa.config.json');
      fs.writeFileSync(cfgPath, JSON.stringify({
        subagents: { auditor: { description: 'Audit', taskClass: 'read-only-audit' } },
        delegation: { maxDepth: 1, maxParallel: 2, adapters: ['agy', 'codex'] },
      }), 'utf8');

      const parsed = await readRawSubagentsConfig(cfgPath);
      assert.equal(parsed.subagents?.['auditor']?.taskClass, 'read-only-audit');
      assert.deepEqual(parsed.delegation?.adapters, ['agy', 'codex']);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
