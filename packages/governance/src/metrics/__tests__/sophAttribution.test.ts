import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { attributeSophistication } from '../sophAttribution.ts';
import { SophAttributionValidationError } from '../soph/sophConfig.ts';
import { SOPH_ATTRIBUTION_ERROR_CODE } from '../soph/sophLanguageRegistries.ts';
import { SOPH_ATTRIBUTION_KIND, SOPH_ATTRIBUTION_SCHEMA_VERSION } from '../soph/sophRegistries.ts';

describe('sophAttribution', () => {
  it('separates introduced, own-modified, and other-modified deltas with assisted penalties and editor rewards', () => {
    const report = attributeSophistication({
      schemaVersion: SOPH_ATTRIBUTION_SCHEMA_VERSION,
      scope: 'pr-396-fixture',
      firstAuthorMap: {
        'src/owned.ts': 'alice',
        'src/legacy.ts': 'alice',
      },
      changes: [
        {
          filePath: 'src/newFeature.ts',
          authorId: 'bob',
          isNewFile: true,
          afterContent: 'export const isReady = (v: unknown): v is string => typeof v === "string";',
        },
        {
          filePath: 'src/owned.ts',
          authorId: 'alice',
          isNewFile: false,
          sophDelta: 2,
        },
        {
          filePath: 'src/legacy.ts',
          authorId: 'bob',
          isNewFile: false,
          beforeContent: 'const x = val as any;',
          afterContent: 'const x = Object.freeze({ ok: true }) satisfies { readonly ok: boolean };',
        },
      ],
    });

    assert.equal(report.ok, true);
    assert.equal(report.totals.filesAnalyzed, 3);
    assert.equal(report.totals.introducedCount, 1);
    assert.equal(report.totals.ownModifiedCount, 1);
    assert.equal(report.totals.otherModifiedCount, 1);

    const legacy = report.files.find((f) => f.filePath === 'src/legacy.ts');
    assert.ok(legacy);
    assert.equal(legacy.kind, SOPH_ATTRIBUTION_KIND.OTHER_MODIFIED);
    assert.equal(legacy.firstAuthorId, 'alice');
    assert.equal(legacy.sophDelta, 4.5);
    assert.equal(legacy.assistedPenalty, 2.25);
    assert.equal(legacy.editorReward, 1.125);

    const alice = report.authors.find((a) => a.authorId === 'alice');
    const bob = report.authors.find((a) => a.authorId === 'bob');
    assert.ok(alice);
    assert.ok(bob);
    assert.equal(alice.ownModifiedDelta, 2);
    assert.equal(alice.assistedPenaltyReceived, 2.25);
    assert.equal(alice.netAttributionScore, -0.25);
    assert.equal(bob.introducedDelta, 1.5);
    assert.equal(bob.otherModifiedDelta, 4.5);
    assert.equal(bob.editorRewardEarned, 1.125);
    assert.equal(bob.netAttributionScore, 7.125);
  });

  it('does not apply assisted penalty or editor reward when other-modified delta is <= 0', () => {
    const report = attributeSophistication({
      scope: 'regression-case',
      config: { failOnNetRegression: true },
      firstAuthorMap: { 'src/app.ts': 'alice' },
      changes: [{
        filePath: 'src/app.ts',
        authorId: 'bob',
        isNewFile: false,
        sophDelta: -2,
      }],
    });

    assert.equal(report.ok, false);
    assert.equal(report.totals.totalAssistedPenalty, 0);
    assert.equal(report.totals.totalEditorReward, 0);
  });

  it('supports disabled opt-out and fails closed on missing firstAuthorMap or invalid scope', () => {
    const disabled = attributeSophistication({
      scope: 'opt-out',
      config: { enabled: false },
      firstAuthorMap: {},
      changes: [{ filePath: 'src/a.ts', authorId: 'alice', sophDelta: -5 }],
    });
    assert.equal(disabled.ok, true);
    assert.equal(disabled.enabled, false);
    assert.equal(disabled.files.length, 0);

    assert.throws(
      () =>
        attributeSophistication({
          scope: 'strict-first-author',
          config: { requireFirstAuthorForModified: true },
          firstAuthorMap: {},
          changes: [{
            filePath: 'src/missing.ts',
            authorId: 'bob',
            isNewFile: false,
            sophDelta: 1,
          }],
        }),
      (err: unknown) =>
        err instanceof SophAttributionValidationError &&
        err.code === SOPH_ATTRIBUTION_ERROR_CODE.MISSING_FIRST_AUTHOR,
    );

    assert.throws(
      () => attributeSophistication({ scope: '   ', firstAuthorMap: {}, changes: [] }),
      SophAttributionValidationError,
    );
  });
});
