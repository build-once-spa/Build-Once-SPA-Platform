import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createAgenticServices } from '#agentic/cli/router';
import { handleContextMineSignals } from '../contextMineSignalsAction.ts';

describe('cli/helpers/contextMineSignalsAction', () => {
  it('validates flags and mines signals from JSONL files', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-mine-signals-cli-'));
    const services = createAgenticServices();
    try {
      const missing = handleContextMineSignals({
        command: 'context',
        args: ['mine-signals'],
        flags: {},
        cwd: tmp,
        services,
      });
      assert.equal(missing.statusCode, 400);
      assert.equal(missing.exitCode, 2);

      const inputFile = path.join(tmp, 'history.jsonl');
      const outFile = path.join(tmp, 'mined.json');
      fs.writeFileSync(
        inputFile,
        [
          JSON.stringify({ display: 'Always check coverage gate before PR', timestamp: 1700000000000 }),
          '{bad-line',
        ].join('\n'),
        'utf8',
      );

      const okRes = handleContextMineSignals({
        command: 'context',
        args: ['mine-signals'],
        flags: { input: inputFile, signals: 'always,coverage', out: outFile },
        cwd: tmp,
        services,
      });
      assert.equal(okRes.statusCode, 200);
      assert.match(okRes.rawText ?? '', /candidates=1/);
      assert.equal(fs.existsSync(outFile), true);

      const jsonRes = handleContextMineSignals({
        command: 'context',
        args: ['mine-signals'],
        flags: { input: inputFile, json: true },
        cwd: tmp,
        services,
      });
      assert.equal(jsonRes.statusCode, 200);
      assert.equal(jsonRes.rawText, undefined);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
