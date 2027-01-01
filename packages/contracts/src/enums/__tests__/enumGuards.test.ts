import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createEnumGuard, createEnumParser, freezeEnumValues } from '../index.ts';

const SAMPLE_ROLE = Object.freeze({
  ADMIN: 'admin',
  VIEWER: 'viewer',
  VIEWER_ALIAS: 'viewer',
} as const);

describe('contracts/enums (enumGuards)', () => {
  it('freezeEnumValues returns a frozen deduplicated array of enum values', () => {
    const values = freezeEnumValues(SAMPLE_ROLE);
    assert.ok(Object.isFrozen(values));
    assert.deepEqual(values, ['admin', 'viewer']);
  });

  it('createEnumGuard narrows unknown values strictly to enum members', () => {
    const isSampleRole = createEnumGuard(SAMPLE_ROLE);
    assert.equal(isSampleRole('admin'), true);
    assert.equal(isSampleRole('viewer'), true);
    assert.equal(isSampleRole('ADMIN'), false);
    assert.equal(isSampleRole('guest'), false);
    assert.equal(isSampleRole(null), false);
    assert.equal(isSampleRole(42), false);
  });

  it('createEnumParser returns matched value, undefined, or fallback cleanly', () => {
    const parseSampleRole = createEnumParser(SAMPLE_ROLE);
    assert.equal(parseSampleRole('admin'), 'admin');
    assert.equal(parseSampleRole('unknown'), undefined);
    assert.equal(parseSampleRole(undefined), undefined);
    assert.equal(parseSampleRole('unknown', SAMPLE_ROLE.VIEWER), 'viewer');
    assert.equal(parseSampleRole(123, SAMPLE_ROLE.ADMIN), 'admin');
  });
});
