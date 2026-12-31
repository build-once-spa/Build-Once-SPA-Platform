import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  isPolyglotCoverageFormat,
  isPolyglotLinterKind,
  POLYGLOT_COVERAGE_FORMAT,
  POLYGLOT_LINTER_KIND,
} from '../ingestRegistries.ts';

describe('ingestRegistries', () => {
  it('validates closed-world coverage formats and native linter kinds', () => {
    assert.equal(isPolyglotCoverageFormat(POLYGLOT_COVERAGE_FORMAT.LCOV), true);
    assert.equal(isPolyglotCoverageFormat(POLYGLOT_COVERAGE_FORMAT.JACOCO), true);
    assert.equal(isPolyglotCoverageFormat(POLYGLOT_COVERAGE_FORMAT.COBERTURA), true);
    assert.equal(isPolyglotCoverageFormat('v8'), false);

    assert.equal(isPolyglotLinterKind(POLYGLOT_LINTER_KIND.GO_VET), true);
    assert.equal(isPolyglotLinterKind(POLYGLOT_LINTER_KIND.RUFF), true);
    assert.equal(isPolyglotLinterKind(POLYGLOT_LINTER_KIND.SPOTBUGS), true);
    assert.equal(isPolyglotLinterKind('eslint'), false);
  });
});
