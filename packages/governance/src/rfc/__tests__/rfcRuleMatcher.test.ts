import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  classifyAstViolation,
  isLineAllowed,
  matchesGlobPatterns,
  parseViolationLocation,
} from '../rfcRuleMatcher.ts';

describe('rfcRuleMatcher', () => {
  it('matches glob patterns with includes/excludes and parses violation locations', () => {
    assert.equal(matchesGlobPatterns('packages/gov/src/a.ts', ['packages/**/*.ts'], ['**/__tests__/**']), true);
    assert.equal(matchesGlobPatterns('packages/gov/src/__tests__/a.test.ts', ['packages/**/*.ts'], ['**/__tests__/**']), false);

    assert.deepEqual(parseViolationLocation('src/a.ts:12: bad code'), {
      file: 'src/a.ts',
      line: 12,
      message: 'bad code',
    });
    assert.deepEqual(parseViolationLocation('src/a.ts: bad code'), {
      file: 'src/a.ts',
      line: 1,
      message: 'bad code',
    });
  });

  it('classifies AST violation strings and validates rfc-allow reason comments', () => {
    assert.equal(classifyAstViolation('src/a.ts:1: explicit any keyword is forbidden'), 'no-any');
    assert.equal(classifyAstViolation('src/a.ts:1: missing mirrored unit test (RFC-001-GRANULAR-COLOCATED-UNIT-TESTS)'), 'granular-colocated-unit-tests');
    assert.equal(classifyAstViolation('src/a.ts:1: missing required SPA entry file main.ts (RFC-001-SPA-SRC-TOPOLOGY)'), 'spa-src-topology');
    assert.equal(classifyAstViolation('src/a.ts:2: upward layer import (RFC-001-SPA-LAYER-BOUNDARIES)'), 'spa-layer-boundaries');
    assert.equal(classifyAstViolation('src/a.ts:1: DOM global (RFC-001-DETERMINISTIC-MODULE-PLACEMENT)'), 'deterministic-module-placement');
    assert.equal(classifyAstViolation('src/a:1: island (RFC-001-PLACEMENT-COHESION)'), 'placement-cohesion');
    assert.equal(classifyAstViolation('src/a.ts:1: [regex-discipline] Stateful /g regex'), 'no-stateful-global-regex');
    assert.equal(classifyAstViolation('src/a.ts:1: [coupled-error-registries] Unlinked error-code family'), 'coupled-error-registries');
    assert.equal(classifyAstViolation('unrelated message'), null);

    assert.equal(isLineAllowed('RFC-001-NO-ANY', '// rfc-allow RFC-001-NO-ANY: justified reason'), true);
    assert.equal(isLineAllowed('RFC-001-NO-ANY', '// rfc-allow RFC-001-NO-ANY:'), false);
    assert.equal(isLineAllowed('RFC-001-NO-ANY', undefined), false);
  });
});
