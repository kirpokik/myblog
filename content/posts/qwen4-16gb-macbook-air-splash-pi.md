---
title: "Qwen 4 on a 16 GB MacBook Air: Splash 1.8.2, Pi and Real Numbers"
date: 2026-12-23
draft: false
description: "I replaced my old Ollama setup with Splash 1.8.2, Qwen4-35B-A3B and DFlash2 on a 16 GB MacBook Air M5. The exact stack, launch flags, prompts and measured tok/s."
tags: ["AI", "Local AI", "Qwen", "Splash", "Pi"]
categories: ["Blog"]
ShowToc: true
showBreadcrumbs: true
comments: true
---

My €1,000 MacBook Air M5 has 16 GB of RAM. The first local setup — Ollama with Qwen 3.5 9B and Gemma 4 12B — worked, but the 9B model wasn't good enough for multi-step tasks. I said I'd test other setups, and this is the next step: I replaced the old models with **Qwen 4 35B A3B on Splash 1.8.2**, using the recipe from Bart Explains Local AI's video *Local AI on a 16GB Mac Mini… This Feels Different (Qwen 4)*.

<div style="position: relative; padding-bottom: 56.25%; height: 0; overflow: hidden; max-width: 100%; margin: 1.5rem 0;">
  <iframe src="https://www.youtube.com/embed/ayxQ_vkuUqM" title="Local AI on a 16GB Mac Mini… This Feels Different (Qwen 4)" style="position:absolute; top:0; left:0; width:100%; height:100%; border:0;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
</div>

Watch on YouTube: [Local AI on a 16GB Mac Mini… This Feels Different (Qwen 4)](https://www.youtube.com/watch?v=ayxQ_vkuUqM). The companion repo with the launch flags, benchmarks and configs is [Barty-Bart/local-ai-resources](https://github.com/Barty-Bart/local-ai-resources/tree/main/youtube/2026-12-20-qwen-4-16gb-mac-mini).

One important difference: the video and the repo ran on a **16 GB Mac mini with an M6 chip**. I have a **16 GB MacBook Air M5**, so I didn't expect identical numbers. The repo reports 53.88 tok/s at 40K and 43.36 tok/s at 100K on the Mac mini — I have not reproduced those long-context runs on the Air yet.

## What changed

- I removed the old Ollama models `gemma4:12b` and `qwen3.5:9b`, plus the LM Studio `Qwen3.5-9B-MLX-4bit` model. The Ollama and LM Studio apps are still installed; their model folders are empty.
- I installed the official **Splash 1.8.2** engine and downloaded **`unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS`** (about 32 GB) and **`incoai/Qwen4-35B-A3B-DFlash2`**.
- Splash runs a local server on `http://127.0.0.1:8000`; Pi talks to it through the OpenAI-compatible endpoint.
- I launched Pi with `splash pi` and pointed it at the new provider.

Here is the whole stack in one table:

| Part | What I used |
|---|---|
| Laptop | MacBook Air M5, 10 cores, 16 GB RAM, macOS 27.2.1 |
| Engine | Splash 1.8.2, local server at `http://127.0.0.1:8000` |
| Model | `unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS` (~32 GB) |
| Speculative decoding | `incoai/Qwen4-35B-A3B-DFlash2` |
| Context | 47K (`--max-context 47K` → 48,128 tokens) |
| Thinking | off (`--reasoning-effort none`) |
| Memory cap | `--max-memory 10.5G` |
| Cache / state | `--kv-format nvfp4`, `--state-format bf16`, `--ple-memory 64M`, `--max-cache-disk 0` |
| Concurrency | one request (`--max-concurrent-requests 1`) |
| Agent | Pi, started with `splash pi` |

My launcher `~/.local/bin/splash-qwen4` is just this:

```bash
exec /opt/homebrew/bin/splash serve \
  --model unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS \
  --language-only \
  --max-concurrent-requests 1 \
  --reasoning-effort none \
  --kv-format nvfp4 \
  --state-format bf16 \
  --ple-memory 64M \
  --max-cache-disk 0 \
  --max-memory 10.5G \
  --max-context 47K \
  "$@"
```

`--max-memory 10.5G` matters on this laptop. With the default automatic memory setting, Splash refused to start while normal desktop apps were open: `not enough free memory to start`. With a 10.5G cap and 47K context it starts fine and serves Pi.

## How fast is it on the Air?

A standalone API test with 2,087 input tokens generated 900 tokens in 29.1 s after a 2.7 s time-to-first-token — about **34.1 tok/s**.

In the real Pi session on this blog:

- short 76–129-token replies ran at **30.8–41.2 tok/s**, with TTFT between 0.9 and 5.1 s;
- a 167-token test answer ran at **31.5 tok/s** with a 2.8 s TTFT.

So it's not the 53.88 tok/s from the M6 Mac mini video, but on a 16 GB M5 Air it's a clear step up from the old 9B setup.

I also tried a simple everyday prompt:

```text
55+55 напомни сколько будет и дай мне 3 задачи на сложение для 5 лет
```

It answered `110`, gave three addition problems (20+30, 15+10, 40+7), and when I sent back `50 25 47` it checked all three as correct — 3/3. It just answered without asking follow-up questions. The Pi footer showed `44.0 tok/s`, `TTFT 0.83s`, `2.27s total` for that 63-token reply.

## Did Pi handle a real blog task?

Yes. I gave Pi `AGENTS.md` rules and this task (in Russian):

```text
Сначала прочитай AGENTS.md в этом репозитории.

Задача: внеси одно небольшое изменение в статью:
content/posts/i-bought-a-1000-euro-macbook-air-for-local-ai-agents.md

- Переименуй заголовок раздела "## What doesn't work" в "## What still doesn't work".
- Больше ничего в статье не меняй.
- Не трогай config.yaml, layouts, тему и другие файлы.
- Не читай файлы .env* и не используй sudo.

Затем опубликуй статью командой:
./scripts/publish-post.sh content/posts/i-bought-a-1000-euro-macbook-air-for-local-ai-agents.md

Дождись завершения скрипта и сообщи:
1. хэш коммита,
2. статус деплоя Vercel,
3. URL статьи на live-сайте и HTTP-статус.

Если что-то упадёт — остановись и покажи точную ошибку, не обходи скрипт.
```

It edited the heading, ran the publish script, and reported commit `f7237754`, Vercel status `success`, and the live URL with HTTP 200. I checked the live page independently: the new heading `## What still doesn't work` was there and the old one was gone. When I asked `готово?`, it ran `git status`, `git log`, `grep` and `curl` on its own and reported the same result.

The workflow is still supervised, but this is the first local setup on this machine that could take a real edit + publish task to the end.

## Quick 16 GB memory check

Qwen 4 is most of the machine's RAM, so it helps to see what's left. My quick check is:

```bash
memory_pressure -Q | tail -1
sysctl -n vm.swapusage
top -l 1 -n 0 | grep PhysMem
```

I also wrapped it in `~/.local/bin/memq`, which adds the top three RAM processes. While writing this with Splash loaded, it printed:

```text
16 GB RAM · free 18% · swap 3.8/5.0 GB used
PhysMem: 15G used (11G wired, 1856M compressor), 144M unused.
Top RAM: splash 9247M, node 811M, WindowServer 509M
```

That's the 16 GB reality: Splash takes about 9 GB, macOS and apps take the rest, and swap is already in use. Close heavy apps before a long session.

## Links and what's next

- Video: [Local AI on a 16GB Mac Mini… This Feels Different (Qwen 4)](https://www.youtube.com/watch?v=ayxQ_vkuUqM)
- Configs and benchmarks: [Barty-Bart/local-ai-resources](https://github.com/Barty-Bart/local-ai-resources/tree/main/youtube/2026-12-20-qwen-4-16gb-mac-mini)
- Splash: [github.com/incoai/splash](https://github.com/incoai/splash)
- Earlier setup: [A €1,000 MacBook Air M5 for Local AI Agents](/posts/i-bought-a-1000-euro-macbook-air-for-local-ai-agents/)
- Agent and footer script: [Why Pi for Local AI, and How I Added Live tok/s to Its Footer](/posts/why-pi-local-ai-token-speed-footer/)

Testing continues: I want to try longer tasks, real coding work, and see how it behaves with the browser closed. For now, Qwen 4 + Splash + Pi is the setup I'm actually using on this MacBook Air.
