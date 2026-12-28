import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { mineSignalsFromJsonl } from '../signalMiner.ts';

describe('provenance/signalMiner', () => {
  it('mines injectable signals from JSONL, tolerates malformed rows, redacts PII, and writes output', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-signal-miner-'));
    try {
      const inputPath = path.join(tmp, 'history.jsonl');
      const outputPath = path.join(tmp, 'out', 'signals.json');
      const fakeToken = ['ghp', 'fixtureToken99999999999999'].join('_');
      const fakePath = ['/Us', 'ers/dev/repo'].join('');

      fs.writeFileSync(
        inputPath,
        [
          JSON.stringify({ display: `Always validate ${fakeToken} at ${fakePath}`, timestamp: 1700000000000 }),
          '{malformed-json',
          '"not-an-object"',
          JSON.stringify({ text: 'Just an ordinary task message', timestamp: 1700000001000 }),
          JSON.stringify({ prompt: 'Require strict-check gate before merge', createdAt: '2026-12-28T01:00:00Z' }),
        ].join('\n'),
        'utf8',
      );

      const report = mineSignalsFromJsonl({
        inputPath,
        outputPath,
        signals: ['always', 'strict-check'],
      });

      assert.equal(report.schemaVersion, '1.0');
      assert.equal(report.scannedRows, 3);
      assert.equal(report.skippedInvalidRows, 2);
      assert.equal(report.candidateCount, 2);
      assert.deepEqual(report.candidates[0]?.matchedSignals, ['always']);
      assert.equal(report.candidates[0]?.text.includes('[REDACTED_TOKEN]'), true);
      assert.equal(report.candidates[0]?.text.includes('[REDACTED_PATH]'), true);
      assert.doesNotMatch(report.candidates[0]?.text ?? '', new RegExp(fakeToken));
      assert.equal(report.candidates[1]?.date, '2026-12-28');
      assert.equal(fs.existsSync(outputPath), true);

      assert.throws(() => mineSignalsFromJsonl({}), /Specify inputPath or rawJsonl/);
      assert.throws(() => mineSignalsFromJsonl({ rawJsonl: '', signals: [] }), /at least one non-empty signal/);
      assert.throws(() => mineSignalsFromJsonl({ inputPath: path.join(tmp, 'missing.jsonl') }), /does not exist/);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
