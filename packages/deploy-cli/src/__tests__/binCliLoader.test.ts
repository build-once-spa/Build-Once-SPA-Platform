import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

const REPO_ROOT = path.resolve(import.meta.dirname, '../../../../');
const CLI_PACKAGES = [
  'agentic',
  'create-app',
  'deploy-cli',
  'governance',
  'npm-publisher',
] as const;

describe('bin/cli.mjs dist fallback error preservation', () => {
  it('preserves and surfaces distErr and its code when src/index.ts is absent', () => {
    for (const pkg of CLI_PACKAGES) {
      const tempPkgDir = fs.mkdtempSync(path.join(os.tmpdir(), `bosp-bin-${pkg}-`));
      try {
        const binDir = path.join(tempPkgDir, 'bin');
        const distDir = path.join(tempPkgDir, 'dist');
        fs.mkdirSync(binDir, { recursive: true });
        fs.mkdirSync(distDir, { recursive: true });
        fs.writeFileSync(path.join(tempPkgDir, 'package.json'), '{"type":"module"}\n', 'utf8');

        const sourceBin = path.join(REPO_ROOT, 'packages', pkg, 'bin', 'cli.mjs');
        const targetBin = path.join(binDir, 'cli.mjs');
        fs.copyFileSync(sourceBin, targetBin);

        fs.writeFileSync(
          path.join(distDir, 'index.js'),
          "throw Object.assign(new Error('Cannot find package @build-once-spa/missing-dep'), { code: 'ERR_MODULE_NOT_FOUND' });\n",
          'utf8',
        );

        let stderr = '';
        let exitCode = 0;
        try {
          execFileSync(process.execPath, [targetBin], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
        } catch (err: unknown) {
          const execErr = err as { status?: number; stderr?: string };
          exitCode = execErr.status ?? 1;
          stderr = execErr.stderr ?? '';
        }

        assert.notEqual(exitCode, 0, `${pkg} should exit non-zero when dist fails and src is absent`);
        assert.match(stderr, /ERR_MODULE_NOT_FOUND/, `${pkg} stderr should include distErr code`);
        assert.match(stderr, /Cannot find package @build-once-spa\/missing-dep/, `${pkg} stderr should include original distErr message`);
        assert.match(stderr, /src fallback:/, `${pkg} stderr should label src fallback separately`);
      } finally {
        fs.rmSync(tempPkgDir, { recursive: true, force: true });
      }
    }
  });
});
