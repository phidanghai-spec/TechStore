import { PrismaClient } from '@prisma/client';

const dbUrl = process.env.DATABASE_URL || '';
if (!dbUrl || dbUrl.includes('tidbcloud.com')) {
  console.error('REFUSING TO RUN: Set DATABASE_URL to local Docker MySQL (e.g. mysql://root:root@127.0.0.1:3307/techstore).');
  process.exit(1);
}

const prisma = new PrismaClient();
const FLASH_SLUG = 'flash-sale-iphone-16';
const FLASH_COUPON = 'FLASH10';

async function main() {
  const isVerify = process.argv.includes('--verify');

  if (isVerify) {
    const product = await prisma.product.findUnique({ where: { slug: FLASH_SLUG } });
    const coupon = await prisma.coupon.findUnique({ where: { code: FLASH_COUPON } });
    const orderCount = await prisma.order.count({
      where: { customerEmail: { startsWith: 'k6-' } },
    });
    const agg = product
      ? await prisma.orderItem.aggregate({
          where: {
            productId: product.id,
            order: { customerEmail: { startsWith: 'k6-' } },
          },
          _sum: { quantity: true },
        })
      : { _sum: { quantity: 0 } };

    console.log(
      JSON.stringify({
        productId: product?.id || null,
        slug: FLASH_SLUG,
        stock: product?.stock ?? null,
        soldQty: agg._sum.quantity ?? 0,
        orderCount,
        couponUsedCount: coupon?.usedCount ?? null,
        couponMaxUsage: coupon?.maxUsage ?? null,
      })
    );
    return;
  }

  let category = await prisma.category.findFirst({ where: { slug: 'dien-thoai' } });
  if (!category) {
    category = await prisma.category.upsert({
      where: { slug: 'dien-thoai' },
      update: {},
      create: { name: 'Điện thoại', slug: 'dien-thoai' },
    });
  }

  // Delete prior k6 benchmark orders cleanly
  const oldOrders = await prisma.order.findMany({
    where: { customerEmail: { startsWith: 'k6-' } },
    select: { id: true },
  });
  if (oldOrders.length > 0) {
    const oldIds = oldOrders.map((o) => o.id);
    await prisma.orderItem.deleteMany({ where: { orderId: { in: oldIds } } });
    await prisma.order.deleteMany({ where: { id: { in: oldIds } } });
  }
  await prisma.stockMovement.deleteMany({ where: { note: { contains: 'Bán hàng' } } });

  const product = await prisma.product.upsert({
    where: { slug: FLASH_SLUG },
    update: { stock: 10, salePrice: 25000000, originalPrice: 29990000, isVisible: true, status: 'HOT' },
    create: {
      categoryId: category.id,
      name: 'Flash Sale iPhone 16 Pro 256GB',
      slug: FLASH_SLUG,
      originalPrice: 29990000,
      salePrice: 25000000,
      stock: 10,
      status: 'HOT',
      imageUrl: 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=800',
      description: '{"ram":"8 GB","storage":"256 GB"}',
      brand: 'Apple',
      tags: 'iphone,flash-sale',
      isVisible: true,
    },
  });

  const coupon = await prisma.coupon.upsert({
    where: { code: FLASH_COUPON },
    update: { isActive: true, maxUsage: 10, usedCount: 0, expiryDate: new Date('2030-12-31T23:59:59Z') },
    create: {
      code: FLASH_COUPON,
      discountType: 'FIXED',
      discountValue: 100000,
      minOrderAmount: 0,
      targetRank: 'ALL',
      isActive: true,
      maxUsage: 10,
      usedCount: 0,
      expiryDate: new Date('2030-12-31T23:59:59Z'),
    },
  });

  console.log(
    JSON.stringify({
      productId: product.id,
      slug: product.slug,
      stock: product.stock,
      couponCode: coupon.code,
      couponUsedCount: coupon.usedCount,
    })
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
