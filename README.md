# ksorok.in

Personal blog by Kostiantyn Sorokin — built with [Hugo](https://gohugo.io/) and the PaperMod theme (customized), deployed on Vercel.

## Structure

- `content/posts/` — blog posts
- `content/build-log/project-journal/` — notes (`/notes/`)
- `content/build-log/my-road-to-ph/` — dev log (`/dev/`)
- `themes/PaperMod/`, `layouts/` — theme and custom layout overrides
- `static/` — images, fonts, favicons
- `assets/css/extended/` — custom CSS (bundled and minified by Hugo)
- `config.yaml` — site configuration
- `content/build-log/_index.md` — archive section (`/build-log/`)

## Writing a post

- Run `/new-post <topic>` in OpenCode, or use the instructions in `.opencode/command/new-post.md`.
- Posts live in `content/posts/<slug>.md` and must have `draft: false` to appear on the site.
- New posts go in English, in the blog's casual first-person style.

## Deploy

Push to `main` — Vercel builds with Hugo `0.172.4` (set in `vercel.json`) and deploys to https://ksorok.in automatically.

## Local preview

```bash
hugo server -D      # http://localhost:1313
hugo --panicOnWarning  # production build check
```
