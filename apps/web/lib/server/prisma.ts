import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as {
  ecotrackPrisma?: PrismaClient;
};

export const prisma =
  globalForPrisma.ecotrackPrisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.ecotrackPrisma = prisma;
}
