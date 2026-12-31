import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { EVENT_BUS_METHOD, isEventBusMethod } from '../enums.ts';

describe('@build-once-spa/contracts/events enums', () => {
  it('freezes EVENT_BUS_METHOD and validates values with isEventBusMethod', () => {
    assert.equal(Object.isFrozen(EVENT_BUS_METHOD), true);
    assert.equal(isEventBusMethod(EVENT_BUS_METHOD.EMIT), true);
    assert.equal(isEventBusMethod('unknown'), false);
  });
});
