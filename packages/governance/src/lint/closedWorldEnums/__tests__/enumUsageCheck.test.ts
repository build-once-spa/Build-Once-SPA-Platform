import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { discoverPackageEnums } from '../enumDiscovery.ts';
import { checkEnumUsage } from '../enumUsageCheck.ts';
import type { ParsedSourceFile } from '../types.ts';

const parseVirtual = (relPath: string, code: string): ParsedSourceFile => ({
  filePath: `/virtual/${relPath}`,
  relPath,
  packageRoot: '/virtual',
  sf: ts.createSourceFile(relPath, code, ts.ScriptTarget.Latest, true),
});

describe('checkEnumUsage', () => {
  it('skips Check 1 when a paired frozen enum-object exists for the union', () => {
    const files = [
      parseVirtual(
        'src/types.ts',
        `
        export const SWITCH_MODE = Object.freeze({ IN_BAND: 'in-band', SIDECAR: 'sidecar' } as const);
        export type SwitchMode = 'in-band' | 'sidecar';
        `,
      ),
      parseVirtual('src/a.ts', `import { SWITCH_MODE, type SwitchMode } from './types.ts'; export const f = (m: SwitchMode) => m === SWITCH_MODE.SIDECAR;`),
      parseVirtual('src/b.ts', `import { SWITCH_MODE, type SwitchMode } from './types.ts'; export const g = (m: SwitchMode) => m === SWITCH_MODE.IN_BAND;`),
    ];

    const { unions, frozenEnums } = discoverPackageEnums(ts, files);
    const hits = checkEnumUsage(ts, files, unions, frozenEnums);
    assert.equal(hits.length, 0);
  });

  it('flags raw literal bypass in switch case clauses for derived frozen enum types', () => {
    const files = [
      parseVirtual(
        'src/types.ts',
        `
        export const ROLE = Object.freeze({ ADMIN: 'admin', USER: 'user' } as const);
        export type Role = (typeof ROLE)[keyof typeof ROLE];
        `,
      ),
      parseVirtual(
        'src/guard.ts',
        `
        import type { Role } from './types.ts';
        export const label = (r: Role): string => {
          switch (r) {
            case 'admin': return 'Admin';
            default: return 'User';
          }
        };
        `,
      ),
    ];

    const { unions, frozenEnums } = discoverPackageEnums(ts, files);
    const hits = checkEnumUsage(ts, files, unions, frozenEnums);
    assert.equal(hits.length, 1);
    assert.match(hits[0] ?? '', /ROLE\.ADMIN/);
  });
});
