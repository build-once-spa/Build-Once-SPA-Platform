import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkClosedWorldDispatch } from '../closedWorldDispatchCheck.ts';
import { checkTotalCoupledRegistries } from '../totalCoupledRegistriesCheck.ts';

const withTempProject = (files: Record<string, string>, fn: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-dispatch-'));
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

describe('checkClosedWorldDispatch', () => {
  it('flags loose Record<string, ...Reducer...> registries and raw DOMAIN/ACTION dispatch literals', () => {
    const code = `
      type Reducer<S = unknown> = (state: S) => S;
      export const reducers: Record<string, Reducer> = {};
      export type AppReducers = Readonly<Record<string, StateReducer<AppState>>>;
      export function trigger(store: { dispatch: (action: string, payload?: unknown) => void }) {
        store.dispatch('FOO/BAR', { id: 1 });
        store.dispatch(\`AUTH/LOGIN\`);
      }
    `;
    const sf = ts.createSourceFile('src/store.ts', code, ts.ScriptTarget.Latest, true);
    const violations = checkClosedWorldDispatch(ts, sf, 'src/store.ts');

    assert.equal(violations.length, 4);
    assert.ok(violations[0]?.includes('[RFC-001-TOTAL-COUPLED-REGISTRIES]') && violations[0]?.includes('Record<string, Reducer>'));
    assert.ok(violations[1]?.includes('[RFC-001-TOTAL-COUPLED-REGISTRIES]') && violations[1]?.includes('Record<string, StateReducer<AppState>>'));
    assert.ok(violations[2]?.includes('[RFC-001-TOTAL-COUPLED-REGISTRIES]') && violations[2]?.includes('FOO/BAR'));
    assert.ok(violations[3]?.includes('[RFC-001-TOTAL-COUPLED-REGISTRIES]') && violations[3]?.includes('AUTH/LOGIN'));
  });

  it('allows typed Record<ActionUnion, Reducer>, STORE_ACTIONS constants, and non-reducer Record<string, ...>', () => {
    const code = `
      export const STORE_ACTIONS = { FOO_BAR: 'FOO/BAR', AUTH_LOGIN: 'AUTH/LOGIN' } as const;
      export type ActionUnion = (typeof STORE_ACTIONS)[keyof typeof STORE_ACTIONS];
      type Reducer<S = unknown> = (state: S) => S;
      export const reducers: Record<ActionUnion, Reducer> = {
        [STORE_ACTIONS.FOO_BAR]: (s) => s,
        [STORE_ACTIONS.AUTH_LOGIN]: (s) => s,
      };
      export const headers: Record<string, string> = {};
      export function trigger(
        store: { dispatch: (action: ActionUnion, payload?: unknown) => void },
        cli: { dispatch: (argv: string[]) => void },
      ) {
        store.dispatch(STORE_ACTIONS.FOO_BAR, { ok: true });
        cli.dispatch(['build', '--strict']);
      }
    `;
    const sf = ts.createSourceFile('src/store.ts', code, ts.ScriptTarget.Latest, true);
    const violations = checkClosedWorldDispatch(ts, sf, 'src/store.ts');
    assert.deepEqual(violations, []);
  });

  it('enforces in checkTotalCoupledRegistries for non-test files while skipping test files', () => {
    withTempProject(
      {
        'src/app.ts': `
          export const map: Record<string, Reducer> = {};
          export const run = (s: { dispatch: (a: string) => void }) => s.dispatch('PLAYER/PLAY');
        `,
        'src/__tests__/app.test.ts': `
          export const testMap: Record<string, Reducer> = {};
          export const runTest = (s: { dispatch: (a: string) => void }) => s.dispatch('PLAYER/PLAY');
        `,
      },
      (dir) => {
        const res = checkTotalCoupledRegistries(ts, dir, { mode: 'enforce' });
        assert.equal(res.filesChecked, 1);
        assert.equal(res.violations.length, 2);
        assert.ok(res.violations.every((v) => v.startsWith('src/app.ts:')));
      },
    );
  });
});
