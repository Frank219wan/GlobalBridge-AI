# syntax=docker/dockerfile:1.7
# GlobalBridge AI — Next.js 16 (SSR) + Prisma 7 + PostgreSQL 生产镜像
# 运行期结构：nginx(TLS 反代) -> app(next start) -> db(postgres)

FROM node:24-bookworm-slim AS base
ENV NEXT_TELEMETRY_DISABLED=1 \
    PRISMA_TELEMETRY_DISABLED=1
WORKDIR /app
# Prisma 查询引擎与 HTTPS 证书校验依赖 openssl / ca-certificates
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# ---- 依赖层 ----
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci

# ---- 构建层 ----
FROM base AS builder
ENV NODE_ENV=production
# 仅用于让 prisma.config.ts 在 generate/build 阶段能加载，不用于真实连接
ENV DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build?schema=public"
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# package.json 的 build = "prisma generate && next build"
RUN npm run build

# ---- 运行层 ----
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000
# curl 用于容器健康检查
RUN apt-get update \
 && apt-get install -y --no-install-recommends curl \
 && rm -rf /var/lib/apt/lists/*

# 复用构建层已生成 Prisma Client 的 node_modules（含 prisma CLI，供 migrate deploy）
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma.config.ts ./prisma.config.ts
COPY --from=builder /app/prisma ./prisma
COPY --from=builder /app/lib ./lib
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/docker/entrypoint.sh ./docker/entrypoint.sh
RUN chmod +x ./docker/entrypoint.sh

EXPOSE 3000
# 入口脚本：等待数据库 -> migrate deploy -> 可选 seed -> next start
ENTRYPOINT ["./docker/entrypoint.sh"]
