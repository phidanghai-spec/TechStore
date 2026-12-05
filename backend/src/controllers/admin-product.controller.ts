import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import prisma from '../services/prisma.service';
import { CacheService } from '../services/cache.service';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { isPrismaKnownError } from '../types/common';

function slugifyProductName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
}

export class AdminProductController {
  public static async createProduct(req: Request, res: Response) {
    const { categoryId, name, originalPrice, salePrice, stock, status, imageUrl, description, brand, tags, isVisible } = req.body;

    if (!categoryId || !name || !originalPrice || !salePrice || !brand || !imageUrl) {
      return res.status(400).json({ message: 'Vui lòng cung cấp các trường bắt buộc: Tên, danh mục, giá gốc, giá bán, hãng, ảnh.' });
    }

    try {
      const slug = slugifyProductName(name);
      const product = await prisma.product.create({
        data: {
          categoryId,
          name,
          slug,
          originalPrice: parseFloat(originalPrice),
          salePrice: parseFloat(salePrice),
          stock: parseInt(stock || 0),
          status: status || 'NORMAL',
          imageUrl,
          description: description || '{}',
          brand,
          tags: tags || '',
          isVisible: isVisible !== undefined ? isVisible : true,
        },
      });

      await CacheService.invalidateProduct({ slug: product.slug });
      return res.status(201).json({ message: 'Thêm sản phẩm mới thành công.', product });
    } catch (error: unknown) {
      console.error('Create product error:', error);
      if (isPrismaKnownError(error, 'P2002')) {
        return res.status(400).json({ message: 'Tên sản phẩm này đã tồn tại (trùng slug).' });
      }
      return res.status(500).json({ message: 'Lỗi hệ thống khi thêm sản phẩm.' });
    }
  }

  public static async updateProduct(req: Request, res: Response) {
    const { id } = req.params;
    const updateData = req.body;

    try {
      const existing = await prisma.product.findUnique({ where: { id } });
      if (!existing) return res.status(404).json({ message: 'Không tìm thấy sản phẩm.' });

      let newName = updateData.name || existing.name;
      const newStock = updateData.stock !== undefined ? parseInt(updateData.stock) : existing.stock;

      if (newStock > 0) {
        newName = newName.replace(/\s*\(Hết hàng\)/gi, '').trim();
        if (!updateData.status || updateData.status === 'OUT_OF_STOCK') {
          updateData.status = 'NORMAL';
        }
      }

      updateData.name = newName;
      updateData.stock = newStock;
      if (newName !== existing.name) {
        updateData.slug = slugifyProductName(newName);
      }

      if (updateData.originalPrice) updateData.originalPrice = parseFloat(updateData.originalPrice);
      if (updateData.salePrice) updateData.salePrice = parseFloat(updateData.salePrice);

      const product = await prisma.product.update({
        where: { id },
        data: updateData,
      });

      await CacheService.invalidateProduct({ slug: product.slug, oldSlug: existing.slug });
      return res.status(200).json({ message: 'Cập nhật sản phẩm thành công.', product });
    } catch (error) {
      console.error('Update product error:', error);
      return res.status(500).json({ message: 'Không thể cập nhật sản phẩm.' });
    }
  }

  public static async deleteProduct(req: Request, res: Response) {
    const { id } = req.params;

    try {
      const deleted = await prisma.product.delete({ where: { id } });
      await CacheService.invalidateProduct({ slug: deleted.slug });
      return res.status(200).json({ message: 'Xóa sản phẩm thành công.' });
    } catch (error) {
      console.error('Delete product error:', error);
      return res.status(500).json({ message: 'Không thể xóa sản phẩm do có ràng buộc dữ liệu hoặc lỗi server.' });
    }
  }

  public static async getAllProducts(req: Request, res: Response) {
    try {
      const products = await prisma.product.findMany({
        include: { category: true },
        orderBy: { createdAt: 'desc' },
      });
      return res.status(200).json(products);
    } catch (error) {
      console.error('Get all products for admin error:', error);
      return res.status(500).json({ message: 'Không thể tải danh sách sản phẩm.' });
    }
  }

  public static async stockIn(req: AuthenticatedRequest, res: Response) {
    const { id } = req.params;
    const { quantity, note } = req.body;
    const adminUser = req.user;

    if (!quantity || isNaN(parseInt(quantity)) || parseInt(quantity) <= 0) {
      return res.status(400).json({ message: 'Số lượng nhập kho phải là số nguyên dương.' });
    }

    try {
      const qty = parseInt(quantity);
      const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const updatedProduct = await tx.product.update({
          where: { id },
          data: { stock: { increment: qty } },
        });
        const movement = await tx.stockMovement.create({
          data: {
            productId: id,
            type: 'IMPORT',
            quantity: qty,
            note: note || null,
            createdBy: adminUser?.id || null,
          },
        });
        return { product: updatedProduct, movement };
      });

      await CacheService.invalidateProduct({ slug: result.product.slug });
      return res.status(200).json({
        message: `Nhập kho thành công. Tồn kho hiện tại: ${result.product.stock} sản phẩm.`,
        stock: result.product.stock,
        movement: result.movement,
      });
    } catch (error: unknown) {
      console.error('Stock-in error:', error);
      if (isPrismaKnownError(error, 'P2025')) {
        return res.status(404).json({ message: 'Không tìm thấy sản phẩm.' });
      }
      return res.status(500).json({ message: 'Lỗi hệ thống khi nhập kho.' });
    }
  }

  public static async stockOut(req: AuthenticatedRequest, res: Response) {
    const { id } = req.params;
    const { quantity, note } = req.body;
    const adminUser = req.user;

    if (!quantity || isNaN(parseInt(quantity)) || parseInt(quantity) <= 0) {
      return res.status(400).json({ message: 'Số lượng xuất kho phải là số nguyên dương.' });
    }

    try {
      const qty = parseInt(quantity);
      const product = await prisma.product.findUnique({ where: { id } });
      if (!product) {
        return res.status(404).json({ message: 'Không tìm thấy sản phẩm.' });
      }
      if (qty > product.stock) {
        return res.status(400).json({
          message: `Không đủ tồn kho để xuất. Tồn kho hiện tại: ${product.stock}, yêu cầu xuất: ${qty}.`,
        });
      }

      const result = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const updatedProduct = await tx.product.update({
          where: { id },
          data: { stock: { decrement: qty } },
        });
        const movement = await tx.stockMovement.create({
          data: {
            productId: id,
            type: 'EXPORT',
            quantity: qty,
            note: note || null,
            createdBy: adminUser?.id || null,
          },
        });
        return { product: updatedProduct, movement };
      });

      return res.status(200).json({
        message: `Xuất kho thành công. Tồn kho hiện tại: ${result.product.stock} sản phẩm.`,
        stock: result.product.stock,
        movement: result.movement,
      });
    } catch (error: unknown) {
      console.error('Stock-out error:', error);
      if (isPrismaKnownError(error, 'P2025')) {
        return res.status(404).json({ message: 'Không tìm thấy sản phẩm.' });
      }
      return res.status(500).json({ message: 'Lỗi hệ thống khi xuất kho.' });
    }
  }

  public static async getStockMovements(req: Request, res: Response) {
    const { productId, type, from, to, page = '1', limit = '20' } = req.query;

    try {
      const where: Prisma.StockMovementWhereInput = {};

      if (productId) where.productId = productId as string;
      if (type && ['IMPORT', 'EXPORT', 'ADJUST'].includes(type as string)) {
        where.type = type as string;
      }
      if (from || to) {
        const createdAtFilter: Prisma.DateTimeFilter = {};
        if (from) {
          const fromDate = new Date(from as string);
          if (!isNaN(fromDate.getTime())) createdAtFilter.gte = fromDate;
        }
        if (to) {
          const toDate = new Date(to as string);
          if (!isNaN(toDate.getTime())) {
            toDate.setHours(23, 59, 59, 999);
            createdAtFilter.lte = toDate;
          }
        }
        where.createdAt = createdAtFilter;
      }

      const pageNum = Math.max(1, parseInt(page as string) || 1);
      const limitNum = Math.min(100, parseInt(limit as string) || 20);
      const skip = (pageNum - 1) * limitNum;

      const [movements, total] = await Promise.all([
        prisma.stockMovement.findMany({
          where,
          include: {
            product: { select: { id: true, name: true, stock: true, imageUrl: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limitNum,
        }),
        prisma.stockMovement.count({ where }),
      ]);

      return res.status(200).json({
        movements,
        total,
        page: pageNum,
        totalPages: Math.ceil(total / limitNum),
      });
    } catch (error: unknown) {
      console.error('Get stock movements error:', error);
      return res.status(500).json({ message: 'Lỗi hệ thống khi tải lịch sử kho.' });
    }
  }
}
