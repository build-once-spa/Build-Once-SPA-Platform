import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkClosedWorldEnums } from '../closedWorldEnumsCheck.ts';

const withTempProject = (files: Record<string, string>, fn: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-computed-keys-'));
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

describe('checkComputedEnumKeys', () => {
  it('allows computed [ENUM.KEY] property keys in Record<ClosedEnum, T>', () => {
    withTempProject(
      {
        'package.json': JSON.stringify({ name: '@oc/update' }),
        'src/enums.ts': `
          export const UPDATE_POLICY = Object.freeze({ FORCE_UPDATE: 'force-update', OPTIONAL: 'optional' } as const);
          export type UpdatePolicy = (typeof UPDATE_POLICY)[keyof typeof UPDATE_POLICY];
        `,
        'src/handlers.ts': `
          import { UPDATE_POLICY, type UpdatePolicy } from './enums.ts';
          export const POLICY_LABELS: Readonly<Record<UpdatePolicy, string>> = {
            [UPDATE_POLICY.FORCE_UPDATE]: 'Required',
            [UPDATE_POLICY.OPTIONAL]: 'Optional',
          };
        `,
      },
      (dir) => {
        const res = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.deepEqual(res.violations, []);
        assert.deepEqual(res.warnings, []);
      },
    );
  });

  it('flags bare string property keys in Record<ClosedEnum, T> and object literals', () => {
    withTempProject(
      {
        'package.json': JSON.stringify({ name: '@oc/update' }),
        'src/enums.ts': `
          export const UPDATE_POLICY = Object.freeze({ FORCE_UPDATE: 'force-update', OPTIONAL: 'optional' } as const);
          export type UpdatePolicy = (typeof UPDATE_POLICY)[keyof typeof UPDATE_POLICY];
        `,
        'src/badHandlers.ts': `
          import { UPDATE_POLICY, type UpdatePolicy } from './enums.ts';
          export const POLICY_LABELS: Record<UpdatePolicy, string> = {
            'force-update': 'Required',
            [UPDATE_POLICY.OPTIONAL]: 'Optional',
          };
          export const UNTYPED_MAP = {
            'force-update': 1,
            'optional': 2,
          };
        `,
      },
      (dir) => {
        const warnRes = checkClosedWorldEnums(ts, dir, { mode: 'warn' });
        assert.equal(warnRes.violations.length, 0);
        assert.equal(warnRes.warnings.length, 3);
        assert.match(warnRes.warnings[0] ?? '', /Bare property key "force-update".*\[UPDATE_POLICY\.FORCE_UPDATE\]/);

        const errRes = checkClosedWorldEnums(ts, dir, { mode: 'error' });
        assert.equal(errRes.warnings.length, 0);
        assert.equal(errRes.violations.length, 3);
      },
    );
  });
});
