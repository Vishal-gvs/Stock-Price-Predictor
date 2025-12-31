import { PrismaClient } from '@prisma/client';
import { logger } from '../utils/logger';

// Ensure DATABASE_URL is available for Prisma
if (!process.env.DATABASE_URL) {
  logger.warn('⚠️  DATABASE_URL not found in process.env at PrismaClient initialization');
  logger.warn('   This might cause Prisma connection errors');
}

export const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'error', 'warn'] : ['error'],
});

export async function connectDatabase({ retries = 10, delayMs = 3000 } = {}): Promise<void> {
  let attempt = 0;
  while (true) {
    try {
      await prisma.$connect();
      logger.info('✅ Database connected');
      return;
    } catch (error) {
      attempt += 1;
      logger.error(`❌ Database connection failed (attempt ${attempt}/${retries}):`, error);
      if (attempt >= retries) {
        logger.error('❌ Exhausted retries attempting to connect to the database');
        throw error;
      }
      await new Promise((res) => setTimeout(res, delayMs));
    }
  }
}

export async function checkDatabase(): Promise<boolean> {
  try {
    // lightweight query
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

export async function disconnectDatabase() {
  await prisma.$disconnect();
  logger.info('Database disconnected');
}

