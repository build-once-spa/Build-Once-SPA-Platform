import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import ts from 'typescript';
import {
  DEPRECATION_CHECK_MODE,
  DEPRECATION_VIOLATION_CODE,
  isDeprecationCheckMode,
  isDeprecationViolationCode,
} from '../enums.ts';
import { checkDeprecationDiscipline } from '../deprecationDisciplineCheck.ts';

const tempDirs: string[] = [];

const makeTempRepo = (files: Record<string, string>): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dep-guard-'));
  tempDirs.push(dir);
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
};

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir && fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('deprecation enums & guards', () => {
  it('validates frozen mode and violation code enums', () => {
    assert.equal(Object.isFrozen(DEPRECATION_CHECK_MODE), true);
    assert.equal(Object.isFrozen(DEPRECATION_VIOLATION_CODE), true);
    assert.equal(isDeprecationCheckMode('error'), true);
    assert.equal(isDeprecationCheckMode('unknown'), false);
    assert.equal(isDeprecationViolationCode('MISSING_REPLACEMENT'), true);
    assert.equal(isDeprecationViolationCode('SELF_DEPRECATED_IMPORT'), true);
    assert.equal(isDeprecationViolationCode('BOGUS'), false);
  });
});

describe('checkDeprecationDiscipline', () => {
  it('passes when @deprecated exports have replacement pointer, future sunset/tracking, and zero self-imports', () => {
    const repo = makeTempRepo({
      'src/legacy.ts': [
        '/** @deprecated Use `newHelper` instead. sunset: 2027-06-01 */',
        'export const oldHelper = (): number => 1;',
        '/** @deprecated Replace with `ModernApi` for all callers. tracking: #412 */',
        'export function legacyApi(): string { return "ok"; }',
        '/** @deprecated Prefer `V2Config` going forward. sunset: v2.0.0 */',
        'export interface LegacyConfig { readonly flag: boolean; }',
        'export const newHelper = (): number => 2;',
      ].join('\n'),
      'src/consumer.ts': 'import { newHelper } from "./legacy.ts";\nexport const run = (): number => newHelper();\n',
    });

    const res = checkDeprecationDiscipline(repo, { today: '2026-12-31', ts });
    assert.equal(res.ok, true);
    assert.equal(res.filesScanned, 2);
    assert.equal(res.deprecatedExportsFound, 3);
    assert.deepEqual(res.violations, []);
  });

  it('flags missing replacement pointer and missing sunset/tracking bound', () => {
    const repo = makeTempRepo({
      'src/api.ts': [
        '/** @deprecated Do not call this anymore. */',
        'export const noPointerOrSunset = (): void => {};',
        '/** @deprecated Use `goodFn` instead. */',
        'export const missingSunset = (): void => {};',
        '/** @deprecated sunset: 2027-01-01 */',
        'export const missingReplacement = (): void => {};',
      ].join('\n'),
    });

    const res = checkDeprecationDiscipline(repo, { today: '2026-12-31', ts });
    assert.equal(res.ok, false);
    const codes = res.violations.map((v) => `${v.symbol}:${v.code}`);
    assert.deepEqual(codes, [
      'noPointerOrSunset:MISSING_REPLACEMENT',
      'noPointerOrSunset:MISSING_SUNSET',
      'missingSunset:MISSING_SUNSET',
      'missingReplacement:MISSING_REPLACEMENT',
    ]);
  });

  it('flags expired ISO sunset dates but allows future dates and semver sunsets', () => {
    const repo = makeTempRepo({
      'src/dates.ts': [
        '/** @deprecated Use `nextFn` instead. sunset: 2026-01-15 */',
        'export const expiredFn = (): void => {};',
        '/** @deprecated Use `nextFn` instead. sunset: 2026-12-31 */',
        'export const boundaryTodayFn = (): void => {};',
      ].join('\n'),
    });

    const res = checkDeprecationDiscipline(repo, { today: '2026-12-31', ts });
    assert.equal(res.ok, false);
    assert.equal(res.violations.length, 1);
    assert.equal(res.violations[0]?.code, DEPRECATION_VIOLATION_CODE.EXPIRED_SUNSET);
    assert.equal(res.violations[0]?.symbol, 'expiredFn');
  });

  it('flags non-test files importing a locally-defined @deprecated export', () => {
    const repo = makeTempRepo({
      'src/old.ts': [
        '/** @deprecated Use `freshFn` instead. sunset: 2028-01-01 */',
        'export const staleFn = (): number => 1;',
        'export const freshFn = (): number => 2;',
      ].join('\n'),
      'src/caller.ts': [
        "import { staleFn as aliasFn } from './old.js';",
        'export const val = (): number => aliasFn();',
      ].join('\n'),
      'src/__tests__/old.test.ts': [
        "import { staleFn } from '../old.ts';",
        'export const testVal = staleFn();',
      ].join('\n'),
    });

    const res = checkDeprecationDiscipline(repo, { today: '2026-12-31', ts });
    assert.equal(res.ok, false);
    assert.equal(res.violations.length, 1);
    assert.equal(res.violations[0]?.code, DEPRECATION_VIOLATION_CODE.SELF_DEPRECATED_IMPORT);
    assert.equal(res.violations[0]?.file, 'src/caller.ts');
    assert.equal(res.violations[0]?.symbol, 'staleFn');
  });

  it('supports OFF and WARN modes and lazy-loads typescript when options.ts is omitted', () => {
    const repo = makeTempRepo({
      'src/bad.ts': '/** @deprecated */\nexport const x = 1;\n',
    });

    const offRes = checkDeprecationDiscipline(repo, { mode: DEPRECATION_CHECK_MODE.OFF });
    assert.equal(offRes.ok, true);
    assert.equal(offRes.filesScanned, 0);

    const warnRes = checkDeprecationDiscipline(repo, { mode: DEPRECATION_CHECK_MODE.WARN });
    assert.equal(warnRes.ok, true);
    assert.equal(warnRes.violations.length, 0);
    assert.equal(warnRes.warnings.length, 2);
  });
});
