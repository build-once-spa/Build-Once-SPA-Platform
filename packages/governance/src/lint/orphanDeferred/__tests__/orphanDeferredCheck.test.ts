import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_ORPHAN_DEFERRED_CONFIG } from '#config/defaults/lintDefaults.ts';
import { classifyAstViolation } from '#rfc/rfcRuleMatcher.ts';
import { checkOrphanDeferredModules } from '../orphanDeferredCheck.ts';
import {
  ORPHAN_DEFERRED_DEFAULTS,
  ORPHAN_DEFERRED_MODE,
  ORPHAN_DEFERRED_RULE_ID,
  isOrphanDeferredMode,
} from '#config/defaults/orphanDeferredDefaults.ts';
import {
  ORPHAN_DEFERRED_AST_RULE_KEY,
  ORPHAN_DEFERRED_GENERIC_PARENTS,
} from '#config/defaults/orphanDeferredRuleDefaults.ts';

const tempDirs: string[] = [];

const makeFixture = (files: Record<string, string>): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'orphan-deferred-'));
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
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('ORPHAN_DEFERRED_MODULE AST/graph guard', () => {
  it('flags orphan-test-only deferred modules with 0 non-test production callers in src/', () => {
    const rootDir = makeFixture({
      'package.json': JSON.stringify({
        name: 'fixture',
        imports: { '#deferred/*': './src/billing/deferred/*.ts' },
      }),
      'src/billing/deferred/invoicePdf.ts': 'export const renderInvoice = () => "pdf";\n',
      'src/billing/__tests__/invoicePdf.test.ts': 'import { renderInvoice } from "#deferred/invoicePdf";\nvoid renderInvoice;\n',
    });

    const result = checkOrphanDeferredModules(
      ts,
      rootDir,
      { ...DEFAULT_ORPHAN_DEFERRED_CONFIG, mode: ORPHAN_DEFERRED_MODE.ERROR },
      new Set(['node_modules']),
    );
    assert.equal(result.violations.length, 1);
    assert.match(result.violations[0] ?? '', /0 non-test production callers/);
    assert.match(result.violations[0] ?? '', /referenced only by 1 test file/);
    assert.equal(classifyAstViolation(result.violations[0] ?? ''), 'orphan-deferred-module');
  });

  it('flags generic-bucket deferred/ modules not owned by a domain directory (including src/app/deferred/)', () => {
    const rootDir = makeFixture({
      'src/deferred/legacyHelpers.ts': 'export const helper = () => 1;\n',
      'src/app/deferred/appHelpers.ts': 'export const appHelper = () => 2;\n',
      'src/app.ts': 'export const load = () => [import("./deferred/legacyHelpers.ts"), import("./app/deferred/appHelpers.ts")];\n',
    });

    const result = checkOrphanDeferredModules(
      ts,
      rootDir,
      { ...DEFAULT_ORPHAN_DEFERRED_CONFIG, mode: ORPHAN_DEFERRED_MODE.ERROR },
      new Set(['node_modules']),
    );
    assert.equal(result.violations.length, 2);
    assert.ok(result.violations.some((v) => v.includes('src/deferred/legacyHelpers.ts') && v.includes('generic "deferred/" lifecycle bucket')));
    assert.ok(result.violations.some((v) => v.includes('src/app/deferred/appHelpers.ts') && v.includes('generic "deferred/" lifecycle bucket')));
    assert.match(result.violations[0] ?? '', /ORPHAN_DEFERRED_MODULE/);
  });

  it('passes valid-lazy-domain-caller modules imported by production src/ code', () => {
    const rootDir = makeFixture({
      'package.json': JSON.stringify({
        name: 'fixture',
        imports: { '#deferred/*': './src/billing/deferred/*.ts' },
      }),
      'src/billing/deferred/invoicePdf.ts': 'export const renderInvoice = () => "pdf";\n',
      'src/billing/deferred/receiptCsv.ts': 'export const renderCsv = () => "csv";\n',
      'src/billing/checkout.ts': [
        'export const exportInvoice = async () => {',
        '  const mod = await import("#deferred/invoicePdf");',
        '  return mod.renderInvoice();',
        '};',
        'export { renderCsv } from "./deferred/receiptCsv.ts";',
      ].join('\n'),
    });

    const result = checkOrphanDeferredModules(
      ts,
      rootDir,
      { ...DEFAULT_ORPHAN_DEFERRED_CONFIG, mode: ORPHAN_DEFERRED_MODE.ERROR },
      new Set(['node_modules']),
    );
    assert.deepEqual(result.violations, []);
    assert.deepEqual(result.warnings, []);
  });

  it('freezes closed-world enums/defaults and validates OrphanDeferredMode at runtime', () => {
    assert.equal(Object.isFrozen(ORPHAN_DEFERRED_MODE), true);
    assert.equal(Object.isFrozen(ORPHAN_DEFERRED_DEFAULTS), true);
    assert.equal(Object.isFrozen(ORPHAN_DEFERRED_DEFAULTS.deferredDirNames), true);
    assert.equal(Object.isFrozen(ORPHAN_DEFERRED_DEFAULTS.deferredSubpathPrefixes), true);
    assert.equal(Object.isFrozen(ORPHAN_DEFERRED_GENERIC_PARENTS), true);
    assert.equal(Object.isFrozen(DEFAULT_ORPHAN_DEFERRED_CONFIG), true);
    assert.equal(ORPHAN_DEFERRED_RULE_ID, 'ORPHAN_DEFERRED_MODULE');
    assert.equal(ORPHAN_DEFERRED_AST_RULE_KEY, 'orphan-deferred-module');
    assert.equal(isOrphanDeferredMode(ORPHAN_DEFERRED_MODE.OFF), true);
    assert.equal(isOrphanDeferredMode(ORPHAN_DEFERRED_MODE.WARN), true);
    assert.equal(isOrphanDeferredMode(ORPHAN_DEFERRED_MODE.ERROR), true);
    assert.equal(isOrphanDeferredMode('enforce'), false);
    assert.equal(isOrphanDeferredMode(undefined), false);
    assert.equal(isOrphanDeferredMode(123), false);
  });
});
