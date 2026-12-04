import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAndSortOrderItems } from '../dsa/lock-order';

describe('DSA: Canonical Lock Ordering (normalizeAndSortOrderItems)', () => {
  it('merges duplicate productIds and sorts lexicographically to prevent deadlocks', () => {
    const result = normalizeAndSortOrderItems([
      { productId: 'prod-c', quantity: 1 },
      { productId: 'prod-a', quantity: 2 },
      { productId: 'prod-c', quantity: 3 },
      { productId: 'prod-b', quantity: 1 },
    ]);

    assert.deepEqual(result, [
      { productId: 'prod-a', quantity: 2 },
      { productId: 'prod-b', quantity: 1 },
      { productId: 'prod-c', quantity: 4 },
    ]);
  });

  it('rejects non-positive or non-integer quantities', () => {
    assert.throws(() => normalizeAndSortOrderItems([{ productId: 'p1', quantity: 0 }]), /INVALID_ITEM/);
    assert.throws(() => normalizeAndSortOrderItems([{ productId: 'p1', quantity: -2 }]), /INVALID_ITEM/);
    assert.throws(() => normalizeAndSortOrderItems([{ productId: 'p1', quantity: 1.5 }]), /INVALID_ITEM/);
  });
});
