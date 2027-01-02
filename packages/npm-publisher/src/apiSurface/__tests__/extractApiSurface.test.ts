import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ApiSurfaceError } from '../errors.ts';
import { extractApiSurface } from '../extractApiSurface.ts';

describe('extractApiSurface', () => {
  it('extracts sorted functions, interfaces, classes, types, constants, enums, and @deprecated tags', () => {
    const dts = `
/** @deprecated Use createClientV2 instead */
export declare function createClient(url: string, opts?: { timeout: number }): Promise<void>;
export declare const DEFAULT_TIMEOUT: number;
export interface ClientOptions {
  readonly baseUrl: string;
  retries?: number;
}
export declare class Client {
  connect(token: string): void;
  readonly id: string;
}
export type Channel = 'dev' | 'stg' | 'prd';
export declare enum Status {
  Ready = "ready",
  Failed = "failed"
}
`;
    const snap = extractApiSurface({
      dtsContent: dts,
      entryFile: 'dist/index.d.ts',
      packageName: '@acme/sdk',
    });

    assert.equal(snap.schemaVersion, '1.0.0');
    assert.equal(snap.packageName, '@acme/sdk');
    assert.equal(snap.entryFile, 'dist/index.d.ts');
    assert.deepEqual(snap.exports.map((e) => e.name), [
      'Channel',
      'Client',
      'ClientOptions',
      'DEFAULT_TIMEOUT',
      'Status',
      'createClient',
    ]);

    const fn = snap.exports.find((e) => e.name === 'createClient');
    assert.equal(fn?.kind, 'function');
    assert.equal(fn?.returnType, 'Promise<void>');
    assert.equal(fn?.deprecated, 'Use createClientV2 instead');
    assert.equal(fn?.parameters?.length, 2);
    assert.equal(fn?.parameters?.[1]?.optional, true);

    const iface = snap.exports.find((e) => e.name === 'ClientOptions');
    assert.deepEqual(iface?.members, [
      {
        name: 'baseUrl',
        optional: false,
        readonly: true,
        type: 'string',
      },
      {
        name: 'retries',
        optional: true,
        readonly: false,
        type: 'number',
      },
    ]);
  });

  it('produces identical snapshots regardless of declaration order or formatting whitespace', () => {
    const a = extractApiSurface({ dtsContent: 'export declare const B: string;\nexport declare const A: number;' });
    const b = extractApiSurface({ dtsContent: 'export declare const   A : number;\nexport declare const B : string ;' });
    assert.deepEqual(a, b);
  });

  it('throws INVALID_DTS_INPUT on empty declaration input', () => {
    assert.throws(
      () => extractApiSurface({ dtsContent: '   \n  ' }),
      (err: unknown) => err instanceof ApiSurfaceError && err.code === 'INVALID_DTS_INPUT',
    );
  });
});
