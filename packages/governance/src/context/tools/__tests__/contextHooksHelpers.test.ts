import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  extractHookScriptToken,
  isHookRecord,
  resolveHookPath,
  validateGitHooks,
} from '../contextHooksHelpers.ts';

describe('contextHooksHelpers', () => {
  it('extracts script tokens, resolves paths, and flags inactive or non-executable git hooks', () => {
    assert.equal(extractHookScriptToken('node ".githooks/check.mjs" --flag'), '.githooks/check.mjs');
    assert.equal(extractHookScriptToken('echo hello'), null);
    assert.equal(isHookRecord({ a: 1 }), true);
    assert.equal(resolveHookPath('/repo', '.githooks/a'), path.resolve('/repo', '.githooks/a'));

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-hooks-help-'));
    try {
      const hookFile = path.join(dir, 'pre-push');
      fs.writeFileSync(hookFile, '#!/bin/sh\n');
      fs.chmodSync(hookFile, 0o644);

      const sink = { checked: 0, problems: [] as string[] };
      validateGitHooks(dir, { hooksPath: '.githooks', files: ['pre-push', 'missing'] }, sink, {
        readGitHooksPath: () => '.git/hooks',
      });
      assert.ok(sink.problems.some((p) => p.includes('INACTIVE git hooksPath')));
      assert.ok(sink.problems.some((p) => p.includes('NOT EXECUTABLE git hook')));
      assert.ok(sink.problems.some((p) => p.includes('MISSING git hook')));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
