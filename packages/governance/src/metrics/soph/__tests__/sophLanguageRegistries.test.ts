import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  SOPH_ATTRIBUTION_ERROR_CODE,
  SOPH_LANGUAGE,
  isSophAttributionErrorCode,
  isSophLanguage,
} from '../sophLanguageRegistries.ts';

describe('sophLanguageRegistries', () => {
  it('exposes frozen languages and error codes with type guards', () => {
    assert.equal(Object.isFrozen(SOPH_LANGUAGE), true);
    assert.equal(Object.isFrozen(SOPH_ATTRIBUTION_ERROR_CODE), true);
    assert.equal(isSophLanguage('typescript'), true);
    assert.equal(isSophLanguage('rust'), true);
    assert.equal(isSophLanguage('cobol'), false);
    assert.equal(isSophAttributionErrorCode('MISSING_FIRST_AUTHOR'), true);
    assert.equal(isSophAttributionErrorCode('OTHER'), false);
  });
});
