import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  collectFailedLogs,
  compactFailedLog,
  extractMetadataHints,
  parseChecks,
} from '../watchDiagnostics.ts';

describe('agentic watch watchDiagnostics', () => {
  it('strips ANSI escapes, parses gh JSON checks, extracts metadata hints, and collects run logs', async () => {
    assert.equal(compactFailedLog('\u001b[31mError  line\u001b[0m\n\nSecond line', 1, 20), 'Second line');
    assert.equal(parseChecks('not-json').length, 0);
    assert.equal(parseChecks('[{"name":"lint","bucket":"pass"}]').length, 1);
    assert.match(extractMetadataHints('ok\nMissing required ticket label'), /Missing required ticket label/);

    const logs = await collectFailedLogs(
      async () => ({ exitCode: 0, stdout: 'step failed log', stderr: '' }),
      [{ name: 'build', bucket: 'fail', link: 'https://github.com/o/r/actions/runs/12345/job/1' }],
      'watch-out',
      'watch-err',
    );
    assert.equal(logs, 'step failed log');
  });
});
