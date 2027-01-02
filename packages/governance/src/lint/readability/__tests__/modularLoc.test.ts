import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { computeFileLocMetric, countLogicalAstLoc, countModularLoc } from '../modularLoc.ts';

describe('modularLoc', () => {
  it('excludes contiguous leading import declarations and JSDoc blocks while keeping string/template JSDoc text', () => {
    const text = [
      "import fs from 'node:fs';",
      '',
      "import path from 'node:path';",
      '/** Leading JSDoc block',
      ' * describing exported helper.',
      ' */',
      'export const greet = (name: string): string => {',
      '  const doc = `/** not a jsdoc */`;',
      '  const str = "/** also not a jsdoc */";',
      '  return `${name}:${doc}:${str}`;',
      '};',
    ].join('\n');

    const sf = ts.createSourceFile('sample.ts', text, ts.ScriptTarget.Latest, true);
    const modularLoc = countModularLoc(ts, sf, text);
    assert.equal(modularLoc, 5);
  });

  it('keeps countLogicalAstLoc invariant when newlines are deleted and penalizes cramped single-line literals', () => {
    const formatted = [
      "import { a } from './a.ts';",
      'export const run = (x: number): number => {',
      '  try {',
      '    if (x > 0) {',
      '      return x + a;',
      '    }',
      '    return 0;',
      '  } catch {',
      '    return -1;',
      '  }',
      '};',
    ].join('\n');

    const collapsed = [
      "import { a } from './a.ts';",
      'export const run = (x: number): number => { try { if (x > 0) { return x + a; } return 0; } catch { return -1; } };',
    ].join('\n');

    const sfFormatted = ts.createSourceFile('formatted.ts', formatted, ts.ScriptTarget.Latest, true);
    const sfCollapsed = ts.createSourceFile('collapsed.ts', collapsed, ts.ScriptTarget.Latest, true);

    assert.equal(countLogicalAstLoc(ts, sfCollapsed), countLogicalAstLoc(ts, sfFormatted));

    const metricCollapsed = computeFileLocMetric(ts, sfCollapsed, collapsed);
    assert.equal(metricCollapsed.modularLoc, 1);
    assert.ok(metricCollapsed.effectiveLoc >= metricCollapsed.logicalAstLoc);
    assert.ok(metricCollapsed.effectiveLoc > 1);

    const crampedObj = 'export const cfg = { alpha: 1, beta: 2, gamma: 3, delta: 4, epsilon: 5, zeta: 6, eta: 7, theta: 8, iota: 9, kappa: 10, lambda: 11 };';
    const sfCramped = ts.createSourceFile('cramped.ts', crampedObj, ts.ScriptTarget.Latest, true);
    assert.ok(countLogicalAstLoc(ts, sfCramped) >= 5);
  });

  it('falls back to rawLoc when excludeImportsAndJsDoc is false', () => {
    const text = [
      "import fs from 'node:fs';",
      '',
      '/** Doc */',
      'export const x = 1;',
    ].join('\n');

    const sf = ts.createSourceFile('fallback.ts', text, ts.ScriptTarget.Latest, true);
    const metric = computeFileLocMetric(ts, sf, text, { excludeImportsAndJsDoc: false });
    assert.equal(metric.rawLoc, 4);
    assert.equal(metric.effectiveLoc, 4);
  });
});
