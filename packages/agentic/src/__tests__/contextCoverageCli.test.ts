import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '../index.ts';

function tempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-coverage-cli-'));
}

function write(dir: string, rel: string, content: string): void {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), content);
}

function writeConfig(dir: string, config: unknown): void {
  write(dir, 'build-once-spa.config.json', JSON.stringify(config));
}

function makeRepo(config?: unknown): string {
  const dir = tempDir();
  write(dir, 'docs/rules.md', 'Shared Rule Alpha lives in docs.\n');
  write(dir, 'archive/a.md', '- **Shared Rule Alpha** detail\n');
  writeConfig(
    dir,
    config ?? {
      aiContext: {
        coverage: {
          sourceDirs: ['docs'],
          archives: [{ name: 'a', file: 'archive/a.md' }],
        },
      },
    },
  );
  return dir;
}

describe('agentic context check-coverage CLI', () => {
  it('should pass clean coverage, fail with findings, and return exit 2 for missing/empty config', async () => {
    const clean = makeRepo();
    const failing = makeRepo({
      aiContext: {
        coverage: {
          sourceDirs: ['docs'],
          archives: [{ name: 'a', file: 'archive/a.md' }, { name: 'missing', file: 'archive/missing.md' }],
        },
      },
    });
    const missing = makeRepo({ aiContext: {} });
    const empty = makeRepo({ aiContext: { coverage: { sourceDirs: [], archives: [] } } });
    try {
      const passed = await dispatchAgenticCli(['context', 'check-coverage'], { cwd: clean });
      assert.equal(passed.ok, true);
      assert.match(passed.rawText ?? '', /coverage: 1 items checked, missing=0/);

      const failed = await dispatchAgenticCli(['context', 'check-coverage'], { cwd: failing });
      assert.equal(failed.ok, false);
      assert.equal(failed.exitCode, 1);
      assert.match(failed.rawText ?? '', /MISSING archive file archive\/missing\.md/);
      assert.equal((failed.body.data as { missing: number }).missing, 1);

      const missingResult = await dispatchAgenticCli(['context', 'check-coverage'], { cwd: missing });
      assert.equal(missingResult.ok, false);
      assert.equal(missingResult.exitCode, 2);

      const emptyResult = await dispatchAgenticCli(['context', 'check-coverage'], { cwd: empty });
      assert.equal(emptyResult.ok, false);
      assert.equal(emptyResult.exitCode, 2);

      const json = await dispatchAgenticCli(['context', 'check-coverage', '--json'], { cwd: clean });
      assert.equal(json.ok, true);
      assert.equal(json.rawText, undefined);
      assert.equal((json.body.data as { ok: boolean }).ok, true);
    } finally {
      for (const dir of [
        clean,
        failing,
        missing,
        empty,
      ]) fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
