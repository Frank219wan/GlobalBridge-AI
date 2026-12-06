#!/usr/bin/env bash
# 生成自签 TLS 证书，供 nginx 使用（免备案公网 IP + HTTPS 演示）。
# 用法：
#   ./deploy/scripts/gen-self-signed.sh IP:1.2.3.4
#   ./deploy/scripts/gen-self-signed.sh "IP:1.2.3.4,DNS:demo.example.com"
# 不传参数时默认 IP:127.0.0.1,DNS:localhost
set -euo pipefail

CERT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../certs" && pwd)"
SAN="${1:-IP:127.0.0.1,DNS:localhost}"
mkdir -p "$CERT_DIR"

openssl req -x509 -nodes -newkey rsa:2048 -days 825 \
  -keyout "$CERT_DIR/privkey.pem" \
  -out "$CERT_DIR/fullchain.pem" \
  -subj "/CN=GlobalBridge Demo" \
  -addext "subjectAltName=${SAN}"

chmod 600 "$CERT_DIR/privkey.pem"
echo "自签证书已生成：$CERT_DIR"
echo "  fullchain.pem / privkey.pem   (SAN=${SAN})"
echo "浏览器首次访问会提示证书不受信任，手动信任即可；正式环境请替换为真实证书。"
