import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Вспомогательные функции для генерации случайностей
const randomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const randomItem = <T>(arr: T[]): T => arr[randomInt(0, arr.length - 1)];

// Генерация случайной даты за последний год
const randomDateLastYear = () => {
    const now = new Date();
    const past = new Date(now.getTime() - randomInt(1, 365) * 24 * 60 * 60 * 1000);
    return past;
};

async function main() {
    console.log('🌱 Начинаем генерацию статистики для дашборда...\n');

    // 1. Получаем покупателей, СТРОГО исключая твой аккаунт
    const users = await prisma.user.findMany({
        where: {
            role: { name: 'customer' },
            email: { not: 'sashapupsik2026@gmail.com' }
        }
    });

    if (users.length === 0) {
        throw new Error('❌ Не найдено покупателей для генерации заказов!');
    }

    // 2. Получаем все товары
    const products = await prisma.product.findMany();
    if (products.length === 0) {
        throw new Error('❌ Не найдено товаров в БД!');
    }

    console.log(`Найдено пользователей: ${users.length}, товаров: ${products.length}. Генерируем 300 заказов...`);

    // 3. ГЕНЕРАЦИЯ 300 ЗАКАЗОВ
    const statuses = ['delivered', 'delivered', 'delivered', 'delivered', 'shipped', 'cancelled'];
    const deliveryTypes = ['pickup', 'courier'];

    let totalRevenue = 0;

    for (let i = 0; i < 300; i++) {
        const user = randomItem(users);
        const orderDate = randomDateLastYear();
        const status = randomItem(statuses);
        const numItems = randomInt(1, 3); // От 1 до 3 разных товаров в чеке

        const itemsData: { productId: number; quantity: number; priceAtMoment: number }[] = [];
        let orderTotal = 0;

        for (let j = 0; j < numItems; j++) {
            const product = randomItem(products);
            const quantity = randomInt(1, 2);
            const price = Number(product.price);

            itemsData.push({
                productId: product.id,
                quantity: quantity,
                priceAtMoment: price
            });
            orderTotal += price * quantity;
        }

        totalRevenue += orderTotal;

        // Создаем заказ
        await prisma.order.create({
            data: {
                userId: user.id,
                deliveryType: randomItem(deliveryTypes),
                status: status,
                totalAmount: orderTotal,
                createdAt: orderDate,
                // Если заказ доставлен, сразу генерируем ему успешную оплату тем же днем
                ...(status === 'delivered' ? {
                    payments: {
                        create: {
                            paymentMethod: randomItem(['card', 'sbp', 'cash']),
                            amount: orderTotal,
                            status: 'success',
                            paymentDate: orderDate,
                            transactionUuid: `mock-txn-${Date.now()}-${i}`
                        }
                    }
                } : {}),
                items: {
                    create: itemsData
                }
            }
        });

        if ((i + 1) % 50 === 0) console.log(`⏳ Создано ${i + 1} / 300 заказов...`);
    }

    console.log(`✅ 300 заказов успешно сгенерировано! Примерная добавленная выручка: ${totalRevenue.toLocaleString('ru-RU')} ₽\n`);

    // 4. ГЕНЕРАЦИЯ ОТЗЫВОВ
    console.log('📝 Генерируем случайные отзывы...');

    const prosTemplates = [
        'Отличное качество, превзошло ожидания!', 'Работает стабильно, покупкой доволен.',
        'Лучшее соотношение цены и качества.', 'Доставили быстро, упаковка целая.',
        'Пользуюсь уже месяц, никаких нареканий.'
    ];
    const consTemplates = [
        'Немного маркий корпус.', 'Хотелось бы более длинный кабель в комплекте.',
        'Цена кусается, но оно того стоит.', 'Слегка тяжеловат.', null, null, null // null чтобы не всегда были минусы
    ];

    const numReviews = 20;
    const reviewedProductIds = new Set<number>();

    for (let i = 0; i < numReviews; i++) {
        const user = randomItem(users);
        const product = randomItem(products);
        reviewedProductIds.add(product.id);

        // Проверяем, не писал ли уже этот юзер отзыв на этот товар (чтобы не нарушать логику)
        const existing = await prisma.review.findFirst({
            where: { userId: user.id, productId: product.id }
        });

        if (!existing) {
            await prisma.review.create({
                data: {
                    userId: user.id,
                    productId: product.id,
                    rating: randomInt(4, 5), // Ставим хорошие оценки, чтобы не портить стату :)
                    pros: randomItem(prosTemplates),
                    cons: randomItem(consTemplates),
                    createdAt: randomDateLastYear()
                }
            });
        }
    }

    // 5. ПЕРЕСЧЕТ РЕЙТИНГОВ ТОВАРОВ
    console.log('🔄 Пересчитываем средние рейтинги товаров...');
    for (const productId of reviewedProductIds) {
        const productReviews = await prisma.review.findMany({
            where: { productId: productId }
        });

        if (productReviews.length > 0) {
            const avg = productReviews.reduce((sum, r) => sum + r.rating, 0) / productReviews.length;
            await prisma.product.update({
                where: { id: productId },
                data: {
                    averageRating: Math.round(avg * 10) / 10,
                    reviewCount: productReviews.length
                }
            });
        }
    }

    console.log('\n🎉 Все готово! Дашборд теперь должен выглядеть потрясающе!');
}

main()
    .catch((e) => {
        console.error('❌ Ошибка при генерации статистики:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });