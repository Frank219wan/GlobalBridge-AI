#!/usr/bin/env bash
# GlobalBridge AI 一键部署（在项目根目录的服务器上执行）。
# 用法：bash deploy/deploy.sh
# 前提：已安装 Docker 24+ 与 Docker Compose v2，并已把仓库放到服务器上。
set -euo pipefail
cd "$(dirname "$0")/.."

if [ ! -f .env ]; then
  cp .env.example .env
  echo "已生成 .env。请先编辑以下项再重新运行本脚本："
  echo "  - POSTGRES_PASSWORD / DEMO_PASSWORD（改成强口令）"
  echo "  - APP_PUBLIC_ORIGIN（如 https://<公网IP>:8443）"
  echo "  - 如需真实能力：DASHSCOPE_API_KEY / INQUIRY_MODEL_ID / INQUIRY_MODEL_BASE_URL、搜索 keys"
  exit 1
fi

HTTP_PORT="$(grep -E '^HTTP_PORT=' .env | cut -d= -f2 || true)"
HTTPS_PORT="$(grep -E '^HTTPS_PORT=' .env | cut -d= -f2 || true)"
HTTP_PORT="${HTTP_PORT:-8080}"
HTTPS_PORT="${HTTPS_PORT:-8443}"

if [ ! -f deploy/certs/fullchain.pem ] || [ ! -f deploy/certs/privkey.pem ]; then
  IP="$(curl -fsS --max-time 5 https://api.ipify.org 2>/dev/null || echo 127.0.0.1)"
  echo "未检测到证书，生成自签证书（IP: ${IP}）..."
  bash deploy/scripts/gen-self-signed.sh "IP:${IP}" || echo "自签证书生成失败，请手动准备 deploy/certs/ 后重试。"
fi

echo "构建并启动容器..."
docker compose up -d --build

echo "等待应用健康检查（最多 90 秒）..."
ok=0
for _ in $(seq 1 30); do
  if docker compose exec -T app sh -c 'curl -fsS http://127.0.0.1:3000/login >/dev/null 2>&1'; then
    ok=1
    break
  fi
  sleep 3
done

docker compose ps
if [ "$ok" = "1" ]; then
  echo ""
  echo "✅ 部署完成。访问： https://<服务器公网IP>:${HTTPS_PORT}（自签证书需在浏览器手动继续）"
  echo "   登录账号见 .env 的 DEMO_USERNAME / DEMO_PASSWORD。"
else
  echo "⚠️ 90 秒内未通过健康检查，请查看日志： docker compose logs -f app"
  exit 1
fi
