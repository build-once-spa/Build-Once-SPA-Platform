import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '../index.ts';

function tempDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-hooks-cli-'));
}

function write(dir: string, rel: string, content: string, mode?: number): void {
  fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
  fs.writeFileSync(path.join(dir, rel), content, mode === undefined ? undefined : { mode });
}

function writeConfig(dir: string, config: unknown): void {
  write(dir, 'build-once-spa.config.json', JSON.stringify(config));
}

function makeRepo(config?: unknown): string {
  const dir = tempDir();
  write(dir, '.githooks/pre-push', '#!/bin/sh\nexit 0\n', 0o755);
  write(dir, 'hooks/demo.ts', 'export const demo = 1;\n');
  write(
    dir,
    'hooks/hooks.json',
    JSON.stringify({ demo: { PreToolUse: [{ matcher: 'run_command', hooks: [{ type: 'command', command: 'node ./hooks/demo.ts' }] }] } }),
  );
  execFileSync('git', ['init', '-q'], { cwd: dir });
  execFileSync('git', ['config', 'core.hooksPath', '.githooks'], { cwd: dir });
  writeConfig(
    dir,
    config ?? {
      aiContext: {
        hooks: {
          git: { hooksPath: '.githooks', files: ['.githooks/pre-push'] },
          agents: [
            {
              harness: 'opencode',
              specFile: 'hooks/hooks.json',
              expectedNames: ['demo'],
              requiredMatcher: 'run_command',
              requiredType: 'command',
              scriptPaths: { demo: 'hooks/demo.ts' },
            },
          ],
        },
      },
    },
  );
  return dir;
}

describe('agentic context check-hooks CLI', () => {
  it('should pass valid git/agent hooks, fail on missing script, and return exit 2 for missing/empty config', async () => {
    const clean = makeRepo();
    const broken = makeRepo();
    fs.rmSync(path.join(broken, 'hooks/demo.ts'));
    const missing = makeRepo({ aiContext: {} });
    const empty = makeRepo({ aiContext: { hooks: { agents: [] } } });
    try {
      const passed = await dispatchAgenticCli(['context', 'check-hooks'], { cwd: clean });
      assert.equal(passed.ok, true);
      assert.match(passed.rawText ?? '', /hooks: \d+ checks, problems=0/);

      const failed = await dispatchAgenticCli(['context', 'check-hooks'], { cwd: broken });
      assert.equal(failed.ok, false);
      assert.equal(failed.exitCode, 1);
      assert.match(failed.rawText ?? '', /MISSING hook script opencode\/demo/);

      const missingResult = await dispatchAgenticCli(['context', 'check-hooks'], { cwd: missing });
      assert.equal(missingResult.ok, false);
      assert.equal(missingResult.exitCode, 2);

      const emptyResult = await dispatchAgenticCli(['context', 'check-hooks'], { cwd: empty });
      assert.equal(emptyResult.ok, false);
      assert.equal(emptyResult.exitCode, 2);

      const json = await dispatchAgenticCli(['context', 'check-hooks', '--json'], { cwd: clean });
      assert.equal(json.ok, true);
      assert.equal(json.rawText, undefined);
      assert.equal((json.body.data as { ok: boolean }).ok, true);
    } finally {
      for (const dir of [
        clean,
        broken,
        missing,
        empty,
      ]) fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
