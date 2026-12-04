import { PrismaClient, ProductStatus } from '@prisma/client';

const prisma = new PrismaClient();

const TOTAL_PRODUCTS = Number(process.env.SEED_COUNT || 60000);
const BATCH_SIZE = 2500;

const BRANDS = ['Apple', 'Samsung', 'Xiaomi', 'OPPO', 'Asus', 'Lenovo', 'Dell', 'Sony', 'Anker', 'Logitech'];
const RAMS = ['4GB', '8GB', '12GB', '16GB', '32GB'];
const STORAGES = ['64GB', '128GB', '256GB', '512GB', '1TB'];
const STATUSES: ProductStatus[] = ['NORMAL', 'NORMAL', 'NORMAL', 'BEST_SELLER', 'HOT'];
const MODELS = ['Pro Max', 'Ultra', 'Air', 'Gaming', 'Lite', 'Studio', 'Neo', 'Fold', 'Flip', 'Max'];

async function main() {
  const start = Date.now();
  const categoryDefs = [
    { name: 'Điện thoại', slug: 'dien-thoai' },
    { name: 'Laptop', slug: 'laptop' },
    { name: 'Tai nghe', slug: 'tai-nghe' },
    { name: 'Đồng hồ thông minh', slug: 'dong-ho-thong-minh' },
    { name: 'Phụ kiện', slug: 'phu-kien' },
  ];

  const categories = [];
  for (const def of categoryDefs) {
    const cat = await prisma.category.upsert({
      where: { slug: def.slug },
      update: {},
      create: def,
    });
    categories.push(cat);
  }

  // Delete prior synthetic benchmark products so script is idempotent
  await prisma.product.deleteMany({
    where: { slug: { startsWith: 'bench-prod-' } },
  });

  const baseTime = Date.now() - TOTAL_PRODUCTS * 1000;
  let inserted = 0;

  for (let offset = 0; offset < TOTAL_PRODUCTS; offset += BATCH_SIZE) {
    const count = Math.min(BATCH_SIZE, TOTAL_PRODUCTS - offset);
    const batch = [];

    for (let i = 0; i < count; i++) {
      const idx = offset + i + 1;
      const cat = categories[idx % categories.length];
      const brand = BRANDS[idx % BRANDS.length];
      const model = MODELS[idx % MODELS.length];
      const ram = RAMS[idx % RAMS.length];
      const storage = STORAGES[idx % STORAGES.length];
      const status = STATUSES[idx % STATUSES.length];
      const originalPrice = 2000000 + ((idx * 137) % 45000) * 1000;
      const salePrice = Math.round(originalPrice * 0.9);
      const name = `${brand} ${cat.name} ${model} ${idx} ${ram}/${storage}`;
      const tags = `${brand.toLowerCase()},${cat.slug},${ram.toLowerCase()},${storage.toLowerCase()}`;
      const searchNormalized = `${name} ${brand} ${tags}`
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .toLowerCase();

      batch.push({
        categoryId: cat.id,
        name,
        slug: `bench-prod-${idx}`,
        originalPrice,
        salePrice,
        stock: (idx % 50) + 1,
        status,
        imageUrl: '/images/banner-large-1.jpg',
        description: JSON.stringify({ ram, storage, summary: `Sản phẩm benchmark #${idx}` }),
        brand,
        tags,
        searchNormalized,
        ramSpec: ram.toUpperCase(),
        storageSpec: storage.toUpperCase(),
        isVisible: true,
        createdAt: new Date(baseTime + idx * 1000),
      });
    }

    await prisma.product.createMany({ data: batch, skipDuplicates: true });
    inserted += batch.length;
    if (inserted % 15000 === 0 || inserted === TOTAL_PRODUCTS) {
      console.log(`Seeded ${inserted}/${TOTAL_PRODUCTS} products (${Date.now() - start}ms)...`);
    }
  }

  console.log(`DONE: Seeded ${inserted} products in ${Date.now() - start}ms.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
