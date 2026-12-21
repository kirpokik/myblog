#!/usr/bin/env bash
# Проверяет статью, коммитит только её, пушит в main и ждёт деплой Vercel + ответ 200.
# Использование: ./scripts/publish-post.sh content/posts/<slug>.md  (или просто <slug>)
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
exec python3 scripts/publish_post.py "$@"
