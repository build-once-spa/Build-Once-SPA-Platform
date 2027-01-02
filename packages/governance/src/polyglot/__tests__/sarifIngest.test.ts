import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { loadExternalSarifFiles, parseExternalSarif } from '../sarifIngest.ts';

describe('sarifIngest', () => {
  it('classifies SARIF error, warning, and note levels and normalizes file URIs', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-sarif-in-'));
    try {
      const sarifPath = path.join(dir, 'report.sarif');
      fs.writeFileSync(sarifPath, JSON.stringify({
        runs: [{
          tool: {
            driver: {
              name: 'ruff', rules: [{
                id: 'E501',
                shortDescription: { text: 'Line too long' },
                helpUri: 'https://example.test/E501',
              }]
            }
          },
          results: [
            {
              ruleId: 'E501',
              level: 'error',
              message: { text: 'Too long' },
              locations: [{ physicalLocation: { artifactLocation: { uri: `file://${path.join(dir, 'src/a.py')}` }, region: { startLine: 9 } } }],
            },
            {
              ruleId: 'W1',
              level: 'warning',
              message: { text: 'Warn' },
              locations: [{ physicalLocation: { artifactLocation: { uri: './src/b.py' } } }],
            },
            { ruleId: 'N1', level: 'note', message: { text: 'Info' } },
          ],
        }],
      }));

      const loaded = loadExternalSarifFiles(dir, ['report.sarif']);
      assert.equal(loaded.length, 3);
      assert.equal(loaded[0]?.tier, 'MUST');
      assert.equal(loaded[0]?.blocking, true);
      assert.equal(loaded[0]?.file, 'src/a.py');
      assert.equal(loaded[1]?.tier, 'SHOULD');
      assert.equal(loaded[2]?.tier, 'MAY');
      assert.equal(loaded[2]?.penalty, 0);

      const nonBlocking = parseExternalSarif({ runs: [{ results: [{ ruleId: 'X', level: 'error' }] }] }, { warnOnly: true });
      assert.equal(nonBlocking[0]?.blocking, false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('throws when a configured SARIF file does not exist', () => {
    assert.throws(() => loadExternalSarifFiles('/tmp', ['missing-file.sarif']), /External SARIF file not found/);
  });
});
