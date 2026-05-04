/**
 * Одноразовый data-fix: переводит все пикап-заказы со статусом 'shipped'
 * (старая семантика «Готов к выдаче») на новый статус 'ready_for_pickup'.
 *
 * Запуск (из apps/backend):
 *   npx ts-node prisma/migrate-shipped-pickup.ts
 *   # или
 *   npx tsx prisma/migrate-shipped-pickup.ts
 *
 * Идемпотентен: повторный запуск ничего не сделает (уже мигрированные заказы
 * имеют статус 'ready_for_pickup' и не попадают под where).
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
    const result = await prisma.order.updateMany({
        where: { status: 'shipped', deliveryType: 'pickup' },
        data: { status: 'ready_for_pickup' },
    });

    console.log(`[migrate-shipped-pickup] Обновлено заказов: ${result.count}`);
}

main()
    .catch((err) => {
        console.error('[migrate-shipped-pickup] Ошибка:', err);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
