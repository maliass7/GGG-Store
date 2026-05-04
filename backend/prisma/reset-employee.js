require('dotenv').config();
const { PrismaClient, Prisma } = require('@prisma/client');
const { PrismaMssql } = require('@prisma/adapter-mssql');
const bcrypt = require('bcrypt');


const adapter = new PrismaMssql({
  server: process.env.DB_SERVER || 'localhost',
  port: Number(process.env.DB_PORT) || 1433,
  database: process.env.DB_NAME || 'tech_store',
  user: process.env.DB_USER || 'sa',
  password: process.env.DB_PASSWORD,
  options: { encrypt: true, trustServerCertificate: true },
});

const prisma = new PrismaClient({ adapter });

async function main() {
  console.log('🌱 Старт сидирования...');

  // 1. РОЛИ
  const [adminRole, employeeRole] = await Promise.all([
    prisma.role.upsert({ where: { name: 'admin' }, update: {}, create: { name: 'admin', description: 'Суперпользователь, полный доступ' } }),
    prisma.role.upsert({ where: { name: 'employee' }, update: {}, create: { name: 'employee', description: 'Сотрудник, доступ по полномочиям' } }),
    prisma.role.upsert({ where: { name: 'customer' }, update: {}, create: { name: 'customer', description: 'Покупатель' } }),
  ]);
  console.log(`✅ Роли: admin(${adminRole.id}), employee(${employeeRole.id})`);

  // 2. ПОЛНОМОЧИЯ
  const respData = [
    { code: 'orders', name: 'Управление заказами' },
    { code: 'warehouse', name: 'Управление складом' },
    { code: 'clients', name: 'Работа с клиентами' },
    { code: 'products', name: 'Управление товарами' },
    { code: 'employees', name: 'Управление сотрудниками' },
    { code: 'reports', name: 'Отчеты и аналитика' },
    { code: 'pos', name: 'Кассовый интерфейс' },
  ];
  const createdResps = await Promise.all(
    respData.map(r => prisma.responsibility.upsert({ where: { code: r.code }, update: { name: r.name }, create: r }))
  );
  console.log(`✅ Полномочий: ${createdResps.length}`);

  // 3. ADMIN
  const adminHash = await bcrypt.hash('admin123', 10);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@tech.com' },
    update: { passwordHash: adminHash, roleId: adminRole.id, status: 'inactive' },
    create: {
      email: 'admin@tech.com', username: 'admin', passwordHash: adminHash,
      firstName: 'Admin', lastName: 'Главный', publicName: 'Admin Главный',
      phone: '+7 (999) 999-99-99', roleId: adminRole.id, status: 'inactive',
    },
  });
  console.log(`✅ Admin: ${admin.email} (id=${admin.id})`);

  // 4. EMPLOYEE
  const empHash = await bcrypt.hash('employee123', 10);
  const emp = await prisma.user.upsert({
    where: { email: 'employee@tech.com' },
    update: { passwordHash: empHash, roleId: employeeRole.id, status: 'inactive' },
    create: {
      email: 'employee@tech.com', username: 'employee', passwordHash: empHash,
      firstName: 'Сотрудник', lastName: 'Тестовый', publicName: 'Сотрудник Тестовый',
      phone: '+7 (999) 111-22-33', roleId: employeeRole.id, status: 'inactive',
    },
  });
  await prisma.userResponsibility.deleteMany({ where: { userId: emp.id } });
  const empResps = createdResps.filter(r => ['orders', 'warehouse', 'clients'].includes(r.code));
  await prisma.userResponsibility.createMany({
    data: empResps.map(r => ({ userId: emp.id, responsibilityId: r.id })),
  });
  console.log(`✅ Employee: ${emp.email} (id=${emp.id}), прав: ${empResps.length}`);

  // 5. КАТЕГОРИИ И ТОВАРЫ
  const catData = [
    { name: 'Смартфоны', slug: 'smartphones' },
    { name: 'Ноутбуки', slug: 'laptops' },
    { name: 'Аксессуары', slug: 'accessories' },
    { name: 'Планшеты', slug: 'tablets' },
  ];
  const cats = await Promise.all(catData.map(c =>
    prisma.category.upsert({
      where: { slug: c.slug }, update: {}, create: { name: c.name, slug: c.slug, imageUrl: 'https://placehold.co/400' }
    })
  ));
  const getCat = (name) => cats.find(c => c.name === name).id;

  const productsData = [
    { sku: 'IPHONE15-128-BLK', name: 'Apple iPhone 15 128 ГБ Чёрный', description: 'Смартфон Apple iPhone 15', price: 89990, oldPrice: 99990, stockQuantity: 25, imageUrl: 'https://placehold.co/400x400?text=iPhone+15', categoryId: getCat('Смартфоны') },
    { sku: 'MACBOOK-PRO-M3-14', name: 'Apple MacBook Pro 14" M3', description: 'Ноутбук Apple MacBook Pro 14', price: 199990, oldPrice: 219990, stockQuantity: 10, imageUrl: 'https://placehold.co/400x400?text=MacBook+Pro', categoryId: getCat('Ноутбуки') },
    { sku: 'AIRPODS-PRO2', name: 'Apple AirPods Pro 2-го поколения', description: 'Беспроводные наушники с ANC', price: 24990, oldPrice: 29990, stockQuantity: 50, imageUrl: 'https://placehold.co/400x400?text=AirPods+Pro', categoryId: getCat('Аксессуары') },
    { sku: 'SAMSUNG-S24U-256', name: 'Samsung Galaxy S24 Ultra 256 ГБ', description: 'Флагманский смартфон Samsung', price: 109990, oldPrice: 119990, stockQuantity: 15, imageUrl: 'https://placehold.co/400x400?text=Galaxy+S24', categoryId: getCat('Смартфоны') },
    { sku: 'IPAD-PRO-11', name: 'Apple iPad Pro 11"', description: 'Планшет профессионального уровня', price: 95000, oldPrice: 105000, stockQuantity: 12, imageUrl: 'https://placehold.co/400x400?text=iPad+Pro', categoryId: getCat('Планшеты') },
    { sku: 'XIAOMI-14-PRO', name: 'Xiaomi 14 Pro 512 ГБ', description: 'Флагман Xiaomi с камерой Leica', price: 79990, oldPrice: 89990, stockQuantity: 20, imageUrl: 'https://placehold.co/400x400?text=Xiaomi+14+Pro', categoryId: getCat('Смартфоны') },
    { sku: 'APPLE-WATCH-S9', name: 'Apple Watch Series 9 45mm', description: 'Умные часы Apple', price: 49990, oldPrice: 54990, stockQuantity: 30, imageUrl: 'https://placehold.co/400x400?text=Apple+Watch', categoryId: getCat('Аксессуары') },
    { sku: 'LENOVO-X1-CARBON', name: 'Lenovo ThinkPad X1 Carbon G12', description: 'Бизнес-ноутбук Lenovo', price: 159990, oldPrice: 179990, stockQuantity: 8, imageUrl: 'https://placehold.co/400x400?text=ThinkPad+X1', categoryId: getCat('Ноутбуки') },
  ];
  const createdProducts = await Promise.all(productsData.map(p =>
    prisma.product.upsert({
      where: { sku: p.sku },
      update: { price: p.price, stockQuantity: p.stockQuantity },
      create: { ...p, isActive: true },
    })
  ));
  console.log(`✅ Товаров: ${createdProducts.length}`);

  // 6. ПОКУПАТЕЛИ
  const customerRole = await prisma.role.findUnique({ where: { name: 'customer' } });
  if (customerRole) {
    const custHash = await bcrypt.hash('customer123', 10);
    const customersData = [
      { email: 'vitalyalabrador@gmail.com', username: 'customer1', first: 'Виталий', last: 'Шариков', phone: '+7 (999) 123-45-67' },
      { email: 'evlampy@gmail.com', username: 'customer2', first: 'Евлампий', last: 'Облыселов', phone: '+7 (987) 228-14-88' },
      { email: 'bibus@gmail.com', username: 'customer3', first: 'Елена', last: 'Губошлепова', phone: '+7 (999) 321-42-69' },
      { email: 'nikitalalala@gmail.com', username: 'customer4', first: 'Никита', last: 'Башмак', phone: '+7 (928) 325-72-16' },
      { email: 'customer@tech.com', username: 'customer5', first: 'Иван', last: 'Покупатель', phone: '+7 (999) 222-33-44' },
    ];
    const customers = await Promise.all(customersData.map(c =>
      prisma.user.upsert({
        where: { email: c.email }, update: {},
        create: { email: c.email, username: c.username, passwordHash: custHash, firstName: c.first, lastName: c.last, publicName: `${c.first} ${c.last}`, phone: c.phone, roleId: customerRole.id, status: 'active' },
      })
    ));
    console.log(`✅ Покупателей: ${customers.length}`);

    // 7. ЗАКАЗЫ
    const statuses = ['new', 'processing', 'shipped', 'delivered', 'cancelled'];
    let ordersCreated = 0;
    for (let i = 0; i < customers.length; i++) {
      const cust = customers[i];
      const prod = createdProducts[i % createdProducts.length];
      const prod2 = createdProducts[(i + 2) % createdProducts.length];
      const existing = await prisma.order.findFirst({ where: { userId: cust.id } });
      if (!existing) {
        const p1 = parseFloat(prod.price.toString());
        const p2 = parseFloat(prod2.price.toString());
        const total = p1 + (i > 2 ? p2 : 0);
        await prisma.order.create({
          data: {
            userId: cust.id,
            deliveryType: i % 2 === 0 ? 'pickup' : 'courier',
            status: statuses[i % statuses.length],
            totalAmount: new Prisma.Decimal(total),
            items: {
              create: [
                { productId: prod.id, quantity: 1, priceAtMoment: new Prisma.Decimal(p1) },
                ...(i > 2 ? [{ productId: prod2.id, quantity: 1, priceAtMoment: new Prisma.Decimal(p2) }] : []),
              ],
            },
          },
        });
        ordersCreated++;
      }
    }
    console.log(`✅ Заказов создано: ${ordersCreated}`);
  }

  console.log('🎉 Готово! Войдите: admin@tech.com / admin123');
}

main()
  .catch((e) => { console.error('❌', e.message); process.exit(1); })
  .finally(() => prisma.$disconnect());
