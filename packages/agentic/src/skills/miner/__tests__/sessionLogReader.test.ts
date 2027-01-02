import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { readAgySessionEntries, readOpenCodeSessionEntries } from '../sessionLogReader.ts';

describe('skills/miner/sessionLogReader', () => {
  it('reads agy and OpenCode logs read-only while skipping protected settings and malformed JSON', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-session-reader-'));
    try {
      const agyDir = path.join(tmp, '.gemini', 'antigravity');
      const ocDir = path.join(tmp, '.config', 'opencode');
      fs.mkdirSync(path.join(agyDir, 'brain', 'sess-1'), { recursive: true });
      fs.mkdirSync(path.join(ocDir, 'sessions'), { recursive: true });

      fs.writeFileSync(path.join(agyDir, 'settings.json'), '{"secret":"do-not-read"}', 'utf8');
      fs.writeFileSync(path.join(ocDir, 'opencode.json'), '{"secret":"do-not-read"}', 'utf8');
      fs.writeFileSync(
        path.join(agyDir, 'history.jsonl'),
        [
          JSON.stringify({ display: 'Run gh pr checks --watch', timestamp: 1700000000000 }),
          '{malformed-json-line',
          JSON.stringify({ display: '   ' }),
        ].join('\n'),
        'utf8',
      );
      fs.writeFileSync(
        path.join(agyDir, 'brain', 'sess-1', 'transcript.jsonl'),
        JSON.stringify({
          role: 'assistant',
          text: 'Re-run waiting for status check',
          createdAt: '2026-12-28T00:00:00Z',
        }),
        'utf8',
      );
      fs.writeFileSync(
        path.join(ocDir, 'sessions', 's1.json'),
        JSON.stringify({ messages: [{ role: 'model', content: 'Check gh pr merge queue' }] }),
        'utf8',
      );
      fs.writeFileSync(path.join(ocDir, 'sessions', 'broken.json'), '{bad', 'utf8');

      const agyRes = readAgySessionEntries(agyDir);
      assert.equal(agyRes.skippedProtectedFiles, 1);
      assert.equal(agyRes.entries.length, 2);
      assert.equal(agyRes.entries[0]?.source, 'agy');

      const ocRes = readOpenCodeSessionEntries(ocDir);
      assert.equal(ocRes.skippedProtectedFiles, 1);
      assert.equal(ocRes.entries.length, 1);
      assert.equal(ocRes.entries[0]?.role, 'assistant');

      assert.deepEqual(readAgySessionEntries(path.join(tmp, 'missing')), { entries: [], skippedProtectedFiles: 0 });
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
