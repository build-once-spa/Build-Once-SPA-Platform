import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SophAttributionValidationError } from '../sophConfig.ts';
import { SOPH_ATTRIBUTION_ERROR_CODE } from '../sophLanguageRegistries.ts';
import { SOPH_ATTRIBUTION_SCHEMA_VERSION } from '../sophRegistries.ts';
import { SOPH_ATTRIBUTION_REPORT_JSON_SCHEMA, validateSophAttributionInput } from '../sophSchema.ts';

describe('sophSchema', () => {
  it('validates conforming input payloads and exposes Draft 2020-12 JSON Schema', () => {
    assert.equal(SOPH_ATTRIBUTION_REPORT_JSON_SCHEMA.properties.schemaVersion.const, SOPH_ATTRIBUTION_SCHEMA_VERSION);

    const parsed = validateSophAttributionInput({
      schemaVersion: '1.0',
      scope: 'ci-check',
      config: { assistedPenaltyRate: 0.4, failOnNetRegression: true },
      firstAuthorMap: { 'src/a.ts': 'alice' },
      changes: [{
        filePath: 'src/a.ts',
        authorId: 'bob',
        isNewFile: false,
        sophDelta: 3,
      }],
    });

    assert.equal(parsed.scope, 'ci-check');
    assert.equal(parsed.changes.length, 1);
    assert.equal(parsed.config?.assistedPenaltyRate, 0.4);
  });

  it('rejects unsupported schemaVersion, non-array changes, and malformed entries', () => {
    assert.throws(
      () =>
        validateSophAttributionInput({
          schemaVersion: '9.9',
          scope: 'bad',
          firstAuthorMap: {},
          changes: [],
        }),
      (err: unknown) =>
        err instanceof SophAttributionValidationError &&
        err.code === SOPH_ATTRIBUTION_ERROR_CODE.UNSUPPORTED_SCHEMA,
    );

    assert.throws(
      () => validateSophAttributionInput({ scope: 'bad', firstAuthorMap: {}, changes: 'nope' }),
      SophAttributionValidationError,
    );

    assert.throws(
      () =>
        validateSophAttributionInput({
          scope: 'bad',
          firstAuthorMap: {},
          changes: [{ filePath: 'src/a.ts', authorId: 'alice', language: 'fortran' }],
        }),
      SophAttributionValidationError,
    );
  });
});
