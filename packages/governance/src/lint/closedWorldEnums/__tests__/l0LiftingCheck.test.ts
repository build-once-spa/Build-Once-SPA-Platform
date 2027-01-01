import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkClosedWorldEnums } from '../closedWorldEnumsCheck.ts';

const withTempProject = (files: Record<string, string>, fn: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-l0-lifting-'));
  try {
    for (const [rel, content] of Object.entries(files)) {
      const abs = path.join(dir, rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, content, 'utf8');
    }
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

describe('checkL0LiteralLifting (RFC-001 v2.87)', () => {
  it('flags cross-file repeated discriminant string literals across >= 2 files', () => {
    withTempProject(
      {
        'package.json': JSON.stringify({ name: '@oc/sample' }),
        'src/a.ts': `export const isPending = (s: string) => s === 'awaiting-approval';`,
        'src/b.ts': `export const makeTask = () => ({ status: 'awaiting-approval' });`,
      },
      (dir) => {
        const warnRes = checkClosedWorldEnums(ts, dir, { mode: 'warn' });
        assert.equal(warnRes.violations.length, 0);
        assert.equal(warnRes.warnings.length, 1);
        assert.match(warnRes.warnings[0] ?? '', /Cross-file discriminant literal "awaiting-approval"/);

        const errRes = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(errRes.violations.length, 1);
        assert.match(errRes.violations[0] ?? '', /RFC-001-TOTAL-COUPLED-REGISTRIES/);
      },
    );
  });

  it('flags open Record<string, ...> keyed by a known closed-world union or frozen enum', () => {
    withTempProject(
      {
        'package.json': JSON.stringify({ name: '@oc/sample' }),
        'src/types.ts': `export type DeliveryStage = 'queued' | 'running' | 'verified';`,
        'src/handlers.ts': `
          export const stageHandlers: Record<string, () => void> = {
            queued: () => {},
            running: () => {},
          };
          export const lookup = (deliveryStageMap: Record<string, string>) => deliveryStageMap;
        `,
      },
      (dir) => {
        const res = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(res.violations.length, 2);
        assert.ok(res.violations.every((v) => v.includes('Open Record<string, ...> is keyed by closed-world domain "DeliveryStage"')));
      },
    );
  });

  it('strictly exempts standard DOM/HTML/CSS tokens, one-off UI prose, and test/fixture files', () => {
    withTempProject(
      {
        'package.json': JSON.stringify({ name: '@oc/ui' }),
        'src/a.ts': `
          export const el = document.createElement('div');
          export const onClick = (btn: HTMLElement) => btn.addEventListener('click', () => {});
          export const isHidden = (state: string) => state === 'hidden';
          export const label = { kind: 'Save your changes now' };
          export const headers: Record<string, string> = { accept: 'application/json' };
        `,
        'src/b.ts': `
          export const box = document.createElement('div');
          export const onChange = (el: HTMLElement) => el.addEventListener('change', () => {});
          export const checkHidden = (state: string) => state === 'hidden';
          export const msg = { kind: 'Save your changes now' };
        `,
        'src/__tests__/sample.test.ts': `export const t = (s: string) => s === 'awaiting-approval';`,
        'src/__fixtures__/sample.ts': `export const f = (s: string) => s === 'awaiting-approval';`,
      },
      (dir) => {
        const res = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(res.violations.length, 0);
        assert.equal(res.warnings.length, 0);
      },
    );
  });
});
