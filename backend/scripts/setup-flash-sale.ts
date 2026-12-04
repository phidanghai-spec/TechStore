import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const FLASH_SALE_SLUG = 'flash-sale-iphone-16';
const FLASH_SALE_STOCK = Number(process.env.FLASH_SALE_STOCK || 10);

async function main() {
  let category = await prisma.category.findUnique({ where: { slug: 'dien-thoai' } });
  if (!category) {
    category = await prisma.category.create({
      data: { name: 'Điện thoại', slug: 'dien-thoai' },
    });
  }

  let product = await prisma.product.findUnique({ where: { slug: FLASH_SALE_SLUG } });
  if (!product) {
    product = await prisma.product.create({
      data: {
        categoryId: category.id,
        name: 'Flash Sale iPhone 16 Pro Max 256GB',
        slug: FLASH_SALE_SLUG,
        originalPrice: 34990000,
        salePrice: 20000000,
        stock: FLASH_SALE_STOCK,
        status: 'HOT',
        imageUrl: '/images/iphone-16.jpg',
        description: JSON.stringify({ ram: '8GB', storage: '256GB', summary: 'Flash sale benchmark item' }),
        brand: 'Apple',
        tags: 'iphone,flash-sale,benchmark',
        isVisible: true,
      },
    });
  } else {
    const prevItems = await prisma.orderItem.findMany({
      where: { productId: product.id },
      select: { orderId: true },
    });
    const prevOrderIds = [...new Set(prevItems.map((i) => i.orderId))];
    if (prevOrderIds.length > 0) {
      await prisma.order.deleteMany({ where: { id: { in: prevOrderIds } } });
    }
    await prisma.stockMovement.deleteMany({ where: { productId: product.id } });
    product = await prisma.product.update({
      where: { id: product.id },
      data: { stock: FLASH_SALE_STOCK, isVisible: true, status: 'HOT' },
    });
  }

  console.log(`PRODUCT_ID=${product.id}`);
  console.log(`PRODUCT_SLUG=${product.slug}`);
  console.log(`INITIAL_STOCK=${product.stock}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
