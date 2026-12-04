export interface ProductCursor {
  createdAt: Date;
  id: string;
}

/**
 * DSA: Keyset Pagination Cursor Codec
 * Encodes (createdAt, id) tie-breaker tuple as URL-safe Base64 for O(log N + K) B+Tree seek.
 */
export function encodeProductCursor(cursor: ProductCursor): string {
  const payload = JSON.stringify({
    t: cursor.createdAt.toISOString(),
    i: cursor.id,
  });
  return Buffer.from(payload, 'utf8').toString('base64url');
}

export function decodeProductCursor(encoded: string): ProductCursor | null {
  try {
    const raw = Buffer.from(encoded, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as { t?: unknown; i?: unknown };
    if (typeof parsed.t !== 'string' || typeof parsed.i !== 'string' || !parsed.i) {
      return null;
    }
    const date = new Date(parsed.t);
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    return { createdAt: date, id: parsed.i };
  } catch {
    return null;
  }
}
