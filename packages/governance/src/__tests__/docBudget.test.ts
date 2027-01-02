import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchGovernanceCli } from '../index.ts';

describe('check-doc-budget command', () => {
  it('should pass when matched Markdown files stay within budget and fail closed when one exceeds maxWords', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-doc-budget-'));
    try {
      fs.writeFileSync(path.join(dir, 'README.md'), 'one two three four\n', 'utf8');
      fs.mkdirSync(path.join(dir, 'docs'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'docs/guide.md'), 'alpha beta gamma\n', 'utf8');

      const passRes = await dispatchGovernanceCli([
        'check-doc-budget',
        '--root',
        dir,
        '--max-words',
        '5',
        '--compact',
      ], { cwd: dir });
      assert.equal(passRes.ok, true);
      assert.match(passRes.rawText ?? '', /PASS check-doc-budget: 2 file\(s\) <= 5 words/);

      fs.writeFileSync(path.join(dir, 'README.md'), 'one two three four five six\n', 'utf8');
      const failRes = await dispatchGovernanceCli([
        'check-doc-budget',
        '--root',
        dir,
        '--max-words',
        '5',
        '--compact',
      ], { cwd: dir });
      assert.equal(failRes.ok, false);
      assert.equal(failRes.statusCode, 422);
      assert.match(failRes.rawText ?? '', /README\.md \(6\/5\)/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
