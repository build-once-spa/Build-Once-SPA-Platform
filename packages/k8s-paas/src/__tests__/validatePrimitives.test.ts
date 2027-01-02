import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { WorkloadDiagnostic } from '../types.ts';
import {
  isNonEmptyString,
  isPlainRecord,
  isValidDnsLabel,
  validateStringMap,
} from '../validatePrimitives.ts';

describe('validatePrimitives', () => {
  it('checks plain records, non-empty strings, DNS labels, and secret-free string maps', () => {
    assert.equal(isPlainRecord({ a: 1 }), true);
    assert.equal(isPlainRecord([]), false);
    assert.equal(isNonEmptyString('ok'), true);
    assert.equal(isNonEmptyString('  '), false);
    assert.equal(isValidDnsLabel('media-web'), true);
    assert.equal(isValidDnsLabel('Bad_Name'), false);

    const errors: WorkloadDiagnostic[] = [];
    const safe = validateStringMap({ LOG_LEVEL: 'info' }, 'variables', errors, true);
    assert.deepEqual(safe, { LOG_LEVEL: 'info' });
    assert.equal(errors.length, 0);

    validateStringMap({ DB_PASSWORD: 'secret' }, 'variables', errors, true);
    assert.equal(errors[0]?.code, 'SECRET_LEAK');
  });
});
