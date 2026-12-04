import { selectTopK } from './min-heap';

export interface TrieProductEntry {
  id: string;
  name: string;
  slug: string;
  price: number;
  image: string;
  category: string;
  score: number; // Higher = more relevant (HOT, stock, rating)
}

class TrieNode {
  public children: Map<string, TrieNode> = new Map();
  // Store bounded top product IDs directly at each prefix node for O(|P|) retrieval
  public productIds: Set<string> = new Set();
}

export function normalizeVietnamese(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/**
 * DSA: Prefix Trie + Min-Heap Top-K Autocomplete
 * - Lookup per token: O(|P|) where |P| is prefix length (independent of N = 60,000+ products).
 * - Ranking: O(M log K) via MinHeap where K = 5.
 */
export class PrefixTrie {
  private root = new TrieNode();
  private entries = new Map<string, TrieProductEntry>();
  private readonly maxIdsPerNode: number;

  constructor(maxIdsPerNode: number = 64) {
    this.maxIdsPerNode = maxIdsPerNode;
  }

  public get size(): number {
    return this.entries.size;
  }

  public clear(): void {
    this.root = new TrieNode();
    this.entries.clear();
  }

  public insert(entry: TrieProductEntry, searchableText: string): void {
    this.entries.set(entry.id, entry);
    const tokens = normalizeVietnamese(searchableText)
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2);

    const uniqueTokens = new Set(tokens);
    for (const token of uniqueTokens) {
      let node = this.root;
      const limit = Math.min(token.length, 24);
      for (let i = 0; i < limit; i++) {
        const ch = token[i];
        let next = node.children.get(ch);
        if (!next) {
          next = new TrieNode();
          node.children.set(ch, next);
        }
        node = next;
        if (node.productIds.size < this.maxIdsPerNode) {
          node.productIds.add(entry.id);
        }
      }
    }
  }

  public search(query: string, limit: number = 5): TrieProductEntry[] {
    const tokens = normalizeVietnamese(query)
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 1);

    if (tokens.length === 0) return [];

    let candidateIds: Set<string> | null = null;

    for (const token of tokens) {
      let node: TrieNode | undefined = this.root;
      for (let i = 0; i < token.length && node; i++) {
        node = node.children.get(token[i]);
      }
      if (!node || node.productIds.size === 0) {
        return [];
      }

      if (candidateIds === null) {
        candidateIds = new Set(node.productIds);
      } else {
        const intersection = new Set<string>();
        for (const id of candidateIds) {
          if (node.productIds.has(id)) {
            intersection.add(id);
          }
        }
        candidateIds = intersection;
        if (candidateIds.size === 0) return [];
      }
    }

    if (!candidateIds || candidateIds.size === 0) return [];

    const candidates: TrieProductEntry[] = [];
    for (const id of candidateIds) {
      const entry = this.entries.get(id);
      if (entry) candidates.push(entry);
    }

    return selectTopK(candidates, limit, (a, b) => a.score - b.score);
  }
}
