import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import ts from 'typescript';
import { classifyAstViolation } from '#rfc/rfcRuleMatcher.ts';
import { checkRepeatedConfigDefaults } from '../configDefaultsCheck.ts';
import { runRfcLint } from '../../rfcLint.ts';

const tempDirs: string[] = [];
const makeTempRoot = (): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cfg-defaults-lint-'));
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

describe('checkRepeatedConfigDefaults (no-repeated-config-defaults)', () => {
  it('flags repeated default params, nullish fallbacks, and setTimeout delays across >= 2 files in the same package', async () => {
    const root = makeTempRoot();
    writeFile(root, 'packages/alpha/package.json', '{"name":"@acme/alpha"}');
    writeFile(root, 'packages/alpha/src/a.ts', [
      'export const fetchData = (timeoutMs = 5000) => timeoutMs;',
      'export const getEndpoint = (url?: string) => url ?? "https://api.acme.test";',
      'export const schedule = (fn: () => void) => setTimeout(fn, 350);',
    ].join('\n'));
    writeFile(root, 'packages/alpha/src/b.ts', [
      'export const retryData = (timeoutMs = 5000) => timeoutMs;',
      'export const fallbackUrl = (url?: string) => url ?? "https://api.acme.test";',
      'export const debounce = (fn: () => void) => window.setTimeout(fn, 350);',
    ].join('\n'));

    const warnRes = checkRepeatedConfigDefaults(ts, root, { mode: 'warn', allowedFiles: [] });
    assert.equal(warnRes.violations.length, 0);
    assert.equal(warnRes.warnings.length, 3);
    assert.ok(warnRes.warnings.every((w) => classifyAstViolation(w) === 'no-repeated-config-defaults'));

    const errRes = checkRepeatedConfigDefaults(ts, root, { mode: 'error', allowedFiles: [] });
    assert.equal(errRes.violations.length, 3);

    const rfcRes = await runRfcLint({
      rootDir: root,
      configDefaults: { mode: 'error', allowedFiles: [] },
      skipWaivers: true,
    });
    assert.equal(rfcRes.ok, false);
    assert.ok(rfcRes.violations.some((v) => v.includes('[no-repeated-config-defaults]')));
  });

  it('ignores trivial values, cross-package matches, single-file occurrences, and *Defaults/*Constants/*Enums/test files', () => {
    const root = makeTempRoot();
    writeFile(root, 'packages/alpha/package.json', '{"name":"@acme/alpha"}');
    writeFile(root, 'packages/beta/package.json', '{"name":"@acme/beta"}');

    writeFile(root, 'packages/alpha/src/a.ts', [
      'export const trivial = (a = -1, b = 0, c = 1, d = 2, e = 10, f = 100, g = "") => [a, b, c, d, e, f, g];',
      'export const uniqueInAlpha = (ms = 4200) => ms;',
      'export const nullishTrivial = (x?: number, s?: string) => [x ?? 0, s ?? ""];',
    ].join('\n'));
    writeFile(root, 'packages/alpha/src/b.ts', [
      'export const trivial2 = (a = -1, b = 0, c = 1, d = 2, e = 10, f = 100, g = "") => [a, b, c, d, e, f, g];',
      'export const nullishTrivial2 = (x?: number, s?: string) => [x ?? 100, s ?? ""];',
    ].join('\n'));
    writeFile(root, 'packages/beta/src/b.ts', 'export const sameInBeta = (ms = 4200) => ms;\n');
    writeFile(root, 'packages/alpha/src/alphaDefaults.ts', 'export const d = (ms = 4200) => ms;\n');
    writeFile(root, 'packages/alpha/src/alphaConstants.ts', 'export const c = (ms = 4200) => ms;\n');
    writeFile(root, 'packages/alpha/src/alphaEnums.ts', 'export const e = (ms = 4200) => ms;\n');
    writeFile(root, 'packages/alpha/src/__tests__/a.test.ts', 'export const t = (ms = 4200) => ms;\n');

    const res = checkRepeatedConfigDefaults(ts, root, { mode: 'error', allowedFiles: [] });
    assert.deepEqual(res.violations, []);
    assert.equal(res.filesChecked, 3);

    const offRes = checkRepeatedConfigDefaults(ts, root, { mode: 'off', allowedFiles: [] });
    assert.equal(offRes.filesChecked, 0);
  });
});
