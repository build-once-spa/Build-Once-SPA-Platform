import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createDisposalStack, resolvePageHideTarget } from '../disposalStack.ts';
import type { PageHideTargetLike } from '../types.ts';

describe('app-boot disposalStack', () => {
  it('drains registered callbacks in strict LIFO order', async () => {
    const stack = createDisposalStack();
    const order: string[] = [];

    stack.push(() => { order.push('first'); });
    stack.push(async () => {
      await Promise.resolve();
      order.push('second');
    });
    stack.push(() => { order.push('third'); });

    assert.equal(stack.size(), 3);
    await stack.drainLifo();
    assert.deepEqual(order, ['third', 'second', 'first']);
    assert.equal(stack.size(), 0);
  });

  it('continues draining remaining LIFO callbacks if one throws and rethrows first error', async () => {
    const stack = createDisposalStack();
    const order: string[] = [];

    stack.push(() => { order.push('first'); });
    stack.push(() => {
      order.push('second-throws');
      throw new Error('cleanup boom');
    });
    stack.push(() => { order.push('third'); });

    await assert.rejects(() => stack.drainLifo(), /cleanup boom/);
    assert.deepEqual(order, ['third', 'second-throws', 'first']);
    assert.equal(stack.size(), 0);
  });

  it('resolves pageHideTarget safely in SSR/Node and with explicit targets', () => {
    assert.equal(resolvePageHideTarget(), undefined);
    assert.equal(resolvePageHideTarget(null), undefined);

    const mockTarget: PageHideTargetLike = {
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    assert.equal(resolvePageHideTarget(mockTarget), mockTarget);
  });
});
