/**
 * prisma/seed.ts — Комплексное сидирование БД
 * Запуск: npm run seed  (или: npx prisma db seed)
 *
 * Что делает:
 *  1. Полная очистка (в правильном порядке по FK)
 *  2. Роли + полномочия
 *  3. 8 реалистичных пользователей
 *  4. 5 категорий с изображениями
 *  5. 4 промо-баннера
 *  6. 25 товаров с фото и характеристиками
 *  7. Отзывы для топ-товаров
 *  8. Системные настройки
 */

import { PrismaClient, User } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Начинаем сидирование...\n');

  // ────────────────────────────────────────────────────────────────────────────
  // 1. ОЧИСТКА БД (порядок важен — от зависимых к родительским)
  // ────────────────────────────────────────────────────────────────────────────
  console.log('🗑️  Очистка старых данных...');
  // Коммуникации
  await prisma.reviewMedia.deleteMany();
  await prisma.review.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.chatMessage.deleteMany();
  await prisma.supportTicket.deleteMany();

  // Заказы
  await prisma.orderItem.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.order.deleteMany();

  // Товары
  await prisma.productAttributeValue.deleteMany();
  await prisma.productImage.deleteMany();
  await prisma.inventoryLog.deleteMany();
  await prisma.product.deleteMany();
  await prisma.categoryAttribute.deleteMany();
  await prisma.attribute.deleteMany();
  await prisma.category.deleteMany();
  await prisma.promoBanner.deleteMany();
  // Пользователи
  await prisma.userResponsibility.deleteMany();
  await prisma.savedAddress.deleteMany();
  await prisma.savedCard.deleteMany();
  await prisma.user.deleteMany();
  console.log('✅ БД очищена\n');

  // ────────────────────────────────────────────────────────────────────────────
  // 2. РОЛИ
  // ────────────────────────────────────────────────────────────────────────────
  const [adminRole, employeeRole, customerRole] = await Promise.all([
    prisma.role.upsert({
      where: { name: 'admin' },
      update: {},
      create: { name: 'admin', description: 'Суперпользователь, полный доступ' },
    }),
    prisma.role.upsert({
      where: { name: 'employee' },
      update: {},
      create: { name: 'employee', description: 'Сотрудник, доступ по полномочиям' },
    }),
    prisma.role.upsert({
      where: { name: 'customer' },
      update: {},
      create: { name: 'customer', description: 'Покупатель' },
    }),
  ]);
  console.log(`✅ Роли: admin(${adminRole.id}), employee(${employeeRole.id}), customer(${customerRole.id})`);

  // ────────────────────────────────────────────────────────────────────────────
  // 3. ПОЛНОМОЧИЯ
  // ────────────────────────────────────────────────────────────────────────────
  const respCodes = [
    { code: 'orders', name: 'Работа с заказами' },
    { code: 'warehouse', name: 'Управление складом' },
    { code: 'clients', name: 'Работа с клиентами' },
    { code: 'products', name: 'Управление товарами' },
    { code: 'employees', name: 'Управление сотрудниками' },
    { code: 'reports', name: 'Отчёты и аналитика' },
    { code: 'pos', name: 'Кассовый интерфейс' },
  ];
  const responsibilities = await Promise.all(
    respCodes.map((r) =>
      prisma.responsibility.upsert({
        where: { code: r.code },
        update: { name: r.name },
        create: r,
      }),
    ),
  );
  console.log(`✅ Полномочий: ${responsibilities.length}`);

  // ────────────────────────────────────────────────────────────────────────────
  // 4. ПОЛЬЗОВАТЕЛИ
  // ────────────────────────────────────────────────────────────────────────────
  const hash = (pw: string) => bcrypt.hash(pw, 10);

  const usersData = [
    // Системные
    {
      email: 'admin@tech.com', username: 'admin', password: 'admin123',
      firstName: 'Дмитрий', lastName: 'Соколов', phone: '+7 (999) 999-00-01',
      roleId: adminRole.id,
      avatar: 'https://i.pravatar.cc/150?img=68',
    },
    {
      email: 'employee@tech.com', username: 'employee', password: 'employee123',
      firstName: 'Мария', lastName: 'Петрова', phone: '+7 (999) 888-00-02',
      roleId: employeeRole.id,
      avatar: 'https://i.pravatar.cc/150?img=47',
    },
    // Покупатели
    {
      email: 'ivan.petrov@gmail.com', username: 'ivan_petrov', password: 'pass1234',
      firstName: 'Иван', lastName: 'Петров', phone: '+7 (916) 123-45-67',
      roleId: customerRole.id,
      avatar: 'https://i.pravatar.cc/150?img=12',
    },
    {
      email: 'sashapupsik@gmail.com', username: 'SashaPupsik', password: 'Samir2007',
      firstName: 'Самир', lastName: 'Галиев', phone: '+7 (986) 712-07-03',
      roleId: customerRole.id,
      avatar: 'https://i.pravatar.cc/150?img=12',
    },
    {
      email: 'anna.smirnova@mail.ru', username: 'anna_sm', password: 'pass1234',
      firstName: 'Анна', lastName: 'Смирнова', phone: '+7 (926) 234-56-78',
      roleId: customerRole.id,
      avatar: 'https://i.pravatar.cc/150?img=32',
    },
    {
      email: 'alexey.volkov@yandex.ru', username: 'alexey_v', password: 'pass1234',
      firstName: 'Алексей', lastName: 'Волков', phone: '+7 (903) 345-67-89',
      roleId: customerRole.id,
      avatar: 'https://i.pravatar.cc/150?img=15',
    },
    {
      email: 'elena.kozlova@gmail.com', username: 'elena_koz', password: 'pass1234',
      firstName: 'Елена', lastName: 'Козлова', phone: '+7 (917) 456-78-90',
      roleId: customerRole.id,
      avatar: 'https://i.pravatar.cc/150?img=44',
    },
    {
      email: 'mikhail.novikov@mail.ru', username: 'misha_nov', password: 'pass1234',
      firstName: 'Михаил', lastName: 'Новиков', phone: '+7 (965) 567-89-01',
      roleId: customerRole.id,
      avatar: 'https://i.pravatar.cc/150?img=3',
    },
    {
      email: 'olga.morozova@gmail.com', username: 'olga_m', password: 'pass1234',
      firstName: 'Ольга', lastName: 'Морозова', phone: '+7 (977) 678-90-12',
      roleId: customerRole.id,
      avatar: 'https://i.pravatar.cc/150?img=56',
    },
  ];

  const createdUsers: User[] = [];
  for (const u of usersData) {
    const user = await prisma.user.create({
      data: {
        email: u.email,
        username: u.username,
        passwordHash: await hash(u.password),
        firstName: u.firstName,
        lastName: u.lastName,
        publicName: `${u.firstName} ${u.lastName}`,
        phone: u.phone,
        roleId: u.roleId,
        avatarUrl: u.avatar,
        status: 'active',
      },
    });
    createdUsers.push(user);
  }

  const [admin, employee, ivan, anna, alexey, elena, mikhail, olga] = createdUsers;

  // Права сотруднику
  const empResp = responsibilities.filter((r) => ['orders', 'warehouse', 'clients'].includes(r.code));
  await Promise.all(
    empResp.map((r) =>
      prisma.userResponsibility.create({ data: { userId: employee.id, responsibilityId: r.id } }),
    ),
  );
  console.log(`✅ Пользователей: ${createdUsers.length} (admin, employee + 6 покупателей)`);

  // ────────────────────────────────────────────────────────────────────────────
  // 5. КАТЕГОРИИ
  // ────────────────────────────────────────────────────────────────────────────
  const categoriesData = [
    { name: 'Смартфоны', slug: 'smartphones', imageUrl: 'https://res.cloudinary.com/drvbghpni/image/upload/v1774645833/smartphones_z9ccfj.png' },
    { name: 'Ноутбуки', slug: 'laptops', imageUrl: 'https://res.cloudinary.com/drvbghpni/image/upload/v1774645832/laptops_iw3bft.png' },
    { name: 'Планшеты', slug: 'tablets', imageUrl: 'https://res.cloudinary.com/drvbghpni/image/upload/v1774645834/tablets_zsfuhr.png' },
    { name: 'Умные часы', slug: 'smartwatches', imageUrl: 'https://res.cloudinary.com/drvbghpni/image/upload/v1774646488/smartwatches_zzcakv.png' },
    { name: 'Колонки', slug: 'speakers', imageUrl: 'https://res.cloudinary.com/drvbghpni/image/upload/v1774645832/speakers_r1jdlz.png' },
    { name: 'Телевизоры', slug: 'tv', imageUrl: 'https://res.cloudinary.com/drvbghpni/image/upload/v1774646488/tv_cjcihb.png' },
    { name: 'Мониторы', slug: 'monitors', imageUrl: 'https://res.cloudinary.com/drvbghpni/image/upload/v1774645832/monitors_eqhctx.png' },
    { name: 'Наушники', slug: 'headphones', imageUrl: 'https://res.cloudinary.com/drvbghpni/image/upload/v1774646489/headphones_dhdgbp.png' },
    { name: 'Приставки', slug: 'consoles', imageUrl: 'https://res.cloudinary.com/drvbghpni/image/upload/v1774645831/consoles_nn3lkd.png' },
  ];

  const categories = await Promise.all(
    categoriesData.map((c) =>
      prisma.category.create({ data: c }),
    ),
  );

  // Обновляем список переменных, чтобы бэкенд не ругался
  const [catPhones, catLaptops, catTablets, catWatches, catSpeakers, catTVs, catComputers, catMonitors, catConsoles] = categories;
  console.log(`✅ Категорий: ${categories.length}`);
  // ────────────────────────────────────────────────────────────────────────────
  // 6. ПРОМО-БАННЕРЫ
  // ────────────────────────────────────────────────────────────────────────────
  const bannersData = [
    {
      title: 'Новинки акустики',
      subtitle: 'JBL, Sony, Marshall — лучший звук этой осени',
      discount: null,
      imageUrl: 'https://res.cloudinary.com/drvbghpni/image/upload/v1774648872/marshall_uaha6v.png',
      targetUrl: '/catalog?category=speakers',
      isActive: true,
    },
    {
      title: 'iPhone 17 уже здесь',
      subtitle: 'Ультратонкий дизайн. Чип A19 Pro и революционная камера.',
      discount: null,
      imageUrl: 'https://res.cloudinary.com/drvbghpni/image/upload/v1774649349/iphone17_pl9upz.png',
      targetUrl: '/catalog?category=smartphones',
      isActive: true,
    },
    {
      title: 'Погружение в звук',
      subtitle: 'Премиальные наушники: AirPods Max, Sony и Marshall',
      discount: '-20%',
      imageUrl: 'https://res.cloudinary.com/drvbghpni/image/upload/v1774649878/AirPods_Max_yff0hl.png',
      targetUrl: '/catalog?category=headphones',
      isActive: true,
    },
  ];
  await prisma.promoBanner.createMany({ data: bannersData });
  console.log(`✅ Баннеров: ${bannersData.length}`);

  // ────────────────────────────────────────────────────────────────────────────
  // 7. ТОВАРЫ (25 штук по 5 категориям)
  // ────────────────────────────────────────────────────────────────────────────
  type ProductSeed = {
    sku: string; name: string; description: string;
    price: number; oldPrice?: number; stockQuantity: number;
    categoryId: number; isNew?: boolean; specs: object;
    images: string[]; // [0] → imageUrl (главное), все → ProductImage галерея
  };

  const productsData: ProductSeed[] = [
    // ── Смартфоны (3) ──────────────────────────────────────────────────────
    {
      sku: 'IPHONE15PRO-256', categoryId: catPhones.id, isNew: true,
      name: 'Apple iPhone 15 Pro 256 ГБ',
      description: 'Профессиональная камера ProRAW, чип A17 Pro, корпус из титана.',
      price: 119990, oldPrice: 129990, stockQuantity: 15,
      images: [
        'https://cdn.dummyjson.com/products/images/smartphones/iPhone%20X/1.png'
      ],
      specs: { "Экран": "6.1 OLED", "Процессор": "Apple A17 Pro", "Оперативная память": "8 ГБ", "Встроенная память": "256 ГБ", "Камера": "48 Мп + 12 Мп", "Батарея": "3274 мАч" },
    },
    {
      sku: 'SAMSUNG-S24U-256', categoryId: catPhones.id,
      name: 'Samsung Galaxy S24 Ultra 256 ГБ',
      description: 'Флагман Samsung с интегрированным S Pen, камерой 200 Мп и AI-функциями.',
      price: 109990, stockQuantity: 12,
      images: [
        'https://cdn.dummyjson.com/products/images/smartphones/Samsung%20Galaxy%20S10/1.png'
      ],
      specs: { "Экран": "6.8 AMOLED", "Процессор": "Snapdragon 8 Gen 3", "Оперативная память": "12 ГБ", "Встроенная память": "256 ГБ", "Камера": "200 Мп", "Батарея": "5000 мАч" },
    },
    {
      sku: 'GOOGLE-PIXEL8-128', categoryId: catPhones.id,
      name: 'Google Pixel 8 128 ГБ',
      description: 'Лучшая ИИ-камера в смартфоне. Чип Google Tensor G3.',
      price: 64990, oldPrice: 69990, stockQuantity: 18,
      images: [
        'https://cdn.dummyjson.com/products/images/smartphones/iPhone%2013%20Pro/1.png'
      ],
      specs: { "Экран": "6.2 OLED", "Процессор": "Google Tensor G3", "Оперативная память": "8 ГБ", "Встроенная память": "128 ГБ", "Камера": "50 Мп", "Батарея": "4575 мАч" },
    },

    // ── Ноутбуки (3) ───────────────────────────────────────────────────────
    {
      sku: 'MBP14-M3-512', categoryId: catLaptops.id, isNew: true,
      name: 'Apple MacBook Pro 14" M3 512 ГБ',
      description: 'Профессиональный ноутбук с чипом M3 и дисплеем Liquid Retina XDR.',
      price: 199990, stockQuantity: 8,
      images: [
        'https://cdn.dummyjson.com/products/images/laptops/MacBook%20Pro/1.png'
      ],
      specs: { "Экран": "14.2 Liquid Retina XDR", "Процессор": "Apple M3 (8-core)", "Оперативная память": "8 ГБ", "Накопитель": "512 ГБ SSD", "Время работы": "до 22 ч", "Вес": "1.55 кг" },
    },
    {
      sku: 'DELL-XPS-13-i7-1TB', categoryId: catLaptops.id,
      name: 'Dell XPS 13 Plus Intel i7',
      description: 'Премиум ноутбук с сенсорным дисплеем OLED.',
      price: 169990, oldPrice: 189990, stockQuantity: 6,
      images: [
        'https://cdn.dummyjson.com/products/images/laptops/Apple%20MacBook%20Pro%2014/1.png'
      ],
      specs: { "Экран": "13.4 OLED Touch", "Процессор": "Intel Core i7-1360P", "Оперативная память": "32 ГБ", "Накопитель": "1 ТБ SSD", "ОС": "Windows 11 Pro", "Вес": "1.23 кг" },
    },
    {
      sku: 'ASUS-ROG-G16', categoryId: catLaptops.id,
      name: 'ASUS ROG Zephyrus G16',
      description: 'Игровой ноутбук с видеокартой RTX 4070. 240 Гц OLED.',
      price: 149990, stockQuantity: 5,
      images: [
        'https://cdn.dummyjson.com/products/images/laptops/MacBook%20Pro/1.png'
      ],
      specs: { "Экран": "16 QHD+ 240 Гц", "Процессор": "Intel Core i9", "Видеокарта": "RTX 4070 8 ГБ", "Оперативная память": "16 ГБ", "Накопитель": "1 ТБ SSD", "Вес": "1.85 кг" },
    },

    // ── Планшеты (3) ───────────────────────────────────────────────────────
    {
      sku: 'IPADPRO13-M4-256', categoryId: catTablets.id, isNew: true,
      name: 'Apple iPad Pro 13" M4',
      description: 'Самый мощный планшет Apple с чипом M4.',
      price: 129990, stockQuantity: 10,
      images: [
        'https://cdn.dummyjson.com/products/images/tablets/iPad%20Mini%202021%20Starlight/1.png'
      ],
      specs: { "Экран": "13 Ultra Retina XDR", "Процессор": "Apple M4", "Оперативная память": "8 ГБ", "Встроенная память": "256 ГБ", "Камера": "12 Мп", "Интерфейс": "USB-C" },
    },
    {
      sku: 'SAMSUNG-TABA9P-256', categoryId: catTablets.id,
      name: 'Samsung Galaxy Tab A9+',
      description: 'Отличный планшет с большим ЖК-экраном.',
      price: 36990, oldPrice: 42990, stockQuantity: 25,
      images: [
        'https://cdn.dummyjson.com/products/images/tablets/Apple%20iPad%20Air/1.png'
      ],
      specs: { "Экран": "11 IPS LCD", "Процессор": "Snapdragon 695", "Оперативная память": "8 ГБ", "Встроенная память": "256 ГБ", "Батарея": "7040 мАч", "ОС": "Android" },
    },
    {
      sku: 'XIAOMI-PAD6', categoryId: catTablets.id,
      name: 'Xiaomi Pad 6',
      description: 'Производительный планшет на Snapdragon 870.',
      price: 32990, stockQuantity: 14,
      images: [
        'https://cdn.dummyjson.com/products/images/tablets/iPad%20Mini%202021%20Starlight/1.png'
      ],
      specs: { "Экран": "11 IPS 144 Гц", "Процессор": "Snapdragon 870", "Оперативная память": "8 ГБ", "Встроенная память": "256 ГБ", "Батарея": "8840 мАч", "ОС": "MIUI Pad" },
    },

    // ── Часы (3) ─────────────────────────────────────────────────────
    {
      sku: 'AW-ULTRA2-BLK', categoryId: catWatches.id, isNew: true,
      name: 'Apple Watch Ultra 2',
      description: 'Самые мощные часы Apple для экстремального спорта.',
      price: 89990, stockQuantity: 7,
      images: [
        'https://cdn.dummyjson.com/products/images/mobile-accessories/Apple%20Watch%20Series%208/1.png'
      ],
      specs: { "Дисплей": "49 мм Retina OLED", "Материал": "Титан", "Влагозащита": "100 м", "Время работы": "до 72 ч", "Связь": "GPS, Cellular", "Датчики": "ЭКГ, Пульсоксиметр" },
    },
    {
      sku: 'SAMSUNG-GW6-44', categoryId: catWatches.id,
      name: 'Samsung Galaxy Watch 6 44 мм',
      description: 'Умные часы Samsung с мониторингом здоровья.',
      price: 24990, oldPrice: 29990, stockQuantity: 22,
      images: [
        'https://cdn.dummyjson.com/products/images/mobile-accessories/Apple%20Watch%20Series%208/1.png'
      ],
      specs: { "Дисплей": "1.5 AMOLED", "Материал": "Алюминий", "Влагозащита": "IP68 (50 м)", "Время работы": "до 40 ч", "Связь": "Bluetooth 5.3", "ОС": "Wear OS 4" },
    },
    {
      sku: 'GARMIN-FENIX7S', categoryId: catWatches.id,
      name: 'Garmin Fenix 7S',
      description: 'Спортивные GPS-часы с солнечной зарядкой.',
      price: 64990, stockQuantity: 6,
      images: [
        'https://cdn.dummyjson.com/products/images/mobile-accessories/Apple%20Watch%20Series%208/1.png'
      ],
      specs: { "Дисплей": "MIP трансфлективный", "Материал": "Нержавеющая сталь", "Влагозащита": "100 м", "Время работы": "до 11 дней", "Карты": "Топографические", "Датчики": "Elevate 4" },
    },

    // ── Колонки (3) ────────────────────────────────────────────────────────
    {
      sku: 'JBL-CHARGE5-BLK', categoryId: catSpeakers.id,
      name: 'JBL Charge 5 Чёрный',
      description: 'Портативная колонка с зарядкой устройств и IP67.',
      price: 14990, oldPrice: 17990, stockQuantity: 40,
      images: [
        'https://cdn.dummyjson.com/products/images/audio/Amazon%20Echo%20Plus/1.png'
      ],
      specs: { "Мощность": "40 Вт", "Диапазон частот": "65 Гц — 20 кГц", "Время работы": "до 20 ч", "Влагозащита": "IP67", "Интерфейс": "Bluetooth 5.1", "Вес": "960 г" },
    },
    {
      sku: 'SONY-SRS-XB100', categoryId: catSpeakers.id,
      name: 'Sony SRS-XB100',
      description: 'Компактная колонка с чистым звуком и 16 ч автономности.',
      price: 4990, oldPrice: 6490, stockQuantity: 60,
      images: [
        'https://cdn.dummyjson.com/products/images/audio/Amazon%20Echo%20Plus/1.png'
      ],
      specs: { "Мощность": "3.6 Вт", "Диапазон частот": "20 Гц — 20 кГц", "Время работы": "до 16 ч", "Влагозащита": "IP67", "Интерфейс": "Bluetooth 5.3", "Вес": "164 г" },
    },
    {
      sku: 'MARSHALL-ACTON3', categoryId: catSpeakers.id,
      name: 'Marshall Acton III',
      description: 'Легендарная домашняя акустика Marshall с Bluetooth.',
      price: 39990, stockQuantity: 10,
      images: [
        'https://cdn.dummyjson.com/products/images/audio/Amazon%20Echo%20Plus/1.png'
      ],
      specs: { "Мощность": "60 Вт", "Диапазон частот": "45 Гц — 20 кГц", "Питание": "От сети", "Управление": "Аналоговые ручки", "Интерфейс": "Bluetooth 5.2, Aux", "Вес": "2.85 кг" },
    }
  ];

  const appleSkuPref = ['IPHONE', 'MBP', 'MBA', 'IPAD', 'AW-'];
  const createdProducts: any[] = [];
  for (const p of productsData) {
    const isApple = appleSkuPref.some((prefix) => p.sku.startsWith(prefix));
    const product = await prisma.product.create({
      data: {
        categoryId: p.categoryId,
        name: p.name,
        description: p.description,
        price: p.price,
        oldPrice: p.oldPrice ?? null,
        stockQuantity: p.stockQuantity,
        sku: p.sku,
        imageUrl: p.images[0],
        isActive: true,
        costPrice: Math.round(p.price * 0.65),
        supplier: isApple ? 'Apple Distribution International' : 'Global Electronics Ltd.',
      },
    });
    // Сохраняем все фото в галерею
    await prisma.productImage.createMany({
      data: p.images.map((url, idx) => ({
        productId: product.id,
        url,
        isMain: idx === 0,
        sortOrder: idx,
      })),
    });
    createdProducts.push(product);
  }

  // ────────────────────────────────────────────────────────────────────────────
  // 8. ОТЗЫВЫ (обновленные индексы)
  // ────────────────────────────────────────────────────────────────────────────
  const reviewsMap: Array<{
    product: (typeof createdProducts)[0];
    reviews: Array<{ user: User; rating: number; pros: string; cons?: string; date: string }>;
  }> = [
      {
        product: createdProducts[0], // iPhone
        reviews: [
          { user: ivan, rating: 5, date: '2024-09-15', pros: 'Отличный смартфон! USB-C наконец-то.' },
          { user: anna, rating: 5, date: '2024-10-02', pros: 'Перешла с Android — и ни капли не жалею.' },
        ],
      },
      {
        product: createdProducts[3], // MacBook
        reviews: [
          { user: elena, rating: 5, date: '2024-10-05', pros: 'Быстрый, тихий, отличный экран.' },
        ],
      },
      {
        product: createdProducts[14], // Marshall
        reviews: [
          { user: alexey, rating: 5, date: '2024-04-15', pros: 'Звук тёплый, объёмный. Стоит как арт-объект.' },
        ],
      }
    ];

  let reviewCount = 0;
  for (const { product, reviews } of reviewsMap) {
    for (const r of reviews) {
      await prisma.review.create({
        data: {
          productId: product.id,
          userId: r.user.id,
          rating: r.rating,
          pros: r.pros,
          cons: r.cons ?? null,
          createdAt: new Date(r.date),
        },
      });
      reviewCount++;
    }
    const avg = reviews.reduce((s, r) => s + r.rating, 0) / reviews.length;
    await prisma.product.update({
      where: { id: product.id },
      data: { averageRating: Math.round(avg * 10) / 10, reviewCount: reviews.length },
    });
  }
  console.log(`✅ Отзывов: ${reviewCount}`);

  // ────────────────────────────────────────────────────────────────────────────
  // 9. СИСТЕМНЫЕ НАСТРОЙКИ
  // ────────────────────────────────────────────────────────────────────────────
  const systemSettings = [
    { category: 'delivery', key: 'sdekEnabled', value: 'true' },
    { category: 'delivery', key: 'pickupEnabled', value: 'true' },
    { category: 'delivery', key: 'pochtaEnabled', value: 'true' },
    { category: 'payments', key: 'sbpEnabled', value: 'true' },
    { category: 'payments', key: 'stripeEnabled', value: 'false' },
    { category: 'security', key: 'twoFactorAuth', value: 'false' },
    { category: 'security', key: 'sessionTimeoutMinutes', value: '60' },
    { category: 'security', key: 'dataEncryption', value: 'true' },
  ];
  await Promise.all(
    systemSettings.map((s) =>
      prisma.systemSetting.upsert({
        where: { category_key: { category: s.category, key: s.key } },
        update: { value: s.value },
        create: s,
      }),
    ),
  );
  console.log(`✅ Системных настроек: ${systemSettings.length}`);

  // ────────────────────────────────────────────────────────────────────────────
  // 10. ТЕСТОВЫЙ ЗАКАЗ ДЛЯ POS
  // ────────────────────────────────────────────────────────────────────────────
  const posOrder = await prisma.order.create({
    data: {
      userId: ivan.id,
      deliveryType: 'pickup',
      status: 'shipped',
      pickupCode: '1GWE3W0Q1P',
      totalAmount: createdProducts[0].price,
      items: {
        create: {
          productId: createdProducts[0].id,
          quantity: 1,
          priceAtMoment: createdProducts[0].price,
        },
      },
    },
  });
  console.log(`✅ POS-заказ: id=${posOrder.id}, pickupCode=${posOrder.pickupCode}`);

  console.log('\n🎉 Сидирование завершено!');
  console.log('─────────────────────────────────────────');
  console.log(`  Пользователей:  ${createdUsers.length}`);
  console.log(`  Категорий:      ${categories.length}`);
  console.log(`  Баннеров:       ${bannersData.length}`);
  console.log(`  Товаров:        ${createdProducts.length}`);
  console.log(`  Отзывов:        ${reviewCount}`);
  console.log('─────────────────────────────────────────');
  console.log('  admin@tech.com    / admin123');
  console.log('  employee@tech.com / employee123');
  console.log('  ivan.petrov@gmail.com / pass1234');
  console.log('─────────────────────────────────────────');
}

main()
  .catch((e) => {
    console.error('❌ Ошибка сидирования:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());