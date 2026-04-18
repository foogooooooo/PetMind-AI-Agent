#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# deploy-cos.sh — 构建并部署到腾讯云 COS
#
# 依赖：coscli（https://cloud.tencent.com/document/product/436/63144）
# 配置：在 .env.local 中填写以下变量
#   COS_BUCKET=petmind-1234567890
#   COS_REGION=ap-guangzhou
# ─────────────────────────────────────────────────────────────────────────────

set -e

# ── 读取环境变量 ──────────────────────────────────────────────────────────────
ENV_FILE="$(cd "$(dirname "$0")/.." && pwd)/.env.local"
if [ -f "$ENV_FILE" ]; then
  # shellcheck disable=SC2046
  export $(grep -v '^#' "$ENV_FILE" | grep -E '^COS_' | xargs)
fi

if [ -z "$COS_BUCKET" ] || [ -z "$COS_REGION" ]; then
  echo "❌  请在 .env.local 中配置："
  echo "    COS_BUCKET=你的桶名-APPID"
  echo "    COS_REGION=ap-guangzhou"
  exit 1
fi

# ── 检查 coscli ───────────────────────────────────────────────────────────────
if ! command -v coscli &>/dev/null; then
  echo "❌  未找到 coscli，请先安装："
  echo "    https://cloud.tencent.com/document/product/436/63144"
  exit 1
fi

DIST="$(cd "$(dirname "$0")/.." && pwd)/dist"
REMOTE="cos://${COS_BUCKET}/"

# ── 构建 ─────────────────────────────────────────────────────────────────────
echo "⏳  构建中..."
cd "$(dirname "$0")/.." && npm run build
echo "✅  构建完成"

# ── 上传：分类型设置 Content-Type（解决浏览器下载问题）────────────────────────

echo ""
echo "⏳  上传 HTML 文件（Content-Type: text/html）..."
coscli sync "$DIST/" "$REMOTE" \
  --region "$COS_REGION" \
  --include ".*\.html$" \
  --meta "Content-Type:text/html; charset=utf-8" \
  --storage-class STANDARD

echo "⏳  上传 JS 文件..."
coscli sync "$DIST/" "$REMOTE" \
  --region "$COS_REGION" \
  --include ".*\.js$" \
  --meta "Content-Type:application/javascript; charset=utf-8" \
  --storage-class STANDARD

echo "⏳  上传 CSS 文件..."
coscli sync "$DIST/" "$REMOTE" \
  --region "$COS_REGION" \
  --include ".*\.css$" \
  --meta "Content-Type:text/css; charset=utf-8" \
  --storage-class STANDARD

echo "⏳  上传 JSON 文件（manifest / sw）..."
coscli sync "$DIST/" "$REMOTE" \
  --region "$COS_REGION" \
  --include ".*\.json$" \
  --meta "Content-Type:application/json; charset=utf-8" \
  --storage-class STANDARD

echo "⏳  上传其余静态资源（图片 / 音频 / 字体）..."
coscli sync "$DIST/" "$REMOTE" \
  --region "$COS_REGION" \
  --exclude ".*\.(html|js|css|json)$" \
  --storage-class STANDARD

echo ""
echo "✅  部署完成！"
echo "    静态网站地址：https://${COS_BUCKET}.cos-website.${COS_REGION}.myqcloud.com"
echo ""
echo "⚠️  首次部署请确认 COS 控制台已开启「静态网站」："
echo "    存储桶 → 基础配置 → 静态网站 → 开启"
echo "    索引文档: index.html"
echo "    错误文档: index.html"
