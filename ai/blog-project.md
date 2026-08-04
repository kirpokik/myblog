# Blog Project: ksorok.in

## Overview
Personal blog by Kostiantyn Sorokin. Hugo + PaperMod theme, deployed to Vercel via GitHub.

## Stack
- **Static site generator:** Hugo v0.162.1+extended
- **Theme:** PaperMod
- **Hosting:** Vercel (auto-deploy from GitHub push)
- **Repo:** https://github.com/kirpokik/myblog
- **Domain:** ksorok.in
- **SSH remote:** git@github.com:kirpokik/myblog.git
- **Analytics:** Umami (ID: d1f72a89-bede-4cb3-a1be-edf59177d826)

## Paths
- **Blog root:** /home/fred/myblog
- **Posts:** /home/fred/myblog/content/posts/
- **Build logs:** /home/fred/myblog/content/build-log/
- **Images:** /home/fred/myblog/static/images/
- **Config:** /home/fred/myblog/config.yaml
- **AI instructions (local):** /home/fred/.ai/

## Workflow
1. User writes draft in Russian (plain text or rough markdown)
2. Agent translates to English, formats as proper Hugo markdown post
3. Agent creates post file in content/posts/
4. Run `hugo server -D` for local preview
5. User reviews in browser at http://localhost:1313/posts/<slug>/
6. On approval: git add, commit, push → Vercel auto-deploys

## Post Structure (template)
```yaml
---
title: "English Title"
date: YYYY-MM-DD
description: "Short description for SEO"
tags: ["tag1", "tag2"]
categories: ["Blog"]
category: "Blog"
ShowToc: true
showBreadcrumbs: true
comments: true
---
```

## Image Convention
- Place images in: static/images/
- Reference in markdown: `![alt](/images/filename.jpg)`
- Cover images: use descriptive names, e.g. `post-name-cover.png`

## Hugo Commands
- New post: `hugo new content posts/slug.md`
- Local preview: `hugo server -D` (runs on localhost:1313)
- Build (production): `hugo`
- Kill server: `kill $(pgrep hugo)`

## Terminal & Editor
- **Terminal:** Ptyxis (Fedora default)
- **Editor:** VSCodium (flatpak: com.vscodium.codium)
- **Font:** JetBrains Mono 14
- **Nerd Font installed:** FiraCode Nerd Font Mono (in ~/.local/share/fonts/)

## Git
- Remote: git@github.com:kirpokik/myblog.git (SSH)
- SSH key: ~/.ssh/id_ed25519
- Branch: main

## Important Notes
- All blog content must be in ENGLISH (user writes in Russian, agent translates)
- Posts should have: title, description, tags, code blocks if technical
- Theme warnings about .Language.LanguageCode are from PaperMod internals, safe to ignore
- User is on Fedora 44, MacBook Air 2015 (3.8GB RAM) — keep things lightweight
- User lives in France (prices in euros, not rubles)
- Language: speaks Russian, writes blog in English
