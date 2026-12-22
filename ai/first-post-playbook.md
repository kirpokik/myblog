# Памятка: как делали первую статью (паттерны, два варианта, деплой)

Эта заметка — для локального агента и для меня: что учесть при следующих статьях,
чтобы статья сразу выглядела как надо на `ksorok.in`, и как её публиковать.

Первая статья: **«A €1,000 MacBook Air M5 for Local AI Agents»**
- Опубликована: https://ksorok.in/posts/i-bought-a-1000-euro-macbook-air-for-local-ai-agents/
- Коммит: `f7dcc9a` (заменила тестовую статью `running-qwen-locally-on-a-16gb-mac-with-ollama-and-pi.md`)

## Процесс работы

1. Пользователь описывает тему по-русски (можно сбивчиво, с цифрами и деталями замеров).
2. Агент пишет **два варианта** в `content/posts/`:
   - RU: `<русский-slug>.md`
   - EN: `<english-slug>.md` (основной, публикуется на сайте)
   Оба варианта на время вычитки — с `draft: true`, оба доступны в локальном превью
   (`hugo server -D`). Второй вариант не коммитится, пока не выбран.
3. Никаких выдуманных фактов, цифр, ссылок и личного опыта: только то, что дал
   пользователь или что реально проверено на машине (лог Pi, замер OpenCode и т.п.).
4. Пользователь вычитывает, агент правит оба варианта (или выбранный).
5. После одобрения выбираем **один** вариант (у нас выбран EN):
   - в нём `draft: false`;
   - если статья должна быть на главной в блоке «cat featured.md» —
     `featured: true` и `weight: -1` (меньше вес — выше в списке);
   - старую статью, которую заменяем, удаляем из `content/posts/`;
   - публикуем скриптом (см. «Деплой»).
   RU-черновик остаётся локально с `draft: true` и в git не попадает.

## Оформление статьи: что должно быть

### Front matter (EN-вариант, пример рабочей статьи)

```yaml
---
title: "A €1,000 MacBook Air M5 for Local AI Agents"
date: 2026-12-21
draft: false
description: "Ollama, Qwen 3.5 9B and Gemma 4 12B: real tok/s numbers, why 32k context, why one model at a time, and why local agents still aren't ready for real work."
tags: ["AI", "Local AI", "Pi"]
categories: ["Blog"]
ShowToc: true
showBreadcrumbs: true
comments: true
featured: true
weight: -1
---
```

- `tags` — конкретные: инструменты, модели, железо, ОС. Они автоматически создают
  страницы `/tags/<tag>/`.
- `categories` — `Blog` или `Guides`.
- `featured: true` + `weight: -1` обязателен, если статья должна встать первой
  в блоке «cat featured.md» на главной (шаблон `layouts/list.html` берёт
  `where .Params.featured true`, сортирует по `weight`, берёт первые 3).
- `ShowToc: true` даёт нативный `details`-блок оглавления PaperMod.
- `draft: false` обязателен для публикации (скрипт проверяет).

### Структура

- Заголовки только `##` (разделы) и `###` (подразделы).
- Логика: короткий лид → контекст/настройка → почему такое решение → что не
  работает → установка/настройка → вывод последним разделом.
- Вывод — последний `##`: коротко и по делу, без воды.
- Каждый `##`-раздел получает в TOC и на странице стрелку `→` слева, `###` — `▸`.
  Это CSS на `::before` в `assets/css/extended/theme-vars-override.css`,
  цвет и жирность наследуются от заголовка (стрелка не зелёная).

### Таблицы, схемы, код

- **Не использовать Markdown-таблицы и HTML-таблицы.** Таблицы сравнения и
  ASCII-схемы (например, памяти) кладём в fenced code-блоки, рисуем
  box-drawing символами (`┌ ─ ┬ ┐ │ ├ ┼ ┤ └ ┴ ┘`). Так они рендерятся как
  моноширинные блоки Chroma в стиле темы и не ломаются на мобильных.
- Команды — в fenced code-блоках с `bash`.
- Ссылки на инструменты — обычными Markdown-ссылками (Ollama, Pi, OpenCode и т.д.).
- Скачиваемые файлы — в `static/files/`, ссылки вида `/files/...`:
  `/files/pi-local-ai-config.zip`, `/files/pi/models.json`, `/files/pi/settings.json`.
  `*.zip` покрыт `.gitignore`, поэтому такие файлы надо добавлять принудительно
  (`git add -f static/files`).

### Шрифты и кириллица

- Основной шрифт сайта — `Google Sans Code`, но в woff-файле **нет кириллицы**,
  fallback — `Courier New`.
- Чтобы русские заголовки и `<strong>` были жирными, в CSS добавлен fallback
  `Courier New Bold` / `Bold Italic` с `font-weight: 500 700`.
- На EN-статье весь текст в `Google Sans Code`; на RU латиница/цифры/код —
  `Google Sans Code`, кириллица — `Courier New`.

### Стиль текста

- Casual first person, по-человечески, без воды и канцелярита.
- Не повторять одно и то же (например, «MacBook M5 за €1000» и спеку) много раз:
  один раз в первом абзаце — достаточно.
- Если пользователь просит «вывод коротко» — буквально 3–4 предложения, его
  формулировки можно сохранить.
- Только проверенные факты и цифры. Примеры реальных замеров из первой статьи:
  старт Pi — ~3.4k токенов (`usage.input = 3362`), OpenCode на «2+2» — ~7.1k
  токенов; Qwen 3.5 9B — 27.5 ток/с, Gemma 4 12B — 22.0 ток/с (warm).

## Комментарии (Giscus / GitHub Discussions)

- Комментарии подключены через Giscus в `layouts/_partials/comments.html`
  (дубли partials удалены, все переопределения лежат в `layouts/_partials/`).
- Репозиторий `kirpokik/myblog`, категория Discussions `Blog Comments`,
  маппинг `pathname`, язык `en`, тема (`light`/`dark`) синхронизируется с
  переключателем темы сайта.
- Блок выводится на статьях с `comments: true` (в front matter; также включён
  глобально в `config.yaml`). Первый комментарий создаст обсуждение
  автоматически (бот `giscus[bot]`).
- Стили блока комментариев — в `assets/css/extended/theme-vars-override.css`
  (карточка в стиле сайта, светлая/тёмная тема).
- Кастомные темы Giscus под палитру и моноширинный шрифт сайта:
  `static/css/giscus-light.css` и `static/css/giscus-dark.css`
  (передаются в `data-theme` как URL `https://ksorok.in/css/...`).

## Проверка перед публикацией

```bash
cd ~/Projects/myblog

# сборка со всеми черновиками, предупреждения — это ошибки
hugo -D --panicOnWarning --destination "$(mktemp -d)"

# превью (запущенный hugo server -D)
# RU: http://127.0.0.1:1313/posts/<ru-slug>/
# EN: http://127.0.0.1:1313/posts/<en-slug>/
```

Проверить глазами (или headless Chrome скриншотом):
- TOC собирается, порядок разделов правильный, вывод — последний;
- у заголовков стрелки, кириллица жирная;
- таблицы/схемы — внутри code-блоков, HTML-таблиц нет;
- ссылки `/files/...` открываются (файлы лежат в `static/files/`).

## Деплой

Публикация только из ветки `main`, пуш автоматически деплоит Vercel.

```bash
cd ~/Projects/myblog
./scripts/publish-post.sh content/posts/<slug>.md
```

Что делает `scripts/publish_post.py`:
1. Проверяет front matter: `title`, `date` (YYYY-MM-DD), `description`,
   `draft: false`, slug kebab-case, отсутствие `TODO/TBD/FIXME/Lorem ipsum`.
2. Проверяет, что все локальные ссылки на `/images/`, `/assets/`, `/files/`
   реально существуют в `static/`.
3. Собирает сайт `hugo --panicOnWarning` и достаёт URL статьи через `hugo list all`.
4. Коммитит и пушит только статью и её файлы (посторонние изменения не трогает).
   Картинки/файлы, на которые есть ссылки, добавляет через `git add -f`.
5. Ждёт production-деплой Vercel (до 3 минут, через `gh api`) и проверяет,
   что URL отдаёт HTTP 200.

Если вместе со статьёй нужно закоммитить сопутствующие правки (CSS, удаление
старой статьи, скрипт, `static/files/`), они передаются через переменную
`PUBLISH_EXTRA_FILES` (пути через пробел):

```bash
git add -f -- static/files
PUBLISH_EXTRA_FILES="static/files assets/css/extended/theme-vars-override.css content/posts/running-qwen-locally-on-a-16gb-mac-with-ollama-and-pi.md scripts/publish_post.py" \
  ./scripts/publish-post.sh content/posts/i-bought-a-1000-euro-macbook-air-for-local-ai-agents.md
```

Важно:
- `static/files/` с `.zip` игнорируется `.gitignore` — перед публикацией
  обязательно `git add -f -- static/files`.
- Не коммитить RU-черновик и посторонние файлы.
- В ответе после деплоя указать заголовок, URL и статус деплоя.

## Чек-лист следующей статьи

- [ ] Два варианта (RU + EN) с `draft: true`, превью открывается.
- [ ] Факты/цифры только реальные, повторы про железо и цену убраны.
- [ ] `ShowToc: true`, `featured: true`, `weight: -1` (если на главную).
- [ ] Таблицы и схемы — в code-блоках box-drawing, без HTML-таблиц.
- [ ] Ссылки на инструменты и `/files/...` рабочие.
- [ ] `hugo -D --panicOnWarning` проходит.
- [ ] После одобрения: выбранный вариант `draft: false`, старая статья удалена,
      `git add -f static/files` при необходимости, запущен `publish-post.sh`.
- [ ] Проверены production URL (HTTP 200) и главная (блок featured).
