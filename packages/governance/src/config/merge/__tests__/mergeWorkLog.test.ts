import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_WORK_LOG_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { mergeWorkLogPolicy } from '../mergeWorkLog.ts';

describe('mergeWorkLogPolicy', () => {
  it('handles undefined, boolean toggles, and valid object overrides', () => {
    assert.equal(mergeWorkLogPolicy(DEFAULT_WORK_LOG_CONFIG), DEFAULT_WORK_LOG_CONFIG);
    assert.equal(mergeWorkLogPolicy(DEFAULT_WORK_LOG_CONFIG, false).enabled, false);

    const concise = mergeWorkLogPolicy(DEFAULT_WORK_LOG_CONFIG, {
      verbosity: 'concise',
      delimiter: '***',
      requireScriptLinks: false,
    });
    assert.equal(concise.enabled, true);
    assert.equal(concise.verbosity, 'concise');
    assert.equal(concise.delimiter, '***');
    assert.equal(concise.requireScriptLinks, false);
  });

  it('throws on unknown keys or invalid field types', () => {
    assert.throws(
      () => mergeWorkLogPolicy(DEFAULT_WORK_LOG_CONFIG, { extra: true } as never),
      /unknown property/,
    );
    assert.throws(
      () => mergeWorkLogPolicy(DEFAULT_WORK_LOG_CONFIG, { verbosity: 'loud' } as never),
      /verbosity must be/,
    );
    assert.throws(
      () => mergeWorkLogPolicy(DEFAULT_WORK_LOG_CONFIG, { requireScriptLinks: 'yes' } as never),
      /requireScriptLinks must be/,
    );
  });
});
