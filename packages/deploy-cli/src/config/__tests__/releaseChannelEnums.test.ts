import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BUILT_IN_RELEASE_CHANNEL,
  RELEASE_CHANNEL_ERROR_CODE,
  isBuiltInReleaseChannel,
  isReleaseChannelErrorCode,
} from '../releaseChannelEnums.ts';

describe('@build-once-spa/deploy-cli releaseChannelEnums', () => {
  it('freezes release-channel enums and validates values with 1-line guards', () => {
    assert.equal(Object.isFrozen(BUILT_IN_RELEASE_CHANNEL), true);
    assert.equal(isBuiltInReleaseChannel(BUILT_IN_RELEASE_CHANNEL.PROD), true);
    assert.equal(isBuiltInReleaseChannel('qa'), false);

    assert.equal(Object.isFrozen(RELEASE_CHANNEL_ERROR_CODE), true);
    assert.equal(isReleaseChannelErrorCode(RELEASE_CHANNEL_ERROR_CODE.INVALID_SCHEMA), true);
    assert.equal(isReleaseChannelErrorCode('BAD'), false);
  });
});
