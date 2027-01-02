import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  renderPromptCorrectionsTemplate,
  renderSemanticEquivalencesTemplate,
  validatePromptCorrectionsMarkdown,
  validateSemanticEquivalences,
} from '../provenanceLedger.ts';

describe('provenance/provenanceLedger', () => {
  it('renders and validates clean semantic equivalences and prompt corrections templates', () => {
    const equivJson = renderSemanticEquivalencesTemplate([
      { alias: 'check safety before publish', canonical: 'audit-publish-safety' },
    ]);
    const parsedEquiv = validateSemanticEquivalences(equivJson);
    assert.equal(parsedEquiv.schemaVersion, '1.0');
    assert.equal(parsedEquiv.entries.length, 1);

    const md = renderPromptCorrectionsTemplate([
      {
        date: '2026-12-28',
        paraphrase: 'Always validate provenance schemas',
        status: 'covered -> provenance/types.ts',
      },
    ]);
    const rows = validatePromptCorrectionsMarkdown(md);
    assert.equal(rows.length, 1);
    assert.equal(rows[0]?.date, '2026-12-28');

    const emptyMd = renderPromptCorrectionsTemplate();
    assert.deepEqual(validatePromptCorrectionsMarkdown(emptyMd), []);
  });

  it('rejects malformed schemas, invalid rows, and unsafe secrets/paths', () => {
    assert.throws(() => validateSemanticEquivalences({ schemaVersion: '2.0', entries: [] }), /schemaVersion/);
    assert.throws(() => validateSemanticEquivalences({ schemaVersion: '1.0', entries: [{ alias: '', canonical: 'x' }] }), /non-empty/);

    const fakeToken = ['ghp', 'fixtureToken99999999999999'].join('_');
    assert.throws(
      () => validateSemanticEquivalences({ schemaVersion: '1.0', entries: [{ alias: fakeToken, canonical: 'x' }] }),
      /Unsafe provenance/,
    );

    const fakePath = ['/Us', 'ers/alice/secret'].join('');
    assert.throws(() => validatePromptCorrectionsMarkdown(`| Date | P | S |\n| :--- | :--- | :--- |\n| 2026-12-28 | ${fakePath} | ok |`), /workstation paths/);
    assert.throws(() => validatePromptCorrectionsMarkdown('# No table here'), /missing/);
    assert.throws(() => validatePromptCorrectionsMarkdown('| Date | P | S |\n| :--- | :--- | :--- |\n| bad-date | ok | ok |'), /Invalid prompt corrections/);
  });
});
