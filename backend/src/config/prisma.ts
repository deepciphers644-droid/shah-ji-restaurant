import { PrismaClient } from '@prisma/client';
import { env } from './env.ts';
import { logger } from '../utils/logger.ts';

const globalForPrisma = globalThis as unknown as {
  __shaGPrisma?: PrismaClient;
};

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    log: env.isDevelopment ? ['warn', 'error'] : ['error'],
  });
}

export const prisma: PrismaClient = globalForPrisma.__shaGPrisma ?? createPrismaClient();

if (!env.isProduction) {
  globalForPrisma.__shaGPrisma = prisma;
}

export async function disconnectPrisma(): Promise<void> {
  try {
    await prisma.$disconnect();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn(`Failed to disconnect Prisma Client cleanly: ${message}`);
  }
}
