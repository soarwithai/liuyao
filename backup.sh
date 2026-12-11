#!/bin/bash
# 一键备份：提交所有改动并推送到 GitHub
# 用法：./backup.sh            自动生成提交说明（含时间）
#       ./backup.sh "改了换算"   自定义提交说明
set -e
cd "$(dirname "$0")"
msg="${1:-backup $(date '+%Y-%m-%d %H:%M')}"
git add -A
if git diff --cached --quiet; then
  echo "没有新的改动，无需备份。"
  exit 0
fi
git commit -m "$msg"
git push
echo "已备份：$msg"
