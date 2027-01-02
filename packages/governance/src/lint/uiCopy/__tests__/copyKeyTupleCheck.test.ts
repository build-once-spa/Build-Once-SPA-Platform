import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import ts from 'typescript';
import { classifyAstViolation } from '#rfc/rfcRuleMatcher.ts';
import { checkCopyKeyTuples } from '../copyKeyTupleCheck.ts';
import { checkInlineUiCopy } from '../inlineUiCopyCheck.ts';
import { runRfcLint } from '../../rfcLint.ts';

const tempDirs: string[] = [];
const makeTempRoot = (): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'copy-key-tuple-'));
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

describe('checkCopyKeyTuples (no-inline-ui-copy)', () => {
  it('flags *_LABEL_KEYS = [...] as const string-tuple catalogs in *Copy.ts files', async () => {
    const root = makeTempRoot();
    writeFile(root, 'examples/clinical-portal/src/routes/cases/portalCopy.ts', [
      'export const PORTAL_LABEL_KEYS = [',
      '  "title",',
      '  "subtitle",',
      '] as const;',
      'export type PortalLabelKey = (typeof PORTAL_LABEL_KEYS)[number];',
    ].join('\n'));

    const warnRes = checkCopyKeyTuples(ts, root, { mode: 'warn', allowedFiles: [] });
    assert.equal(warnRes.violations.length, 0);
    assert.equal(warnRes.warnings.length, 1);
    assert.equal(classifyAstViolation(warnRes.warnings[0] ?? ''), 'no-inline-ui-copy');

    const errRes = checkInlineUiCopy(ts, root, { mode: 'error', allowedFiles: [] });
    assert.equal(errRes.violations.length, 1);

    const rfcRes = await runRfcLint({
      rootDir: root,
      inlineUiCopy: { mode: 'error', allowedFiles: [] },
      skipWaivers: true,
    });
    assert.equal(rfcRes.ok, false);
    assert.ok(rfcRes.violations.some((v) => v.includes('PORTAL_LABEL_KEYS')));
  });

  it('allows record-first Object.freeze copy catalogs with keyof typeof', () => {
    const root = makeTempRoot();
    writeFile(root, 'examples/clinical-portal/src/routes/cases/portalCopy.ts', [
      'export const PORTAL_LABELS = Object.freeze({ title: "Cases", subtitle: "Active queue" } as const);',
      'export type PortalLabelKey = keyof typeof PORTAL_LABELS;',
    ].join('\n'));

    const res = checkCopyKeyTuples(ts, root, { mode: 'error', allowedFiles: [] });
    assert.deepEqual(res.violations, []);
  });
});
