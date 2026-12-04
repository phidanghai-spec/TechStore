import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { encodeProductCursor, decodeProductCursor } from '../dsa/cursor';
import { selectTopK } from '../dsa/min-heap';
import { PrefixTrie } from '../dsa/trie';

describe('DSA: Keyset Cursor Codec', () => {
  it('round-trips createdAt and id losslessly', () => {
    const now = new Date('2026-12-05T01:00:00.000Z');
    const encoded = encodeProductCursor({ createdAt: now, id: 'prod-123' });
    const decoded = decodeProductCursor(encoded);

    assert.ok(decoded);
    assert.equal(decoded.id, 'prod-123');
    assert.equal(decoded.createdAt.toISOString(), now.toISOString());
  });

  it('returns null for malformed cursors', () => {
    assert.equal(decodeProductCursor('not-valid-base64!!!'), null);
    assert.equal(decodeProductCursor(Buffer.from('{}').toString('base64url')), null);
  });
});

describe('DSA: MinHeap selectTopK', () => {
  it('returns top K highest-scoring items in descending order in O(M log K)', () => {
    const nums = [5, 1, 9, 3, 12, 7, 15, 2, 10];
    const top3 = selectTopK(nums, 3, (a, b) => a - b);
    assert.deepEqual(top3, [15, 12, 10]);
  });
});

describe('DSA: PrefixTrie + MinHeap Autocomplete', () => {
  it('matches Vietnamese accentless prefixes and ranks by score via MinHeap', () => {
    const trie = new PrefixTrie(32);
    trie.insert(
      { id: '1', name: 'Điện thoại iPhone 16 Pro', slug: 'iphone-16-pro', price: 29000000, image: '', category: 'Điện thoại', score: 1200 },
      'Điện thoại iPhone 16 Pro Apple'
    );
    trie.insert(
      { id: '2', name: 'Điện thoại Samsung S25', slug: 'samsung-s25', price: 25000000, image: '', category: 'Điện thoại', score: 800 },
      'Điện thoại Samsung S25'
    );
    trie.insert(
      { id: '3', name: 'iPhone 15 Cũ', slug: 'iphone-15', price: 15000000, image: '', category: 'Điện thoại', score: 500 },
      'iPhone 15 Apple'
    );

    const results = trie.search('dien thoai iph', 5);
    assert.equal(results.length, 1);
    assert.equal(results[0].id, '1');

    const appleResults = trie.search('iph', 2);
    assert.deepEqual(appleResults.map((r) => r.id), ['1', '3']);
  });
});
