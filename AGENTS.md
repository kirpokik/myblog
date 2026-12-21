# ksorok.in — блог (Hugo + PaperMod, деплой на Vercel)

## Что это
Личный блог Костянтина Сорокина: `https://ksorok.in`. Статьи на английском, в стиле casual first person.
Пуш в `main` автоматически деплоит сайт на Vercel (production). Локально Hugo 0.172.4 установлен через Homebrew.

## Структура
- `content/posts/` — статьи блога (URL `/posts/<slug>/`)
- `content/build-log/project-journal/` — заметки (`/notes/`)
- `content/build-log/my-road-to-ph/` — dev-лог (`/dev/`)
- `config.yaml` — настройки сайта
- `themes/PaperMod/`, `layouts/` — тема и кастомные шаблоны (не менять без просьбы)
- `scripts/publish-post.sh` — проверка, коммит, пуш, ожидание Vercel и проверка URL

## Правила
- Отвечай по-русски, кратко.
- Меняй только файлы, о которых просит пользователь. Не трогай `config.yaml`, тему и чужие статьи без просьбы.
- Не выдумывай факты, цифры, личный опыт и ссылки. Пиши только то, что следует из задачи.
- Не ссылайся на картинки, которых нет в `static/images/`.
- Не используй `sudo`, не читай `.env*` и секреты.

## Новая статья
1. Тема: пользователь описывает её по-русски.
2. Придумай slug: латиница, нижний регистр, дефисы. Файл: `content/posts/<slug>.md`.
3. Front matter (валидный YAML, `date` — сегодняшняя дата):
```yaml
---
title: "..."
date: YYYY-MM-DD
draft: false
description: "1–2 предложения для SEO"
tags: ["..."]
categories: ["Blog"]
ShowToc: true
showBreadcrumbs: true
comments: true
---
```
`categories` — `Blog` или `Guides`. `draft: false` обязательно.
4. Текст: английский, casual first person, 300–800 слов, структура intro → контекст/проблема → решение/гайд → выводы. Без TODO и заглушек.
5. Опубликуй командой (она сама проверит сборку `hugo --panicOnWarning`, закоммитит только эту статью, запушит и дождётся успешного деплоя и ответа `200`):
```bash
cd ~/Projects/myblog
./scripts/publish-post.sh content/posts/<slug>.md
```
6. В ответе укажи заголовок, URL статьи и статус деплоя.

Автопубликация по завершении статьи разрешена пользователем. Не коммить посторонние файлы.
