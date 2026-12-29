import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DEFAULT_INVARIANTS_V262_CONFIG } from '../config/defaults/lintDefaults.ts';
import {
  checkEmptyDirectories,
  DEFAULT_EMPTY_DIRS_CONFIG,
  runRfcLint,
} from '../lint/index.ts';

function makeTempWorkspace(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'gov-empty-dirs-'));
}

test('flags empty leaf and nested empty authored directories', () => {
  const root = makeTempWorkspace();
  fs.mkdirSync(path.join(root, 'src', 'real'), { recursive: true });
  fs.writeFileSync(path.join(root, 'src', 'real', 'index.ts'), 'export const x = 1;\n', 'utf8');
  fs.mkdirSync(path.join(root, 'src', 'abandoned', 'nested'), { recursive: true });

  const hits = checkEmptyDirectories(root, DEFAULT_EMPTY_DIRS_CONFIG);
  assert.deepEqual(
    hits.map((h) => h.dir),
    ['src/abandoned', 'src/abandoned/nested'],
  );
});

test('ignores excluded build/cache directories and honors allowlist and .gitkeep', () => {
  const root = makeTempWorkspace();
  fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
  fs.mkdirSync(path.join(root, '.cache'), { recursive: true });
  fs.mkdirSync(path.join(root, 'kept-empty'), { recursive: true });
  fs.mkdirSync(path.join(root, 'placeholder'), { recursive: true });
  fs.writeFileSync(path.join(root, 'placeholder', '.gitkeep'), '', 'utf8');

  const hits = checkEmptyDirectories(root, {
    ...DEFAULT_EMPTY_DIRS_CONFIG,
    allowlist: ['kept-empty'],
  });
  assert.deepEqual(hits, []);
});

test('runRfcLint enforces emptyDirs by default and warns only in audit mode', async () => {
  const root = makeTempWorkspace();
  fs.mkdirSync(path.join(root, 'packages', 'ghost'), { recursive: true });

  const enforced = await runRfcLint({ rootDir: root });
  assert.equal(enforced.ok, false);
  assert.equal(enforced.violations.length, 2);
  assert.match(enforced.violations[0] ?? '', /empty directory/);

  const audited = await runRfcLint({
    rootDir: root,
    emptyDirs: { ...DEFAULT_EMPTY_DIRS_CONFIG, mode: 'audit' },
    invariants: { ...DEFAULT_INVARIANTS_V262_CONFIG, mode: 'off' },
  });
  assert.equal(audited.ok, true);
  assert.equal(audited.violations.length, 0);
  assert.equal(audited.warnings?.length, 2);
});
