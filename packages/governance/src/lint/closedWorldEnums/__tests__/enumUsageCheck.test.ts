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

  it('flags call-arg and array-literal bypasses for domain-namespaced enums even without type reference', () => {
    const files = [
      parseVirtual(
        'src/events.ts',
        `
        export const SBC_EVENT = Object.freeze({
          STEP_OPEN: 'sbc-step-flow-open',
          ACCOUNT_ACTION: 'sbc-account-action',
        } as const);
        export type SbcEvent = (typeof SBC_EVENT)[keyof typeof SBC_EVENT];
        export const SBC_TAG = Object.freeze({
          ACCOUNT_MENU: 'sbc-account-menu',
          PLAYER: 'sbc-player',
        } as const);
        export const DOMAIN_EVENT = Object.freeze({
          OPEN: 'account:open',
          CLOSE: 'account:close',
        } as const);
        `,
      ),
      parseVirtual(
        'src/caller.ts',
        `
        export const wire = (el: EventTarget) => {
          emitComponentEvent(el, 'sbc-step-flow-open', {});
          el.addEventListener('sbc-account-action', () => {});
          ensureComponentsForTags(['sbc-account-menu']);
          dispatch('account:open');
        };
        `,
      ),
    ];

    const { unions, frozenEnums } = discoverPackageEnums(ts, files);
    const hits = checkEnumUsage(ts, files, unions, frozenEnums);
    assert.equal(hits.length, 4);
    assert.match(hits[0] ?? '', /SBC_EVENT\.STEP_OPEN/);
    assert.match(hits[1] ?? '', /SBC_EVENT\.ACCOUNT_ACTION/);
    assert.match(hits[2] ?? '', /SBC_TAG\.ACCOUNT_MENU/);
    assert.match(hits[3] ?? '', /DOMAIN_EVENT\.OPEN/);
  });

  it('checks files importing the frozen enum object directly while keeping generic literals scoped', () => {
    const files = [
      parseVirtual(
        'src/status.ts',
        `
        export const STATUS = Object.freeze({ OPEN: 'open', IDLE: 'idle', ERROR: 'error' } as const);
        export type Status = (typeof STATUS)[keyof typeof STATUS];
        `,
      ),
      parseVirtual(
        'src/importsEnumOnly.ts',
        `
        import { STATUS } from './status.ts';
        export const isReady = (s: string) => s === STATUS.IDLE || s === 'open';
        `,
      ),
      parseVirtual(
        'src/unrelated.ts',
        `
        export const log = () => console.log('open', 'idle', 'error');
        `,
      ),
    ];

    const { unions, frozenEnums } = discoverPackageEnums(ts, files);
    const hits = checkEnumUsage(ts, files, unions, frozenEnums);
    assert.equal(hits.length, 1);
    assert.match(hits[0] ?? '', /importsEnumOnly\.ts:.*STATUS\.OPEN/);
  });
});
