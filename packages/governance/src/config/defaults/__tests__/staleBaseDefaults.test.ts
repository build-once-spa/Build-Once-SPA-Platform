import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  STALE_BASE_CLI_COMMAND,
  STALE_BASE_CLI_FLAG,
  STALE_BASE_HTTP_STATUS,
  STALE_BASE_VALIDATOR_ID,
} from '../staleBaseCliDefaults.ts';
import {
  STALE_BASE_DEFAULT_REFS,
  STALE_BASE_FINDING_CODE,
  STALE_BASE_MODE,
  isStaleBaseMode,
} from '../staleBaseDefaults.ts';

describe('staleBaseDefaults', () => {
  it('freezes closed-world mode/refs/flags/status and validates StaleBaseMode at runtime', () => {
    assert.equal(Object.isFrozen(STALE_BASE_MODE), true);
    assert.equal(Object.isFrozen(STALE_BASE_DEFAULT_REFS), true);
    assert.equal(Object.isFrozen(STALE_BASE_CLI_FLAG), true);
    assert.equal(Object.isFrozen(STALE_BASE_HTTP_STATUS), true);
    assert.equal(STALE_BASE_FINDING_CODE, 'STALE_BASE_BRANCH');
    assert.equal(STALE_BASE_VALIDATOR_ID, 'stale-base-branch');
    assert.equal(STALE_BASE_CLI_COMMAND, 'check-stale-base');
    assert.equal(STALE_BASE_CLI_FLAG.ROOT, 'root');
    assert.equal(STALE_BASE_CLI_FLAG.CONFIG, 'config');
    assert.equal(STALE_BASE_CLI_FLAG.BASE, 'base');
    assert.equal(STALE_BASE_CLI_FLAG.HEAD, 'head');
    assert.equal(STALE_BASE_CLI_FLAG.MAX_COMMITS_BEHIND, 'max-commits-behind');
    assert.equal(STALE_BASE_CLI_FLAG.MAX_AGE_HOURS, 'max-age-hours');
    assert.equal(STALE_BASE_HTTP_STATUS.UNPROCESSABLE_ENTITY, 422);
    assert.equal(isStaleBaseMode(STALE_BASE_MODE.WARN), true);
    assert.equal(isStaleBaseMode(STALE_BASE_MODE.ERROR), true);
    assert.equal(isStaleBaseMode('off'), false);
    assert.equal(isStaleBaseMode(null), false);
    assert.equal(isStaleBaseMode(42), false);
  });
});
