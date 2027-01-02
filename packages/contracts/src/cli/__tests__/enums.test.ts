import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CLI_OUTPUT_FORMAT,
  CLI_RESPONSE_TYPE,
  isCliOutputFormat,
  isCliResponseType,
  isStdioMode,
  STDIO_MODE,
} from '../enums.ts';

describe('@build-once-spa/contracts/cli enums', () => {
  it('freezes CLI_RESPONSE_TYPE and validates values with isCliResponseType', () => {
    assert.equal(Object.isFrozen(CLI_RESPONSE_TYPE), true);
    assert.equal(isCliResponseType(CLI_RESPONSE_TYPE.OK), true);
    assert.equal(isCliResponseType(CLI_RESPONSE_TYPE.USAGE_ERROR), true);
    assert.equal(isCliResponseType('OTHER'), false);
    assert.equal(isCliResponseType(null), false);
  });

  it('freezes CLI_OUTPUT_FORMAT and validates values with isCliOutputFormat', () => {
    assert.equal(Object.isFrozen(CLI_OUTPUT_FORMAT), true);
    assert.equal(isCliOutputFormat(CLI_OUTPUT_FORMAT.JSON), true);
    assert.equal(isCliOutputFormat(CLI_OUTPUT_FORMAT.MARKDOWN), true);
    assert.equal(isCliOutputFormat('yaml'), false);
    assert.equal(isCliOutputFormat(42), false);
  });

  it('freezes STDIO_MODE and validates values with isStdioMode', () => {
    assert.equal(Object.isFrozen(STDIO_MODE), true);
    assert.equal(isStdioMode(STDIO_MODE.PIPE), true);
    assert.equal(isStdioMode(STDIO_MODE.IGNORE), true);
    assert.equal(isStdioMode(STDIO_MODE.INHERIT), true);
    assert.equal(isStdioMode('overlapped'), false);
    assert.equal(isStdioMode(null), false);
  });
});
