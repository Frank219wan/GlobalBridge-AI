import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

/** @returns {PrismaClient} */
export function database() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  return globalThis.globalBridgeDb ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 5 })
  });
}
