#!/bin/sh
# GlobalBridge AI 容器入口：等待数据库 -> 应用迁移 -> 可选 seed -> 启动 Next.js
set -eu

PORT="${PORT:-3000}"

# 若外部未直接提供 DATABASE_URL，则用容器内的 POSTGRES_* 组装（app 与 db 同网络）
if [ -z "${DATABASE_URL:-}" ]; then
  DATABASE_URL="postgresql://${POSTGRES_USER:-globalbridge}:${POSTGRES_PASSWORD:-globalbridge}@db:5432/${POSTGRES_DB:-globalbridge}?schema=public"
  export DATABASE_URL
fi

echo "[entrypoint] applying database migrations (prisma migrate deploy)..."
attempt=0
max_attempts=10
until npx prisma migrate deploy; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge "$max_attempts" ]; then
    echo "[entrypoint] migration failed after ${attempt} attempts, aborting." >&2
    exit 1
  fi
  echo "[entrypoint] database not ready or migration failed, retry ${attempt}/${max_attempts} in 3s..." >&2
  sleep 3
done

# 演示账号：仅当配置了 DEMO_USERNAME / DEMO_PASSWORD 时初始化（幂等 upsert）
if [ -n "${DEMO_USERNAME:-}" ] && [ -n "${DEMO_PASSWORD:-}" ]; then
  echo "[entrypoint] seeding demo account '${DEMO_USERNAME}'..."
  node scripts/seed-demo.mjs
else
  echo "[entrypoint] DEMO_USERNAME/DEMO_PASSWORD 未设置，跳过演示账号初始化。"
fi

echo "[entrypoint] starting Next.js on 0.0.0.0:${PORT} ..."
exec npx next start -H 0.0.0.0 -p "${PORT}"
