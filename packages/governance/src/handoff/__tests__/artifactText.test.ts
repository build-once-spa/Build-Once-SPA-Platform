import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  hasSubstantiveMarker,
  isSubstantive,
  meaningfulWords,
  okFromFindings,
} from '../artifactText.ts';

describe('artifactText', () => {
  it('extracts meaningful words, rejects placeholder filler, and checks marker lines', () => {
    assert.deepEqual(meaningfulWords('[PR #1](https://example.test/1) — tbd, ok!'), ['PR', 'ok']);
    assert.equal(isSubstantive('valid concrete step completed'), true);
    assert.equal(isSubstantive('todo fill me in later'), false);

    assert.equal(hasSubstantiveMarker('- **Stop conditions:**\nHalt if any downstream test fails.', /stop conditions/i), true);
    assert.equal(hasSubstantiveMarker('- **Stop conditions:**\n# Next Heading\nstuff', /stop conditions/i), false);

    assert.equal(okFromFindings([{ code: 'w', severity: 'warning', message: 'warn' }]), true);
    assert.equal(okFromFindings([{ code: 'e', severity: 'error', message: 'err' }]), false);
  });
});
