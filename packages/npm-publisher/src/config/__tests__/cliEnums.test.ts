import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  PUBLISH_CLI_COMMAND,
  PUBLISH_CLI_RESPONSE_TYPE,
  isPublishCliCommand,
  isPublishCliResponseType,
} from '../cliEnums.ts';

describe('cliEnums', () => {
  it('freezes PUBLISH_CLI_COMMAND and PUBLISH_CLI_RESPONSE_TYPE and validates members', () => {
    assert.equal(Object.isFrozen(PUBLISH_CLI_COMMAND), true);
    assert.equal(Object.isFrozen(PUBLISH_CLI_RESPONSE_TYPE), true);
    for (const val of Object.values(PUBLISH_CLI_COMMAND)) {
      assert.equal(isPublishCliCommand(val), true);
    }
    for (const val of Object.values(PUBLISH_CLI_RESPONSE_TYPE)) {
      assert.equal(isPublishCliResponseType(val), true);
    }
    assert.equal(isPublishCliCommand('unknown-cmd'), false);
    assert.equal(isPublishCliResponseType('UNKNOWN_TYPE'), false);
  });
});
