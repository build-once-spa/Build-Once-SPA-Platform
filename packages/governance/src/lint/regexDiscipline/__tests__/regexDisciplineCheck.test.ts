import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import ts from 'typescript';
import { checkRegexDiscipline } from '../regexDisciplineCheck.ts';
import { runRfcLint } from '../../rfcLint.ts';

const tempDirs: string[] = [];
const makeTempRoot = (): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'regex-discipline-'));
  tempDirs.push(dir);
  return dir;
};

const writeFile = (root: string, rel: string, content: string): void => {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
};

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('checkRegexDiscipline (regex-discipline)', () => {
  it('flags module-level /g and /y regex constants passed to .test() or .exec() without lastIndex = 0', async () => {
    const root = makeTempRoot();
    writeFile(root, 'packages/a/src/hazard.ts', [
      'const GLOBAL_RE = /foo-\\d+/g;',
      'const STICKY_RE = new RegExp("bar-[a-z]+", "y");',
      'export const check = (s: string): boolean => GLOBAL_RE.test(s);',
      'export const next = (s: string): RegExpExecArray | null => STICKY_RE.exec(s);',
    ].join('\n'));

    const res = checkRegexDiscipline(ts, root, {
      statefulMode: 'error',
      repeatedMode: 'warn',
      allowedFiles: [],
    });
    assert.equal(res.violations.length, 2);
    assert.ok(res.violations.every((v) => v.includes('[regex-discipline]')));

    const rfcRes = await runRfcLint({ rootDir: root, skipWaivers: true });
    assert.equal(rfcRes.ok, false);
    assert.ok(rfcRes.violations.some((v) => v.includes('GLOBAL_RE')));
    assert.ok(rfcRes.violations.some((v) => v.includes('STICKY_RE')));
  });

  it('allows stateful regexes with lastIndex = 0 reset, matchAll(), and non-global regexes', () => {
    const root = makeTempRoot();
    writeFile(root, 'packages/a/src/safe.ts', [
      'const GLOBAL_RE = /foo-\\d+/g;',
      'const LOCAL_RE = /bar-\\d+/;',
      'export const allMatches = (s: string): string[] => [...s.matchAll(GLOBAL_RE)].map((m) => m[0]);',
      'export const resetTest = (s: string): boolean => { GLOBAL_RE.lastIndex = 0; return GLOBAL_RE.test(s); };',
      'export const statelessTest = (s: string): boolean => LOCAL_RE.test(s);',
    ].join('\n'));

    const res = checkRegexDiscipline(ts, root, {
      statefulMode: 'error',
      repeatedMode: 'warn',
      allowedFiles: [],
    });
    assert.deepEqual(res.violations, []);
  });

  it('warns on identical non-trivial regex literals across 2+ files and skips trivial separators', () => {
    const root = makeTempRoot();
    writeFile(root, 'packages/a/src/one.ts', [
      'export const isSemver = (s: string): boolean => /^\\d+\\.\\d+\\.\\d+(?:-[a-z0-9.]+)?$/i.test(s);',
      'export const words = (s: string): string[] => s.trim().replace(/^\\/+/, "").replace(/\\/+$/, "").split(/\\s+/);',
      'export const slash = (s: string): string => s.replace(/\\\\/g, "/");',
    ].join('\n'));
    writeFile(root, 'packages/b/src/two.ts', [
      'export const parseSemver = (s: string): boolean => /^\\d+\\.\\d+\\.\\d+(?:-[a-z0-9.]+)?$/i.test(s);',
      'export const splitWords = (s: string): string[] => s.trim().replace(/^\\/+/, "").replace(/\\/+$/, "").split(/\\s+/);',
      'export const normSlash = (s: string): string => s.replace(/\\\\/g, "/");',
    ].join('\n'));

    const res = checkRegexDiscipline(ts, root, {
      statefulMode: 'error',
      repeatedMode: 'warn',
      allowedFiles: [],
    });
    assert.deepEqual(res.violations, []);
    assert.equal(res.warnings.length, 1);
    assert.ok(res.warnings[0]?.includes('[regex-discipline]'));
    assert.ok(res.warnings[0]?.includes('packages/a/src/one.ts'));
    assert.ok(res.warnings[0]?.includes('packages/b/src/two.ts'));
  });
});
