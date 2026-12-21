---
description: Написать новую статью в блог ksorok.in и сразу опубликовать на Vercel
---

Тема статьи от пользователя: $ARGUMENTS

Ты пишешь статью для блога ksorok.in (Hugo + PaperMod). Выполни всё сам, без уточняющих вопросов.

1. Прочитай `config.yaml` и 1–2 свежие статьи из `content/posts/`, чтобы попасть в стиль.
2. Придумай короткий slug: латиница, нижний регистр, дефисы. Создай `content/posts/<slug>.md`.
3. Требования к статье:
   - Язык: английский.
   - Тон: casual, first person, как разговор с другом.
   - Структура: intro → контекст/проблема → решение или гайд → выводы.
   - Объём: 300–800 слов.
   - Front matter как у существующих постов:
     ```yaml
     ---
     title: "..."
     date: YYYY-MM-DD
     draft: false
     description: "..."
     tags: ["..."]
     categories: ["Blog"]
     ShowToc: true
     showBreadcrumbs: true
     comments: true
     ---
     ```
     `categories` — `Blog` или `Guides`.
   - `draft: false` обязательно, иначе статья не появится на сайте.
   - Не выдумывай факты, цифры, личный опыт и цитаты. Пиши только то, что следует из темы.
   - Не ссылайся на картинки, которых нет в `static/images/`.
   - Не меняй другие файлы.
4. Проверь, что файл начинается с `---`, front matter — валидный YAML, а дата — сегодняшняя.
5. Опубликуй. Пуш в `main` сразу запускает production-деплой на Vercel:
   ```bash
   cd ~/Projects/myblog
   git add content/posts/<slug>.md
   git commit -m "post: <title>"
   git push origin main
   ```
6. Подожди 1–2 минуты и проверь публикацию:
   ```bash
   curl -sI https://ksorok.in/posts/<slug>/ | head -1
   ```
   Должно вернуться `HTTP/2 200`. Если нет — проверь последний деплой:
   ```bash
   gh api repos/kirpokik/myblog/deployments --jq '.[0] | .created_at + " " + .sha'
   ```
7. В ответе укажи: заголовок, slug, URL статьи и статус деплоя.
