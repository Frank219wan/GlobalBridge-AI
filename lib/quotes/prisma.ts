import type { PrismaClient } from "@prisma/client";
import { database } from "../db.mjs";

// 复用平台统一的 Prisma 客户端（@prisma/adapter-pg 单例），报价模块不再自建客户端。
// 使用惰性 Proxy，避免模块在加载阶段就要求 DATABASE_URL，与平台其它模块保持一致。
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = database() as unknown as Record<string | symbol, unknown>;
    const value = client[prop];
    return typeof value === "function" ? value.bind(client) : value;
  },
});
