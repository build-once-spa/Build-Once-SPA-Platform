import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '#agentic/cli/router';

describe('agentic cli worklogCheckController (#282)', () => {
  it('validates markdown and jsonl files in strict and adaptive modes with --json and --compact', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-worklog-cli-'));
    try {
      const badHeredoc = path.join(dir, 'heredoc.md');
      fs.writeFileSync(badHeredoc, "**Running:** python3 - <<'PY'\n**Why:** Test\n**Next:** Done\n", 'utf8');

      const failRes = await dispatchAgenticCli(
        ['worklog-check', '--file', badHeredoc, '--require-prelude', '--compact'],
        { cwd: dir },
      );
      assert.equal(failRes.statusCode, 422);
      assert.equal(failRes.exitCode, 1);
      assert.match(failRes.rawText ?? '', /WORKLOG FAIL mode=strict/);
      assert.match(failRes.rawText ?? '', /INLINE_HEREDOC_IN_RUNNING/);

      const shortRes = await dispatchAgenticCli(
        [
          'worklog-check',
          '--text',
          'All checks passed.',
          '--mode',
          'adaptive',
          '--require-checkpoint',
          '--json',
        ],
        { cwd: dir },
      );
      assert.equal(shortRes.statusCode, 200);
      assert.equal(shortRes.rawText, undefined);

      const jsonlPath = path.join(dir, 'transcript.jsonl');
      fs.writeFileSync(
        jsonlPath,
        `${JSON.stringify({ role: 'assistant', outputMarkdown: '---\n### Checkpoint #1\n**Running:** [run.py](file:///tmp/run.py)\n**Why:** Check\n**Result/evidence:** Ok\n**Next:** Done\n---' })}\n`,
        'utf8',
      );
      const jsonlRes = await dispatchAgenticCli(
        ['worklog-check', '--file', jsonlPath, '--require-checkpoint', '--compact'],
        { cwd: dir },
      );
      assert.equal(jsonlRes.statusCode, 200);
      assert.match(jsonlRes.rawText ?? '', /WORKLOG PASS mode=strict violations=0/);

      const badMode = await dispatchAgenticCli([
        'worklog-check',
        '--text',
        'hi',
        '--mode',
        'bogus',
      ], { cwd: dir });
      assert.equal(badMode.statusCode, 400);
      assert.equal(badMode.exitCode, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
