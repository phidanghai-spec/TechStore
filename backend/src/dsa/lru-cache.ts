interface LRUNode<K, V> {
  key: K;
  value: V;
  expiresAt: number;
  prev: LRUNode<K, V> | null;
  next: LRUNode<K, V> | null;
}

/**
 * DSA: O(1) LRU Cache (HashMap + Doubly Linked List) with per-key TTL
 * - head = Most Recently Used (MRU)
 * - tail = Least Recently Used (LRU), evicted in O(1) when capacity is exceeded
 */
export class LRUCache<K, V> {
  private readonly map = new Map<K, LRUNode<K, V>>();
  private head: LRUNode<K, V> | null = null;
  private tail: LRUNode<K, V> | null = null;

  constructor(private readonly capacity: number) {
    if (capacity <= 0) {
      throw new Error('LRUCache capacity must be positive');
    }
  }

  public get size(): number {
    return this.map.size;
  }

  public get(key: K): V | undefined {
    const node = this.map.get(key);
    if (!node) return undefined;

    if (Date.now() > node.expiresAt) {
      this.removeNode(node);
      this.map.delete(key);
      return undefined;
    }

    this.moveToHead(node);
    return node.value;
  }

  public set(key: K, value: V, ttlMs: number): void {
    const expiresAt = Date.now() + ttlMs;
    const existing = this.map.get(key);

    if (existing) {
      existing.value = value;
      existing.expiresAt = expiresAt;
      this.moveToHead(existing);
      return;
    }

    const newNode: LRUNode<K, V> = {
      key,
      value,
      expiresAt,
      prev: null,
      next: null,
    };

    this.map.set(key, newNode);
    this.addToHead(newNode);

    if (this.map.size > this.capacity) {
      const evicted = this.tail;
      if (evicted) {
        this.removeNode(evicted);
        this.map.delete(evicted.key);
      }
    }
  }

  public delete(key: K): boolean {
    const node = this.map.get(key);
    if (!node) return false;
    this.removeNode(node);
    this.map.delete(key);
    return true;
  }

  public deleteByPrefix(prefix: string): number {
    let removed = 0;
    for (const key of Array.from(this.map.keys())) {
      if (typeof key === 'string' && key.startsWith(prefix)) {
        this.delete(key);
        removed++;
      }
    }
    return removed;
  }

  public clear(): void {
    this.map.clear();
    this.head = null;
    this.tail = null;
  }

  private addToHead(node: LRUNode<K, V>): void {
    node.prev = null;
    node.next = this.head;
    if (this.head) {
      this.head.prev = node;
    }
    this.head = node;
    if (!this.tail) {
      this.tail = node;
    }
  }

  private removeNode(node: LRUNode<K, V>): void {
    if (node.prev) {
      node.prev.next = node.next;
    } else {
      this.head = node.next;
    }

    if (node.next) {
      node.next.prev = node.prev;
    } else {
      this.tail = node.prev;
    }

    node.prev = null;
    node.next = null;
  }

  private moveToHead(node: LRUNode<K, V>): void {
    if (this.head === node) return;
    this.removeNode(node);
    this.addToHead(node);
  }
}
