import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkPairedGlobalListeners } from '../pairedGlobalListenersCheck.ts';

const runCheck = (code: string, isTest = false): string[] => {
  const sf = ts.createSourceFile('src/events.ts', code, ts.ScriptTarget.Latest, true);
  return checkPairedGlobalListeners(ts, sf, 'src/events.ts', isTest);
};

describe('checkPairedGlobalListeners (RFC-001-PAIRED-GLOBAL-LISTENERS)', () => {
  it('flags unpaired window.addEventListener and document.addEventListener in non-test files', () => {
    const code = [
      'export const bindEvents = (): void => {',
      "  window.addEventListener('resize', () => {});",
      "  document.addEventListener('visibilitychange', () => {});",
      '};',
    ].join('\n');

    const hits = runCheck(code);
    assert.equal(hits.length, 2);
    assert.ok(hits[0]?.includes("window.addEventListener('resize')"));
    assert.ok(hits[1]?.includes("document.addEventListener('visibilitychange')"));
    assert.ok(hits.every((h) => h.includes('RFC-001-PAIRED-GLOBAL-LISTENERS')));
  });

  it('flags mismatched event names or targets when removeEventListener does not pair', () => {
    const code = [
      "window.addEventListener('keydown', onKey);",
      "document.removeEventListener('keydown', onKey);",
      "window.removeEventListener('keyup', onKey);",
    ].join('\n');

    const hits = runCheck(code);
    assert.equal(hits.length, 1);
    assert.ok(hits[0]?.includes("window.addEventListener('keydown')"));
  });

  it('passes paired removeEventListener, { signal }, { once: true }, and test files with zero false positives', () => {
    const clean = [
      'export const bindAll = (controller: AbortController): (() => void) => {',
      '  const onResize = (): void => {};',
      '  const onKey = (): void => {};',
      "  window.addEventListener('resize', onResize);",
      "  window.addEventListener('keydown', onKey, { signal: controller.signal });",
      "  document.addEventListener('click', onKey, { once: true });",
      '  const opts = { signal: controller.signal };',
      "  document.addEventListener('visibilitychange', onKey, opts);",
      '  return () => {',
      "    window.removeEventListener('resize', onResize);",
      '  };',
      '};',
    ].join('\n');

    assert.deepEqual(runCheck(clean), []);
    assert.deepEqual(runCheck("window.addEventListener('resize', () => {});", true), []);
  });
});
