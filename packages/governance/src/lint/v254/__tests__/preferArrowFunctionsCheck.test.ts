import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_FUNCTIONS_CONFIG } from '#config/defaults/lintDefaults.ts';
import type { ResolvedLintFunctionsConfig } from '#config/types/lintPolicy.ts';
import { checkPreferArrowFunctions } from '../preferArrowFunctionsCheck.ts';

const runOnCode = (code: string, overrides: Partial<ResolvedLintFunctionsConfig> = {}, relPath = 'src/sample.ts'): string[] => {
  const sf = ts.createSourceFile(relPath, code, ts.ScriptTarget.Latest, true);
  return checkPreferArrowFunctions(ts, sf, code, relPath, {
    ...DEFAULT_FUNCTIONS_CONFIG,
    mode: 'enforce',
    ...overrides,
  });
};

describe('lint/v254 preferArrowFunctionsCheck', () => {
  it('progressively enforces continuous strictness thresholds 0.0 -> 0.25 -> 0.50 -> 0.75', () => {
    const sample = [
      'const items = [1, 2].map(function (x) { return x + 1; });',
      'function internalHelper(x: number): number { return x * 2; }',
      'export function publicHelper(x: number): number { return x + internalHelper(x) + items.length; }',
    ].join('\n');

    assert.equal(runOnCode(sample, { strictness: 0.0 }).length, 0);
    assert.equal(runOnCode(sample, { strictness: 0.25 }).length, 1);
    assert.equal(runOnCode(sample, { strictness: 0.5 }).length, 2);
    assert.equal(runOnCode(sample, { strictness: 0.75 }).length, 3);
  });

  it('preserves explicit structural exceptions (classMethods, generators, overloads, asserts, explicitThisParam, legacy)', () => {
    const exceptionsCode = [
      'export class CardElement { connectedCallback(): void {} }',
      'export function* streamIds(): Iterable<number> { yield 1; }',
      'export function parse(v: string): string;',
      'export function parse(v: number): number;',
      'export function parse(v: string | number): string | number { return v; }',
      'export function assertNonEmpty(v: unknown): asserts v is string { if (typeof v !== "string") throw new Error("bad"); }',
      'export function handleClick(this: { id: string }): string { return this.id; }',
    ].join('\n');

    assert.equal(runOnCode(exceptionsCode, { strictness: 0.75 }).length, 0);
    assert.equal(runOnCode(exceptionsCode, { strictness: 1.0 }).length, 1);

    const legacyCode = 'export function polyfill(): void {}';
    assert.equal(
      runOnCode(
        legacyCode,
        { strictness: 0.75, allowedCases: { ...DEFAULT_FUNCTIONS_CONFIG.allowedCases, legacyCompatGlobs: ['src/legacy/**'] } },
        'src/legacy/es2017Shim.ts',
      ).length,
      0,
    );
  });

  it('honors rfc-allow suppression comment and mode off', () => {
    const suppressed = [
      '// rfc-allow RFC-001-PREFER-ARROW-FUNCTIONS: external host callback contract',
      'export function hostHook(): number { return 1; }',
    ].join('\n');
    assert.equal(runOnCode(suppressed, { strictness: 0.75 }).length, 0);
    assert.equal(runOnCode('export function a(): number { return 1; }', { mode: 'off', strictness: 1.0 }).length, 0);
  });

  it('applies Math.max(strictness, newFilesStrictness) on new files while preserving existing strictness and allowedCases', () => {
    const sample = [
      'export class CardElement { connectedCallback(): void {} }',
      'export function* streamIds(): Iterable<number> { yield 1; }',
      'export function publicHelper(x: number): number { return x + 1; }',
      'export function handleClick(this: { id: string }): string { return this.id; }',
    ].join('\n');

    assert.equal(runOnCode(sample, {
      strictness: 0.25,
      newFilesStrictness: 1.0,
      newFiles: ['src/new.ts'],
    }, 'src/old.ts').length, 0);
    const newHits = runOnCode(sample, {
      strictness: 0.25,
      newFilesStrictness: 1.0,
      newFiles: ['src/new.ts'],
    }, 'src/new.ts');
    assert.equal(newHits.length, 2);
    assert.ok(newHits.every((hit) => hit.includes('strictness=1')));
    const capped = runOnCode(sample, {
      strictness: 0.75,
      newFilesStrictness: 0.25,
      newFiles: ['src/new.ts'],
    }, 'src/new.ts');
    assert.equal(capped.length, 1);
    assert.ok(capped[0]?.includes('strictness=0.75'));
  });
});
