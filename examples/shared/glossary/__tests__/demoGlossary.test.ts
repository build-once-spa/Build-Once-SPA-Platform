import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BIO_GLOSSARY,
  CLINICAL_GLOSSARY,
  FINANCE_GLOSSARY,
  buildGlossaryDictionary,
  ensureGlossaryElementsRegistered,
  renderDemoGlossaryPanel,
} from '../demoGlossary.ts';

describe('examples/shared demoGlossary', () => {
  it('builds dictionaries, registers elements safely in Node, and renders escaped glossary HTML', () => {
    const dict = buildGlossaryDictionary([
      {
        term: 'SHA-256',
        formalExpansion: 'Digest',
        plainLanguage: 'Fingerprint <tag>',
        aliases: ['hash'],
      },
    ]);
    assert.equal(dict['sha-256']?.term, 'SHA-256');
    assert.ok(CLINICAL_GLOSSARY['abac']);
    assert.ok(FINANCE_GLOSSARY['pnl']);
    assert.ok(BIO_GLOSSARY['glsl']);

    ensureGlossaryElementsRegistered();
    const html = renderDemoGlossaryPanel(dict, 'Glossary', 'Plain English');
    assert.ok(html.includes('Fingerprint &lt;tag&gt;'));
    assert.ok(html.includes('(1 terms)'));
  });
});
