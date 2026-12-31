#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PATH="$HOME/.local/bin:$PATH"

if ! command -v agy >/dev/null 2>&1; then
  echo "=========================================="
  echo "未检测到 agy CLI。"
  echo "请先运行下面一行命令安装（macOS / Linux）："
  echo "  curl -fsSL https://antigravity.google/cli/install.sh | bash"
  echo "=========================================="
  exit 1
fi

echo "检测到 agy: $(command -v agy) ($(agy --version 2>/dev/null || echo 'unknown'))"
agy server start >/dev/null 2>&1 || true
exec python3 "$SCRIPT_DIR/server.py"
