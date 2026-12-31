import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkClosedWorldEnums } from '../closedWorldEnumsCheck.ts';

const withTempProject = (files: Record<string, string>, fn: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-closed-enum-'));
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

describe('checkClosedWorldEnums (Checks 1-3 & anti-Goodhart)', () => {
  it('Check 1: flags naked closed-world union consumed with raw literals across >= 2 files', () => {
    withTempProject(
      {
        'package.json': JSON.stringify({ name: '@oc/playback' }),
        'src/types.ts': `export type TrackSwitchMode = 'in-band' | 'sidecar' | 'server-renegotiate';`,
        'src/a.ts': `import type { TrackSwitchMode } from './types.ts'; export const isSidecar = (m: TrackSwitchMode) => m === 'sidecar';`,
        'src/b.ts': `import type { TrackSwitchMode } from './types.ts'; export const cfg = { mode: 'in-band' as TrackSwitchMode };`,
      },
      (dir) => {
        const res = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(res.violations.length, 1);
        assert.match(res.violations[0] ?? '', /Naked closed-world union "TrackSwitchMode"/);
      },
    );
  });

  it('Check 2: flags raw string literal bypass when file references derived frozen enum type', () => {
    withTempProject(
      {
        'package.json': JSON.stringify({ name: '@oc/playback' }),
        'src/types.ts': `
          export const TRACK_SWITCH_MODE = Object.freeze({ IN_BAND: 'in-band', SIDECAR: 'sidecar' } as const);
          export type TrackSwitchMode = (typeof TRACK_SWITCH_MODE)[keyof typeof TRACK_SWITCH_MODE];
        `,
        'src/good.ts': `
          import { TRACK_SWITCH_MODE, type TrackSwitchMode } from './types.ts';
          export const isSidecar = (m: TrackSwitchMode) => m === TRACK_SWITCH_MODE.SIDECAR;
        `,
        'src/bad.ts': `
          import type { TrackSwitchMode } from './types.ts';
          export const isSidecar = (m: TrackSwitchMode) => m === 'sidecar';
          export const cfg: { mode: TrackSwitchMode } = { mode: 'in-band' };
        `,
      },
      (dir) => {
        const res = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(res.violations.length, 2);
        assert.match(res.violations[0] ?? '', /TRACK_SWITCH_MODE\.SIDECAR/);
        assert.match(res.violations[1] ?? '', /TRACK_SWITCH_MODE\.IN_BAND/);
      },
    );
  });

  it('Check 3: flags duplicated string-literal arrays within the same package', () => {
    withTempProject(
      {
        'package.json': JSON.stringify({ name: '@oc/contract' }),
        'src/openapi.ts': `export const schema = { enum: ['in-band', 'sidecar', 'server-renegotiate'] };`,
        'src/playback.ts': `export const VALID_SWITCH_MODES = ['in-band', 'sidecar', 'server-renegotiate'];`,
      },
      (dir) => {
        const res = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(res.violations.length, 1);
        assert.match(res.violations[0] ?? '', /Duplicated string-literal array/);
      },
    );
  });

  it('Anti-Goodhart: produces 0 false positives on JSON Schema, open-world (string & {}), and numbers', () => {
    withTempProject(
      {
        'package.json': JSON.stringify({ name: '@oc/schema' }),
        'src/open.ts': `export type OpenKind = 'custom' | (string & {}); export const k: OpenKind = 'custom';`,
        'src/useOpen.ts': `import type { OpenKind } from './open.ts'; export const isCustom = (k: OpenKind) => k === 'custom';`,
        'src/schema.ts': `export const userSchema = { type: 'object', properties: { id: { type: 'string' } }, minItems: 0, maxItems: 1 };`,
      },
      (dir) => {
        const res = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(res.violations.length, 0);
        assert.equal(res.warnings.length, 0);
      },
    );
  });

  it('supports off and warn modes cleanly', () => {
    withTempProject(
      {
        'package.json': JSON.stringify({ name: '@oc/demo' }),
        'src/a.ts': `export const A = ['x', 'y']; export const B = ['x', 'y'];`,
      },
      (dir) => {
        const offRes = checkClosedWorldEnums(ts, dir, { mode: 'off' });
        assert.equal(offRes.filesChecked, 0);
        assert.equal(offRes.warnings.length, 0);

        const warnRes = checkClosedWorldEnums(ts, dir, { mode: 'warn' });
        assert.equal(warnRes.violations.length, 0);
        assert.equal(warnRes.warnings.length, 1);
      },
    );
  });
});
