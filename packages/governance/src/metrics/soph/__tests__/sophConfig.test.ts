import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_SOPH_ATTRIBUTION_CONFIG,
  SophAttributionValidationError,
  resolveSophAttributionConfig,
} from '../sophConfig.ts';
import { SOPH_ATTRIBUTION_ERROR_CODE } from '../sophLanguageRegistries.ts';

describe('sophConfig', () => {
  it('returns frozen defaults and validates rate bounds', () => {
    const defaults = resolveSophAttributionConfig();
    assert.equal(Object.isFrozen(defaults), true);
    assert.deepEqual(defaults, DEFAULT_SOPH_ATTRIBUTION_CONFIG);

    const custom = resolveSophAttributionConfig({ assistedPenaltyRate: 0.75, editorRewardRate: 0.5 });
    assert.equal(custom.assistedPenaltyRate, 0.75);
    assert.equal(custom.editorRewardRate, 0.5);

    assert.throws(
      () => resolveSophAttributionConfig({ assistedPenaltyRate: 1.5 }),
      (err: unknown) =>
        err instanceof SophAttributionValidationError &&
        err.code === SOPH_ATTRIBUTION_ERROR_CODE.INVALID_CONFIG,
    );

    assert.throws(
      () => resolveSophAttributionConfig({ editorRewardRate: -0.1 }),
      SophAttributionValidationError,
    );
  });
});
