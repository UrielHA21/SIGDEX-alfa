import { PrismaClient } from '@prisma/client';

const globalForPrisma = global as unknown as { prisma: PrismaClient };

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient(); // Puede ir vacío o con { log: ['query'] }, pero nada más.

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
export default prisma; // Added default export to maintain compatibility with existing index.ts

