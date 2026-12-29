import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_REUSABLE_GATE_REF } from '#create-app/config';

describe('config', () => {
  it('pins reusable PR merge gate to @main', () => {
    assert.match(DEFAULT_REUSABLE_GATE_REF, /reusable-pr-merge-gate\.yml@main$/);
  });
});
