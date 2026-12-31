import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkRequireClosedEnumGuard } from '../requireClosedEnumGuard.ts';

describe('require-closed-enum-guard', () => {
  it('requires Object.freeze enum-object and is<Domain> runtime guard for closed domain unions', () => {
    const naked = ts.createSourceFile('a.ts', `export type LoadState = 'idle' | 'loading';\n`, ts.ScriptTarget.Latest, true);
    assert.equal(checkRequireClosedEnumGuard(ts, naked, 'src/a.ts').length, 1);

    const missingGuard = ts.createSourceFile(
      'a.ts',
      `export const LOAD_STATE = Object.freeze({ IDLE: 'idle', LOADING: 'loading' } as const);\nexport type LoadState = (typeof LOAD_STATE)[keyof typeof LOAD_STATE];\n`,
      ts.ScriptTarget.Latest,
      true,
    );
    assert.equal(checkRequireClosedEnumGuard(ts, missingGuard, 'src/a.ts').length, 1);

    const complete = ts.createSourceFile(
      'a.ts',
      `export const LOAD_STATE = Object.freeze({ IDLE: 'idle', LOADING: 'loading' } as const);\nexport type LoadState = (typeof LOAD_STATE)[keyof typeof LOAD_STATE];\nexport const isLoadState = (v: unknown): v is LoadState => v === LOAD_STATE.IDLE || v === LOAD_STATE.LOADING;\n`,
      ts.ScriptTarget.Latest,
      true,
    );
    assert.deepEqual(checkRequireClosedEnumGuard(ts, complete, 'src/a.ts'), []);
  });

  it('flags inline closed string-literal unions on exported interfaces, type aliases, functions, methods, and arrows', () => {
    const code = [
      `export interface MenuProps { mode?: 'navigate' | 'menu'; }`,
      `export type DialogProps = { size: 'sm' | 'lg'; };`,
      `export function openModal(variant: 'info' | 'warn'): void {}`,
      `export class Drawer { close(reason: 'escape' | 'outside' | 'action'): void {} }`,
      `export const setTheme = (theme: 'light' | 'dark'): void => {};`,
    ].join('\n');

    const sf = ts.createSourceFile('inline.ts', code, ts.ScriptTarget.Latest, true);
    const hits = checkRequireClosedEnumGuard(ts, sf, 'src/inline.ts');
    assert.equal(hits.length, 5);
    assert.match(hits[0] ?? '', /"mode"/);
    assert.match(hits[1] ?? '', /"size"/);
    assert.match(hits[2] ?? '', /"variant"/);
    assert.match(hits[3] ?? '', /"reason"/);
    assert.match(hits[4] ?? '', /"theme"/);
  });

  it('does not false-positive on single-literal discriminants or derived frozen enum types', () => {
    const code = [
      `export const MODE = Object.freeze({ NAVIGATE: 'navigate', MENU: 'menu' } as const);`,
      `export type Mode = (typeof MODE)[keyof typeof MODE];`,
      `export const isMode = (v: unknown): v is Mode => v === MODE.NAVIGATE || v === MODE.MENU;`,
      `export interface FooAction { kind: 'foo'; mode?: Mode; }`,
      `export type BarAction = { kind: 'bar'; mode?: (typeof MODE)[keyof typeof MODE]; };`,
      `export function handle(mode: Mode): void {}`,
    ].join('\n');

    const sf = ts.createSourceFile('valid.ts', code, ts.ScriptTarget.Latest, true);
    assert.deepEqual(checkRequireClosedEnumGuard(ts, sf, 'src/valid.ts'), []);
  });
});
