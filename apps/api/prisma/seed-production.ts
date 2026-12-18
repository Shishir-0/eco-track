import { PrismaClient } from '@prisma/client';
import { ensureProductionCatalog } from '../../web/lib/server/bootstrap-catalog';

const prisma = new PrismaClient();

async function main() {
  console.log('Running safe, idempotent production reference catalog initialization...');
  await ensureProductionCatalog(prisma);
  const [institutions, departments, products, alternatives] = await Promise.all([
    prisma.institution.count({ where: { isActive: true } }),
    prisma.department.count(),
    prisma.plasticProduct.count(),
    prisma.alternative.count(),
  ]);
  console.log('Production catalog ready:', { institutions, departments, products, alternatives });
}

main()
  .catch((err) => {
    console.error('Production catalog seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
