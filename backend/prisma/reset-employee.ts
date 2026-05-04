import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const employeeRole = await prisma.role.findUnique({ where: { name: 'employee' } });
  if (!employeeRole) { console.error('Роль employee не найдена'); return; }

  // Сбрасываем employee@tech.com обратно на роль employee
  const user = await prisma.user.update({
    where: { email: 'employee@tech.com' },
    data: {
      roleId: employeeRole.id,
      passwordHash: await bcrypt.hash('employee123', 10),
      status: 'inactive',
    },
  });

  // Восстанавливаем базовые полномочия: orders, warehouse, clients
  await prisma.userResponsibility.deleteMany({ where: { userId: user.id } });

  const resps = await prisma.responsibility.findMany({
    where: { code: { in: ['orders', 'warehouse', 'clients'] } },
  });

  await prisma.userResponsibility.createMany({
    data: resps.map(r => ({ userId: user.id, responsibilityId: r.id })),
  });

  console.log(`✅ employee@tech.com сброшен: roleId=${user.roleId}, прав: ${resps.length}`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
