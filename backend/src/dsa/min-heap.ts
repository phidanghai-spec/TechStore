/**
 * DSA: Binary Min-Heap for O(M log K) Top-K selection
 * compare(a, b) < 0 means `a` has LOWER priority than `b` (so `a` sits at the root and gets evicted first).
 */
export class MinHeap<T> {
  private readonly heap: T[] = [];

  constructor(private readonly compare: (a: T, b: T) => number) {}

  public get size(): number {
    return this.heap.length;
  }

  public peek(): T | undefined {
    return this.heap[0];
  }

  public push(value: T): void {
    this.heap.push(value);
    this.siftUp(this.heap.length - 1);
  }

  public pop(): T | undefined {
    if (this.heap.length === 0) return undefined;
    const top = this.heap[0];
    const last = this.heap.pop()!;
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this.siftDown(0);
    }
    return top;
  }

  public toSortedDescending(): T[] {
    const copy = [...this.heap];
    return copy.sort((a, b) => this.compare(b, a));
  }

  private siftUp(index: number): void {
    let idx = index;
    while (idx > 0) {
      const parent = (idx - 1) >> 1;
      if (this.compare(this.heap[idx], this.heap[parent]) < 0) {
        [this.heap[idx], this.heap[parent]] = [this.heap[parent], this.heap[idx]];
        idx = parent;
      } else {
        break;
      }
    }
  }

  private siftDown(index: number): void {
    let idx = index;
    const n = this.heap.length;
    while (true) {
      let smallest = idx;
      const left = idx * 2 + 1;
      const right = idx * 2 + 2;

      if (left < n && this.compare(this.heap[left], this.heap[smallest]) < 0) {
        smallest = left;
      }
      if (right < n && this.compare(this.heap[right], this.heap[smallest]) < 0) {
        smallest = right;
      }
      if (smallest !== idx) {
        [this.heap[idx], this.heap[smallest]] = [this.heap[smallest], this.heap[idx]];
        idx = smallest;
      } else {
        break;
      }
    }
  }
}

/**
 * Selects the top K highest-priority items in O(M log K) time and O(K) space.
 */
export function selectTopK<T>(items: Iterable<T>, k: number, compare: (a: T, b: T) => number): T[] {
  if (k <= 0) return [];
  const minHeap = new MinHeap<T>(compare);

  for (const item of items) {
    if (minHeap.size < k) {
      minHeap.push(item);
    } else {
      const root = minHeap.peek();
      if (root !== undefined && compare(item, root) > 0) {
        minHeap.pop();
        minHeap.push(item);
      }
    }
  }

  return minHeap.toSortedDescending();
}
