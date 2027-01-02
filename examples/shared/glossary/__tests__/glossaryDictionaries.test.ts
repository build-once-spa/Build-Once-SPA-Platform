import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BIO_GLOSSARY,
  CLINICAL_GLOSSARY,
  FINANCE_GLOSSARY,
  buildGlossaryDictionary,
} from '../glossaryDictionaries.ts';

describe('examples/shared glossaryDictionaries', () => {
  it('builds frozen glossary dictionaries for clinical, finance, and bio domains', () => {
    const custom = buildGlossaryDictionary([
      {
        term: 'Test-Term',
        plainLanguage: 'Plain explanation',
      },
    ]);
    assert.equal(custom['test-term']?.term, 'Test-Term');
    assert.ok(CLINICAL_GLOSSARY['abac']);
    assert.ok(FINANCE_GLOSSARY['pnl']);
    assert.ok(BIO_GLOSSARY['glsl']);
  });
});
