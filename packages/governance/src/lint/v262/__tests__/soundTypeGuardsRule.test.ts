import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_INVARIANTS_V262_CONFIG } from '#config/defaults/lintDefaults.ts';
import { runRfcLint } from '#lint/rfcLint.ts';
import { checkSoundTypeGuards } from '../soundTypeGuardsRule.ts';

const scanSnippet = (code: string, relPath = 'src/domain/guards.ts', isTest = false): string[] => {
  const sf = ts.createSourceFile(relPath, code, ts.ScriptTarget.Latest, true);
  return checkSoundTypeGuards(ts, sf, relPath, isTest);
};

describe('RFC-001-SOUND-TYPE-GUARDS (#621)', () => {
  it('allows full-field predicates, instanceof narrowing, discriminated union tags, parse* helpers, and ArrayLike', () => {
    const code = `
      export interface User { id: string; name: string; role: string; }
      export type Result = { kind: 'ok'; data: string } | { kind: 'err'; error: string };
      export type Items = ArrayLike<string>;

      export const isUser = (v: unknown): v is User =>
        typeof v === 'object' && v !== null &&
        'id' in v && typeof v.id === 'string' &&
        'name' in v && typeof v.name === 'string' &&
        'role' in v && typeof v.role === 'string';

      export const isOk = (r: Result): r is { kind: 'ok'; data: string } => r.kind === 'ok';
      export const isAppError = (e: unknown): e is Error => e instanceof Error;
      export const parseUser = (raw: unknown): User | undefined => (isUser(raw) ? raw : undefined);
    `;
    assert.deepEqual(scanSnippet(code), []);
  });

  it('flags partial and trivial value is T predicates', () => {
    const code = `
      export interface User { id: string; name: string; role: string; }
      export const isUserPartial = (v: unknown): v is User =>
        typeof v === 'object' && v !== null && 'id' in v;
      export function isExternalTrivial(el: unknown): el is ExternalRecord {
        return el !== null;
      }
    `;
    const hits = scanSnippet(code);
    assert.equal(hits.length, 2);
    assert.match(hits[0] ?? '', /partial type predicate "value is User" validates 1\/3 required fields/);
    assert.match(hits[1] ?? '', /trivial type predicate "value is ExternalRecord"/);
  });

  it('flags as* domain coercion helpers and *Like duck-type clones while exempting ArrayLike', () => {
    const code = `
      export interface UserLike { id: string; }
      export type ConfigLike = { url: string };
      export type AllowedStdlib = ArrayLike<number>;
      export function asUser(raw: unknown): UserLike { return { id: String(raw) }; }
      export const asConfig = (raw: unknown): ConfigLike => ({ url: String(raw) });
    `;
    const hits = scanSnippet(code);
    assert.equal(hits.length, 4);
    assert.match(hits[0] ?? '', /duck-type clone "UserLike"/);
    assert.match(hits[1] ?? '', /duck-type clone "ConfigLike"/);
    assert.match(hits[2] ?? '', /domain coercion helper "asUser"/);
    assert.match(hits[3] ?? '', /domain coercion helper "asConfig"/);
  });

  it('defaults to warn in runRfcLint and escalates to violation when set to error', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sound-guards-'));
    try {
      fs.mkdirSync(path.join(tmp, 'src'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'src/coercion.ts'),
        `/** Duck-type clone. */\nexport interface SessionLike { readonly id: string; }\n`,
      );

      const warnRes = await runRfcLint({ rootDir: tmp, invariants: { ...DEFAULT_INVARIANTS_V262_CONFIG } });
      assert.equal(warnRes.ok, true);
      assert.ok((warnRes.warnings ?? []).some((w) => w.includes('RFC-001-SOUND-TYPE-GUARDS')));

      const errRes = await runRfcLint({
        rootDir: tmp,
        invariants: { ...DEFAULT_INVARIANTS_V262_CONFIG, soundTypeGuards: 'error' },
      });
      assert.equal(errRes.ok, false);
      assert.ok(errRes.violations.some((v) => v.includes('RFC-001-SOUND-TYPE-GUARDS')));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
