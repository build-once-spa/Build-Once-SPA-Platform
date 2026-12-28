import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { DEFAULT_STRICT_HYGIENE_CONFIG } from '#config/defaults/lintDefaults.ts';
import { checkStrictHygiene } from '../strictHygieneChecks.ts';

function runStrict(code: string, relPath = 'src/views/card.ts', mode: 'off' | 'enforce' = 'enforce'): string[] {
  const sf = ts.createSourceFile(relPath, code, ts.ScriptTarget.Latest, true);
  return checkStrictHygiene({
    ts,
    sf,
    text: code,
    lines: code.split('\n'),
    relPath,
    inPlatform: false,
    allowCast: false,
    policy: { ...DEFAULT_STRICT_HYGIENE_CONFIG, mode },
  });
}

describe('checkStrictHygiene', () => {
  it('flags non-null assertions, unsafe casts, comment-only catch, matchMedia, inline styles, and hex colors', () => {
    const code = [
      'export function render(v?: string): string {',
      '  const len = v!.length;',
      '  const cast = (len as string);',
      '  try { window.matchMedia("(min-width: 600px)"); } catch { /* ignore */ }',
      '  return `<div style="color: #ff00aa">${cast}</div>`;',
      '}',
    ].join('\n');

    const hits = runStrict(code);
    assert.ok(hits.some((h) => h.includes('RFC-001-NO-NON-NULL')));
    assert.ok(hits.some((h) => h.includes('RFC-001-NO-UNSAFE-CAST')));
    assert.ok(hits.some((h) => h.includes('RFC-001-NO-EMPTY-CATCH')));
    assert.ok(hits.some((h) => h.includes('RFC-001-ZERO-PLATFORM-LEAK')));
    assert.ok(hits.some((h) => h.includes('RFC-005-NO-INLINE-STYLES')));
    assert.ok(hits.some((h) => h.includes('RFC-005-THEME-TOKENS')));

    assert.deepEqual(runStrict(code, 'src/views/card.ts', 'off'), []);
  });

  it('permits as const, widening to unknown, and rfc-allow exemptions', () => {
    const ok = [
      'export const CFG = { a: 1 } as const;',
      'export const U = (CFG as unknown);',
      '// rfc-allow RFC-001-NO-EMPTY-CATCH: intentional no-op in test helper',
      'try { console.log(U); } catch { /* intentional */ }',
    ].join('\n');
    assert.deepEqual(runStrict(ok, 'src/core/util.ts'), []);
  });
});
