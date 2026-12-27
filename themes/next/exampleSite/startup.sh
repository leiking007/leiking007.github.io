#!/usr/bin/env bash
# 本地快速预览示例站点
# Quick start the example site locally.
set -euo pipefail

cd "$(dirname "$0")"
echo "next v$(cat ../VERSION) - https://github.com/hugo-next/hugo-theme-next"
hugo server --themesDir ../.. --theme next --port 1414 --panicOnWarning
