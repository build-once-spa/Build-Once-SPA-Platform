import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { diffApiSurface } from '../diffApiSurface.ts';
import { extractApiSurface } from '../extractApiSurface.ts';

describe('diffApiSurface', () => {
  it('classifies removed exports, narrowed params, return changes, and removed members as major breaking', () => {
    const before = extractApiSurface({
      dtsContent: `
export declare function greet(name: string, polite?: boolean): string;
export interface Config { readonly url: string; retries?: number; }
export declare const LEGACY_FLAG: boolean;
`,
    });
    const after = extractApiSurface({
      dtsContent: `
export declare function greet(name: string, polite: boolean): number;
export interface Config { url: string; timeout: number; }
`,
    });

    const report = diffApiSurface(before, after);
    assert.equal(report.recommendedBump, 'major');
    assert.equal(report.breaking, true);
    assert.equal(report.summary.removed, 1);

    const kinds = report.changes.map((c) => `${c.symbol}:${c.kind}`);
    assert.ok(kinds.includes('LEGACY_FLAG:removed-export'));
    assert.ok(kinds.includes('greet:parameter-type-changed'));
    assert.ok(kinds.includes('greet:return-type-changed'));
    assert.ok(kinds.includes('Config:member-removed'));
    assert.ok(kinds.includes('Config:member-added'));
    assert.ok(kinds.includes('Config:readonly-changed'));
  });

  it('classifies new exports, optional params, and optional members as minor non-breaking', () => {
    const before = extractApiSurface({
      dtsContent: `
export declare function ping(host: string): Promise<boolean>;
export interface Options { retries?: number; }
`,
    });
    const after = extractApiSurface({
      dtsContent: `
/** @deprecated Use pingV2 */
export declare function ping(host: string, timeoutMs?: number): Promise<boolean>;
export declare function pingV2(host: string): Promise<boolean>;
export interface Options { retries?: number; label?: string; }
`,
    });

    const report = diffApiSurface(before, after);
    assert.equal(report.recommendedBump, 'minor');
    assert.equal(report.breaking, false);
    assert.equal(report.summary.added, 1);
    assert.equal(report.summary.breaking, 0);
    assert.deepEqual(report.deprecations, [{ symbol: 'ping', reason: 'Use pingV2' }]);
  });

  it('returns none when comments or formatting change without API surface impact', () => {
    const before = extractApiSurface({ dtsContent: '// v1\nexport declare const VERSION: string;' });
    const after = extractApiSurface({ dtsContent: '/* v2 */\nexport declare const VERSION : string;' });

    const report = diffApiSurface(before, after);
    assert.equal(report.recommendedBump, 'none');
    assert.equal(report.breaking, false);
    assert.deepEqual(report.changes, []);
  });
});
