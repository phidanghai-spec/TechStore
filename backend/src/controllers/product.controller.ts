import { Request, Response } from 'express';
import { Prisma, ProductStatus } from '@prisma/client';
import prisma from '../services/prisma.service';
import { decodeProductCursor, encodeProductCursor } from '../dsa/cursor';
import { normalizeVietnamese, PrefixTrie } from '../dsa/trie';
import { CacheService } from '../services/cache.service';
import { logger } from '../utils/logger';

let suggestionsTrie: PrefixTrie | null = null;
let trieWarmingPromise: Promise<PrefixTrie> | null = null;

export function invalidateSuggestionsTrie(): void {
  suggestionsTrie = null;
  trieWarmingPromise = null;
}

CacheService.registerTrieInvalidator(invalidateSuggestionsTrie);

async function getOrWarmSuggestionsTrie(): Promise<PrefixTrie> {
  if (suggestionsTrie) return suggestionsTrie;
  if (trieWarmingPromise) return trieWarmingPromise;

  trieWarmingPromise = (async () => {
    const start = Date.now();
    const trie = new PrefixTrie(64);
    const products = await prisma.product.findMany({
      where: {
        isVisible: true,
        OR: [{ stock: { gt: 0 } }, { status: 'HOT' }],
      },
      select: {
        id: true,
        name: true,
        slug: true,
        brand: true,
        tags: true,
        originalPrice: true,
        salePrice: true,
        stock: true,
        status: true,
        imageUrl: true,
        avgRating: true,
        category: { select: { name: true } },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });

    for (const p of products) {
      const discountPercent =
        p.originalPrice > p.salePrice
          ? Math.round(((p.originalPrice - p.salePrice) / p.originalPrice) * 100)
          : 0;
      const discountAmount = Math.round(p.originalPrice * (discountPercent / 100));
      const finalPrice = discountPercent > 0 ? p.originalPrice - discountAmount : p.salePrice;

      const statusBoost = p.status === 'HOT' ? 1000 : p.status === 'BEST_SELLER' ? 500 : 0;
      const score = statusBoost + p.avgRating * 50 + Math.min(p.stock, 100);

      trie.insert(
        {
          id: p.id,
          name: p.name,
          slug: p.slug,
          price: finalPrice,
          image: p.imageUrl,
          category: p.category.name,
          score,
        },
        `${p.name} ${p.brand} ${p.tags} ${p.category.name}`
      );
    }

    suggestionsTrie = trie;
    trieWarmingPromise = null;
    logger.info(`[Trie] Warmed autocomplete index with ${trie.size} products in ${Date.now() - start}ms`);
    return trie;
  })();

  return trieWarmingPromise;
}

export class ProductController {
  /**
   * Lấy danh sách danh mục
   */
  public static async getCategories(req: Request, res: Response) {
    try {
      const { data: categories, cacheStatus } = await CacheService.getOrSet(
        'cache:categories',
        600,
        () => prisma.category.findMany(),
        10_000
      );
      res.setHeader('X-Cache', cacheStatus);
      res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
      return res.status(200).json(categories);
    } catch (error) {
      console.error('Get categories error:', error);
      return res.status(500).json({ message: 'Không thể tải danh sách danh mục.' });
    }
  }

  /**
   * Lấy danh sách sản phẩm kèm lọc nâng cao
   * Hỗ trợ Cursor-based (Keyset) Pagination O(log N + K) qua ?cursor=...
   * và tương thích ngược với ?page=...&limit=... ở tầng SQL (không kéo toàn bảng lên RAM).
   */
  public static async getProducts(req: Request, res: Response) {
    const {
      category,
      brand,
      minPrice,
      maxPrice,
      status,
      search,
      ram,
      storage,
      cursor,
      page = '1',
      limit = '20',
    } = req.query;

    const limitNum = Math.min(Math.max(parseInt(limit as string, 10) || 20, 1), 100);
    const pageNum = Math.max(parseInt(page as string, 10) || 1, 1);
    const cursorStr = typeof cursor === 'string' && cursor.trim() ? cursor.trim() : null;

    try {
      const andConditions: Prisma.ProductWhereInput[] = [
        {
          OR: [{ stock: { gt: 0 } }, { status: 'HOT' }],
        },
      ];

      const where: Prisma.ProductWhereInput = {
        isVisible: true,
        AND: andConditions,
      };

      if (category) {
        const cat = await prisma.category.findUnique({
          where: { slug: category as string },
          select: { id: true },
        });
        if (!cat) {
          return res.status(200).json({
            products: [],
            pagination: {
              totalItems: 0,
              totalPages: 0,
              currentPage: pageNum,
              limit: limitNum,
              nextCursor: null,
              hasNextPage: false,
            },
          });
        }
        where.categoryId = cat.id;
      }

      if (brand) {
        where.brand = { equals: brand as string };
      }

      if (status) {
        where.status = status as ProductStatus;
      }

      if (minPrice || maxPrice) {
        where.salePrice = {};
        if (minPrice) where.salePrice.gte = parseFloat(minPrice as string);
        if (maxPrice) where.salePrice.lte = parseFloat(maxPrice as string);
      }

      if (ram) {
        where.ramSpec = { equals: (ram as string).replace(/\s+/g, '').toUpperCase() };
      }

      if (storage) {
        where.storageSpec = { equals: (storage as string).replace(/\s+/g, '').toUpperCase() };
      }

      if (search) {
        const normalized = normalizeVietnamese((search as string).trim());
        const keywords = normalized.split(/\s+/).filter((w) => w.length > 0);
        for (const kw of keywords) {
          andConditions.push({
            OR: [
              { searchNormalized: { contains: kw } },
              { name: { contains: kw } },
              { brand: { contains: kw } },
              { tags: { contains: kw } },
            ],
          });
        }
      }

      // Cursor-based (Keyset) Pagination: O(log N + K) B+Tree seek on (isVisible, [categoryId], createdAt DESC, id DESC)
      if (cursorStr) {
        const decoded = decodeProductCursor(cursorStr);
        if (!decoded) {
          return res.status(400).json({ message: 'Cursor phân trang không hợp lệ.' });
        }

        andConditions.push({
          OR: [
            { createdAt: { lt: decoded.createdAt } },
            {
              AND: [
                { createdAt: decoded.createdAt },
                { id: { lt: decoded.id } },
              ],
            },
          ],
        });

        const rows = await prisma.product.findMany({
          where,
          include: { category: true },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: limitNum + 1,
        });

        const hasNextPage = rows.length > limitNum;
        const items = hasNextPage ? rows.slice(0, limitNum) : rows;
        const lastItem = items[items.length - 1];
        const nextCursor =
          hasNextPage && lastItem
            ? encodeProductCursor({ createdAt: lastItem.createdAt, id: lastItem.id })
            : null;

        res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=60');
        return res.status(200).json({
          products: items,
          pagination: {
            limit: limitNum,
            nextCursor,
            hasNextPage,
          },
        });
      }

      // Cache-Aside for homepage & default catalog page-1 queries (TTL 5 minutes)
      const isCacheableHomeQuery =
        !cursorStr && !search && !ram && !storage && !minPrice && !maxPrice && pageNum === 1;

      if (isCacheableHomeQuery) {
        const homeCacheKey = `cache:home:products:${String(category || 'all')}:${String(brand || 'all')}:${String(status || 'all')}:${limitNum}`;
        const { data: payload, cacheStatus } = await CacheService.getOrSet(
          homeCacheKey,
          300,
          async () => {
            const [rows, totalItems] = await Promise.all([
              prisma.product.findMany({
                where,
                include: { category: true },
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                take: limitNum + 1,
              }),
              prisma.product.count({ where }),
            ]);
            const hasNextPage = rows.length > limitNum;
            const items = hasNextPage ? rows.slice(0, limitNum) : rows;
            const lastItem = items[items.length - 1];
            const nextCursor =
              hasNextPage && lastItem
                ? encodeProductCursor({ createdAt: lastItem.createdAt, id: lastItem.id })
                : null;
            return {
              products: items,
              pagination: {
                totalItems,
                totalPages: Math.ceil(totalItems / limitNum),
                currentPage: 1,
                limit: limitNum,
                nextCursor,
                hasNextPage,
              },
            };
          },
          5000
        );

        res.setHeader('X-Cache', cacheStatus);
        res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=60');
        return res.status(200).json(payload);
      }

      // Backward-compatible offset pagination executed in SQL (NOT loading full table into RAM)
      const skip = (pageNum - 1) * limitNum;
      const [rows, totalItems] = await Promise.all([
        prisma.product.findMany({
          where,
          include: { category: true },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip,
          take: limitNum + 1,
        }),
        prisma.product.count({ where }),
      ]);

      const hasNextPage = rows.length > limitNum;
      const items = hasNextPage ? rows.slice(0, limitNum) : rows;
      const lastItem = items[items.length - 1];
      const nextCursor =
        hasNextPage && lastItem
          ? encodeProductCursor({ createdAt: lastItem.createdAt, id: lastItem.id })
          : null;

      res.setHeader('Cache-Control', 'public, max-age=15, s-maxage=60');
      return res.status(200).json({
        products: items,
        pagination: {
          totalItems,
          totalPages: Math.ceil(totalItems / limitNum),
          currentPage: pageNum,
          limit: limitNum,
          nextCursor,
          hasNextPage,
        },
      });
    } catch (error) {
      console.error('Get products error:', error);
      return res.status(500).json({ message: 'Không thể tải danh sách sản phẩm.' });
    }
  }

  /**
   * Chi tiết sản phẩm qua slug (Đồng bộ cho URL thân thiện)
   */
  public static async getProductBySlug(req: Request, res: Response) {
    const { slug } = req.params;

    try {
      const cacheKey = `cache:product:slug:${slug}`;
      const { data: payload, cacheStatus } = await CacheService.getOrSet(
        cacheKey,
        600,
        async () => {
          const product = await prisma.product.findUnique({
            where: { slug },
            include: {
              category: true,
              reviews: {
                where: { isApproved: true },
                include: {
                  user: {
                    select: {
                      fullName: true,
                    },
                  },
                },
                orderBy: { createdAt: 'desc' },
              },
              qnas: {
                where: { isApproved: true },
                include: {
                  user: {
                    select: {
                      fullName: true,
                    },
                  },
                },
                orderBy: { createdAt: 'desc' },
              },
            },
          });

          if (!product) {
            return null;
          }

          const ratingsCount = product.reviews.length;
          const avgRating =
            ratingsCount > 0
              ? product.reviews.reduce((acc: number, curr: { rating: number }) => acc + curr.rating, 0) /
                ratingsCount
              : product.avgRating;

          return {
            ...product,
            avgRating,
            ratingsCount,
          };
        },
        5000
      );

      if (!payload) {
        return res.status(404).json({ message: 'Không tìm thấy sản phẩm.' });
      }

      res.setHeader('X-Cache', cacheStatus);
      return res.status(200).json(payload);
    } catch (error) {
      console.error('Get product detail error:', error);
      return res.status(500).json({ message: 'Lỗi máy chủ khi lấy chi tiết sản phẩm.' });
    }
  }

  /**
   * API gợi ý tìm kiếm (autocomplete) bằng DSA PrefixTrie + MinHeap Top-K
   * GET /api/products/suggestions?q=keyword
   */
  public static async getSuggestions(req: Request, res: Response) {
    const { q } = req.query;
    if (!q || (q as string).trim().length < 2) {
      return res.status(200).json([]);
    }
    const keyword = (q as string).trim();

    try {
      const trie = await getOrWarmSuggestionsTrie();
      const topMatches = trie.search(keyword, 5);

      const suggestions = topMatches.map((entry) => ({
        id: entry.id,
        name: entry.name,
        price: entry.price,
        image: entry.image,
        category: entry.category,
        slug: entry.slug,
      }));

      return res.status(200).json(suggestions);
    } catch (error) {
      console.error('Get suggestions error:', error);
      return res.status(500).json({ message: 'Lỗi máy chủ khi lấy gợi ý.' });
    }
  }
}
