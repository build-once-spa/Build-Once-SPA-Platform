import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ENCAPSULATION_DEFAULTS,
  ENCAPSULATION_MODES,
  ENCAPSULATION_RULE_IDS,
  ENCAPSULATION_SCOPES,
} from '../constants.ts';

describe('encapsulation constants', () => {
  it('freezes canonical rule IDs, modes, scopes, and numeric ceilings', () => {
    assert.equal(ENCAPSULATION_RULE_IDS.NO_UNUSED_EXPORTS, 'RFC-001-NO-UNUSED-EXPORTS');
    assert.equal(ENCAPSULATION_MODES.ERROR, 'error');
    assert.equal(ENCAPSULATION_SCOPES.NEW_FILES, 'new-files');
    assert.equal(ENCAPSULATION_DEFAULTS.MAX_UPWARD_DEPTH, 2);
    assert.equal(ENCAPSULATION_DEFAULTS.MAX_VALUE_EXPORTS, 4);
  });
});
