import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LRUCache } from '../dsa/lru-cache';

describe('DSA: O(1) LRUCache (HashMap + Doubly Linked List)', () => {
  it('evicts the least recently used entry when capacity is exceeded', () => {
    const cache = new LRUCache<string, number>(2);
    cache.set('a', 1, 60_000);
    cache.set('b', 2, 60_000);

    // Promote 'a' to MRU so 'b' becomes LRU
    assert.equal(cache.get('a'), 1);

    cache.set('c', 3, 60_000);
    assert.equal(cache.get('b'), undefined);
    assert.equal(cache.get('a'), 1);
    assert.equal(cache.get('c'), 3);
    assert.equal(cache.size, 2);
  });

  it('expires entries after TTL and supports deleteByPrefix', async () => {
    const cache = new LRUCache<string, string>(5);
    cache.set('cache:home:1', 'v1', 60_000);
    cache.set('cache:home:2', 'v2', 60_000);
    cache.set('cache:product:1', 'p1', 60_000);
    cache.set('short', 'bye', 15);

    const removed = cache.deleteByPrefix('cache:home:');
    assert.equal(removed, 2);
    assert.equal(cache.get('cache:home:1'), undefined);
    assert.equal(cache.get('cache:product:1'), 'p1');

    await new Promise((r) => setTimeout(r, 30));
    assert.equal(cache.get('short'), undefined);
  });
});
