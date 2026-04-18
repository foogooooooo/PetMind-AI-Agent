#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# setup-https.sh — 用 mkcert 为本地开发生成受信任的 HTTPS 证书
#
# 用法：
#   bash scripts/setup-https.sh
#   bash scripts/setup-https.sh 192.168.1.222   # 自定义 IP
#
# 生成后重启 dev server：npm run dev
# ─────────────────────────────────────────────────────────────────────────────

set -e

# ── 目标 IP（第一个参数，默认 192.168.1.111）────────────────────────────────
LOCAL_IP="${1:-192.168.1.111}"

# ── 检查 mkcert ──────────────────────────────────────────────────────────────
if ! command -v mkcert &>/dev/null; then
  echo ""
  echo "❌  未找到 mkcert，请先安装："
  echo ""
  echo "    方式 A（推荐 · Scoop）："
  echo "      scoop install mkcert"
  echo ""
  echo "    方式 B（Chocolatey）："
  echo "      choco install mkcert"
  echo ""
  echo "    方式 C（手动下载）："
  echo "      https://github.com/FiloSottile/mkcert/releases"
  echo "      下载 mkcert-v*-windows-amd64.exe，改名为 mkcert.exe 放入 PATH"
  echo ""
  exit 1
fi

echo "✅  mkcert $(mkcert --version)"

# ── 安装本地 CA（首次运行需要管理员确认）────────────────────────────────────
echo ""
echo "⏳  安装本地 CA 到系统信任根（可能弹出 UAC 提示）..."
mkcert -install

# ── 生成证书 ─────────────────────────────────────────────────────────────────
CERT_DIR="$(cd "$(dirname "$0")/.." && pwd)/.cert"
mkdir -p "$CERT_DIR"

echo ""
echo "⏳  生成证书：localhost / 127.0.0.1 / ${LOCAL_IP} ..."
mkcert \
  -cert-file "$CERT_DIR/cert.pem" \
  -key-file  "$CERT_DIR/key.pem" \
  localhost 127.0.0.1 "${LOCAL_IP}"

echo ""
echo "✅  证书已生成："
echo "    $CERT_DIR/cert.pem"
echo "    $CERT_DIR/key.pem"

# ── 手机端信任 CA 提示 ───────────────────────────────────────────────────────
CA_ROOT="$(mkcert -CAROOT)"
echo ""
echo "────────────────────────────────────────────────────────────"
echo "📱  手机信任步骤（只需做一次）"
echo ""
echo "    CA 证书位置：${CA_ROOT}/rootCA.pem"
echo ""
echo "    Android："
echo "      1. 将 rootCA.pem 传到手机（微信文件/邮件/ADB）"
echo "      2. 设置 → 安全 → 更多安全设置 → 安装证书"
echo "         选「CA 证书」并选中该文件"
echo "      3. Chrome 地址栏输入 chrome://flags/#allow-insecure-localhost"
echo "         改为 Enabled（可选加强兼容性）"
echo ""
echo "    iOS（iPhone / iPad）："
echo "      1. 将 rootCA.pem 通过 AirDrop / 邮件发到 iPhone"
echo "      2. 点击文件 → 「允许」→ 设置 → 已下载描述文件 → 安装"
echo "      3. 设置 → 通用 → 关于本机 → 证书信任设置"
echo "         打开「mkcert …」旁边的开关"
echo "────────────────────────────────────────────────────────────"
echo ""
echo "🚀  现在运行：npm run dev"
echo "    电脑访问：https://localhost:5173"
echo "    手机访问：https://${LOCAL_IP}:5173"
echo ""
