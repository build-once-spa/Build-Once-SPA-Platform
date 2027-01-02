import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkErrorCodeRegistries } from '../errorCodeRegistryCheck.ts';
import { checkTotalCoupledRegistries } from '../totalCoupledRegistriesCheck.ts';

const withTempProject = (files: Record<string, string>, fn: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-err-reg-'));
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

describe('checkErrorCodeRegistries', () => {
  it('passes when ErrorCode has a Readonly<Record<ErrorCode, ...>> descriptor registry and no inline HTTP status', () => {
    const code = `
      export type ApiErrorCode = 'NOT_FOUND' | 'FORBIDDEN';
      export const API_ERROR_META: Readonly<Record<ApiErrorCode, { status: number }>> = {
        NOT_FOUND: { status: 404 },
        FORBIDDEN: { status: 403 },
      };
      export class ApiError extends Error {
        constructor(readonly code: ApiErrorCode) { super(code); }
      }
      export const fail = (code: ApiErrorCode) => {
        throw new ApiError(code);
      };
    `;
    const sf = ts.createSourceFile('src/errors.ts', code, ts.ScriptTarget.Latest, true);
    assert.deepEqual(checkErrorCodeRegistries(ts, [{ relPath: 'src/errors.ts', sf }]), []);
  });

  it('flags unlinked ErrorCode families and inline HTTP status literals in throw new *Error(...)', () => {
    const code = `
      export type OrphanErrorCode = 'BAD_INPUT' | 'CONFLICT';
      export class HttpError extends Error {
        constructor(readonly status: number, message: string) { super(message); }
      }
      export const failDirect = () => {
        throw new HttpError(404, 'missing');
      };
      export const failObj = () => {
        throw new HttpError({ statusCode: 409 } as unknown as number, 'conflict');
      };
    `;
    const sf = ts.createSourceFile('src/badErrors.ts', code, ts.ScriptTarget.Latest, true);
    const hits = checkErrorCodeRegistries(ts, [{ relPath: 'src/badErrors.ts', sf }]);
    assert.equal(hits.length, 3);
    assert.match(hits[0] ?? '', /\[coupled-error-registries\] Inline HTTP status literal 404/);
    assert.match(hits[1] ?? '', /\[coupled-error-registries\] Inline HTTP status literal 409/);
    assert.match(hits[2] ?? '', /\[coupled-error-registries\] Unlinked error-code family "OrphanErrorCode"/);
  });

  it('wires into checkTotalCoupledRegistries as warn by default and violations under enforce', () => {
    withTempProject(
      {
        'src/errors.ts': `export type AuthErrorCode = 'UNAUTHORIZED'; export const boom = () => { throw new AuthError(401); };`,
      },
      (dir) => {
        const warnRes = checkTotalCoupledRegistries(ts, dir, { mode: 'warn' });
        assert.equal(warnRes.violations.length, 0);
        assert.equal(warnRes.warnings.length, 2);

        const enforceRes = checkTotalCoupledRegistries(ts, dir, { mode: 'enforce' });
        assert.equal(enforceRes.warnings.length, 0);
        assert.equal(enforceRes.violations.length, 2);
      },
    );
  });
});
