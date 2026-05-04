import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Начинаем патчинг характеристик (specs) без удаления данных...\n');

  const productsData = [
    // ── Смартфоны ──────────────────────────────────────────────────────
    {
      sku: 'IPHONE15PRO-256',
      specs: { "Экран": "6.1 OLED", "Процессор": "Apple A17 Pro", "Оперативная память": "8 ГБ", "Встроенная память": "256 ГБ", "Камера": "48 Мп + 12 Мп", "Батарея": "3274 мАч" },
    },
    {
      sku: 'SAMSUNG-S24U-256',
      specs: { "Экран": "6.8 AMOLED", "Процессор": "Snapdragon 8 Gen 3", "Оперативная память": "12 ГБ", "Встроенная память": "256 ГБ", "Камера": "200 Мп", "Батарея": "5000 мАч" },
    },
    {
      sku: 'GOOGLE-PIXEL8-128',
      specs: { "Экран": "6.2 OLED", "Процессор": "Google Tensor G3", "Оперативная память": "8 ГБ", "Встроенная память": "128 ГБ", "Камера": "50 Мп", "Батарея": "4575 мАч" },
    },

    // ── Ноутбуки ───────────────────────────────────────────────────────
    {
      sku: 'MBP14-M3-512',
      specs: { "Экран": "14.2 Liquid Retina XDR", "Процессор": "Apple M3 (8-core)", "Оперативная память": "8 ГБ", "Накопитель": "512 ГБ SSD", "Время работы": "до 22 ч", "Вес": "1.55 кг" },
    },
    {
      sku: 'DELL-XPS-13-i7-1TB',
      specs: { "Экран": "13.4 OLED Touch", "Процессор": "Intel Core i7-1360P", "Оперативная память": "32 ГБ", "Накопитель": "1 ТБ SSD", "ОС": "Windows 11 Pro", "Вес": "1.23 кг" },
    },
    {
      sku: 'ASUS-ROG-G16',
      specs: { "Экран": "16 QHD+ 240 Гц", "Процессор": "Intel Core i9", "Видеокарта": "RTX 4070 8 ГБ", "Оперативная память": "16 ГБ", "Накопитель": "1 ТБ SSD", "Вес": "1.85 кг" },
    },

    // ── Планшеты ───────────────────────────────────────────────────────
    {
      sku: 'IPADPRO13-M4-256',
      specs: { "Экран": "13 Ultra Retina XDR", "Процессор": "Apple M4", "Оперативная память": "8 ГБ", "Встроенная память": "256 ГБ", "Камера": "12 Мп", "Интерфейс": "USB-C" },
    },
    {
      sku: 'SAMSUNG-TABA9P-256',
      specs: { "Экран": "11 IPS LCD", "Процессор": "Snapdragon 695", "Оперативная память": "8 ГБ", "Встроенная память": "256 ГБ", "Батарея": "7040 мАч", "ОС": "Android" },
    },
    {
      sku: 'XIAOMI-PAD6',
      specs: { "Экран": "11 IPS 144 Гц", "Процессор": "Snapdragon 870", "Оперативная память": "8 ГБ", "Встроенная память": "256 ГБ", "Батарея": "8840 мАч", "ОС": "MIUI Pad" },
    },

    // ── Часы ─────────────────────────────────────────────────────
    {
      sku: 'AW-ULTRA2-BLK',
      specs: { "Дисплей": "49 мм Retina OLED", "Материал": "Титан", "Влагозащита": "100 м", "Время работы": "до 72 ч", "Связь": "GPS, Cellular", "Датчики": "ЭКГ, Пульсоксиметр" },
    },
    {
      sku: 'SAMSUNG-GW6-44',
      specs: { "Дисплей": "1.5 AMOLED", "Материал": "Алюминий", "Влагозащита": "IP68 (50 м)", "Время работы": "до 40 ч", "Связь": "Bluetooth 5.3", "ОС": "Wear OS 4" },
    },
    {
      sku: 'GARMIN-FENIX7S',
      specs: { "Дисплей": "MIP трансфлективный", "Материал": "Нержавеющая сталь", "Влагозащита": "100 м", "Время работы": "до 11 дней", "Карты": "Топографические", "Датчики": "Elevate 4" },
    },

    // ── Колонки ────────────────────────────────────────────────────────
    {
      sku: 'JBL-CHARGE5-BLK',
      specs: { "Мощность": "40 Вт", "Диапазон частот": "65 Гц — 20 кГц", "Время работы": "до 20 ч", "Влагозащита": "IP67", "Интерфейс": "Bluetooth 5.1", "Вес": "960 г" },
    },
    {
      sku: 'SONY-SRS-XB100',
      specs: { "Мощность": "3.6 Вт", "Диапазон частот": "20 Гц — 20 кГц", "Время работы": "до 16 ч", "Влагозащита": "IP67", "Интерфейс": "Bluetooth 5.3", "Вес": "164 г" },
    },
    {
      sku: 'MARSHALL-ACTON3',
      specs: { "Мощность": "60 Вт", "Диапазон частот": "45 Гц — 20 кГц", "Питание": "От сети", "Управление": "Аналоговые ручки", "Интерфейс": "Bluetooth 5.2, Aux", "Вес": "2.85 кг" },
    }
  ];

  let skippedCount = 0;
  let updatedCount = 0;

  for (const p of productsData) {
    const product = await prisma.product.findUnique({
      where: { sku: p.sku }
    });

    if (!product) {
      console.log(`⚠️ Товар со SKU ${p.sku} не найден в БД, пропускаем...`);
      skippedCount++;
      continue;
    }

    console.log(`✅ Обновление характеристик для ${p.sku} (ID: ${product.id})...`);

    // Обходим ключи и значения из specs
    for (const [attrName, attrValue] of Object.entries(p.specs)) {
      
      // Находим или создаем атрибут (название характеристики)
      let attribute = await prisma.attribute.findFirst({
        where: { name: attrName }
      });

      if (!attribute) {
        attribute = await prisma.attribute.create({
          data: { name: attrName }
        });
      }

      // Добавляем значение атрибута к товару (update если уже есть)
      await prisma.productAttributeValue.upsert({
        where: {
          productId_attributeId: {
            productId: product.id,
            attributeId: attribute.id
          }
        },
        update: {
          value: attrValue
        },
        create: {
          productId: product.id,
          attributeId: attribute.id,
          value: attrValue
        }
      });
    }
    updatedCount++;
  }

  console.log('\n🎉 Патчинг успешно завершен!');
  console.log(`Обновлено товаров: ${updatedCount}`);
  console.log(`Пропущено товаров: ${skippedCount}\n`);
}

main()
  .catch((e) => {
    console.error('❌ Ошибка патчинга:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
