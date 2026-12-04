export interface OrderItemInput {
  productId: string;
  quantity: number;
}

/**
 * DSA: Canonical Lock Ordering + Deduplication
 * - Merges duplicate productIds in O(K) via HashMap.
 * - Sorts deterministically by productId ascending in O(K log K) so concurrent
 *   multi-item transactions always acquire InnoDB row locks in the exact same order,
 *   eliminating circular-wait deadlocks.
 */
export function normalizeAndSortOrderItems(items: OrderItemInput[]): OrderItemInput[] {
  const merged = new Map<string, number>();

  for (const item of items) {
    if (!item || typeof item.productId !== 'string' || item.productId.trim() === '') {
      throw new Error('INVALID_ITEM: productId không hợp lệ.');
    }
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty <= 0) {
      throw new Error(`INVALID_ITEM: Số lượng cho sản phẩm ${item.productId} phải là số nguyên dương.`);
    }
    const key = item.productId.trim();
    merged.set(key, (merged.get(key) || 0) + qty);
  }

  return Array.from(merged.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([productId, quantity]) => ({ productId, quantity }));
}
