import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectSophLanguage, scoreLanguageSophistication } from '../sophLanguagePatterns.ts';
import { SOPH_LANGUAGE } from '../sophLanguageRegistries.ts';

describe('sophLanguagePatterns', () => {
  it('detects languages from file extensions and honors explicit overrides', () => {
    assert.equal(detectSophLanguage('src/index.ts'), SOPH_LANGUAGE.TYPESCRIPT);
    assert.equal(detectSophLanguage('lib/app.mjs'), SOPH_LANGUAGE.JAVASCRIPT);
    assert.equal(detectSophLanguage('ml/train.py'), SOPH_LANGUAGE.PYTHON);
    assert.equal(detectSophLanguage('cmd/main.go'), SOPH_LANGUAGE.GO);
    assert.equal(detectSophLanguage('src/Main.java'), SOPH_LANGUAGE.JAVA);
    assert.equal(detectSophLanguage('src/lib.rs'), SOPH_LANGUAGE.RUST);
    assert.equal(detectSophLanguage('README.md'), SOPH_LANGUAGE.UNKNOWN);
    assert.equal(detectSophLanguage('README.md', SOPH_LANGUAGE.PYTHON), SOPH_LANGUAGE.PYTHON);
  });

  it('scores language-aware positive and negative patterns deterministically', () => {
    const pyGood = scoreLanguageSophistication(
      SOPH_LANGUAGE.PYTHON,
      '@dataclass\nclass Item:\n    pass\ndef run(x: int) -> bool:\n    return True',
    );
    assert.equal(pyGood.score, 2.5);
    assert.deepEqual(pyGood.matchedPatterns, ['py:type-hint-return', 'py:dataclass']);

    const rsBad = scoreLanguageSophistication(SOPH_LANGUAGE.RUST, 'let x = val.unwrap(); // TODO');
    assert.equal(rsBad.score, -1.5);
    assert.deepEqual(rsBad.matchedPatterns, ['rs:anti-unwrap', 'anti:todo-fixme']);
  });
});
