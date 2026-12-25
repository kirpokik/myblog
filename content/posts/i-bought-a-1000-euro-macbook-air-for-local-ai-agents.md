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

**Update:** I found a much better setup, see [Qwen4 and Splash](/posts/qwen4-16gb-macbook-air-splash-pi/).

I paid about €1,000 for a MacBook Air M5 (16 GB RAM, 512 GB SSD) to test whether a base Apple Silicon laptop can run a local AI agent without API bills or cloud calls.

It works, but the results aren't encouraging yet. Inference is local and private, and Pi can drive Qwen or Gemma as a terminal agent — but on real tasks the model is weak, slow on anything long, and heats up the fanless laptop. Testing continues.

## Setup

- **[Ollama](https://ollama.com)** runs the models locally on `127.0.0.1:11434`.
- **Qwen 3.5 9B** is the default model. **Gemma 4 12B** is the comparison.
- **32k context, one model, one request:**

```bash
launchctl setenv OLLAMA_CONTEXT_LENGTH 32768
launchctl setenv OLLAMA_NUM_PARALLEL 1
launchctl setenv OLLAMA_MAX_LOADED_MODELS 1
```

Restart Ollama after setting these. They don't survive a reboot, so the same three lines are in `~/.zprofile`.

- **Pi** ([pi.dev](https://pi.dev), [GitHub](https://github.com/earendil-works/pi)) points at Ollama in `~/.pi/agent/models.json`: `baseUrl: http://127.0.0.1:11434/v1`, `apiKey: "ollama"`, `contextWindow: 32768`, `maxTokens: 4096`. Thinking mode is off by default (it only slows down a 9B model); compaction is on. Each project has an `AGENTS.md` with build/publish rules.
- **Traffic:** model calls never leave the laptop. The only large transfer is the one-time download (7.6–7.7 GB per model). Pi can be started with `--offline` to skip its startup network calls.

Download the Pi config: [pi-local-ai-config.zip](/files/pi-local-ai-config.zip) · [models.json](/files/pi/models.json) · [settings.json](/files/pi/settings.json).

## Why Pi and not OpenCode?

Pi starts with a much smaller context footprint. In my test on this machine, the first Qwen request through Pi used ~3.4k tokens, including the system prompt, tools, and the project's `AGENTS.md`; [OpenCode](https://opencode.ai) spent ~7.1k tokens on a simple "2+2". On 16 GB with a 32k window, that ~3.7k-token gap is a real chunk of context better given to the task than to the harness. That's why I picked Pi for the local model.

## Why Qwen 3.5 9B — and Gemma 4 12B?

On 16 GB, the model has to fit alongside macOS and apps. Both models do: ~7.6–7.7 GB on disk, tool calling, vision, and thinking support. Qwen is the smaller/faster daily driver; Gemma is a slightly bigger comparison model that also adds audio input.

Quick single-run test: ~50-token prompt, 160 max output tokens, temperature 0, thinking off, 32k context. Cold runs measured 25.3 and 23.6 tok/s; the warm benchmark below shows 27.5 and 22.0 tok/s. The gap is small enough that I treat 22–28 tok/s as a rough range on this machine, not a fixed number.

```text
$ ollama bench --ctx 32768 --temp 0
┌────────────┬────────┬────────┬────────┬─────────────┬──────────────────┐
│ model      │ params │   disk │   load │ warm, tok/s │ speed            │
├────────────┼────────┼────────┼────────┼─────────────┼──────────────────┤
│ qwen3.5:9b │   9.7B │ 7.6 GB │ ~3.0 s │        27.5 │ ████████████████ │
│ gemma4:12b │  12.4B │ 7.7 GB │ ~2.8 s │        22.0 │ █████████████░░░ │
└────────────┴────────┴────────┴────────┴─────────────┴──────────────────┘
```

## Why 32k context and why close everything?

Both models advertise a 262,144-token context, but on 16 GB that's a trap: longer context needs more KV-cache memory. 32k is enough for a few files and a conversation without eating the whole machine.

`OLLAMA_MAX_LOADED_MODELS=1` keeps the models from sitting in RAM together — two of ~7.7 GB on a 16 GB machine is instant swap. `OLLAMA_NUM_PARALLEL=1` stops concurrent requests from multiplying the memory. With Gemma loaded, `ollama ps` shows 7.8 GB and `CONTEXT 32768` — nearly half of the machine's memory before macOS and the browser take theirs.

```text
16 GB unified memory
┌─────────────────────────────────┬────────────────────────────────────┐
│ model + 32k ctx  ~7.7 GB        │ macOS + apps + free  ~8.3 GB       │
└─────────────────────────────────┴────────────────────────────────────┘
MAX_LOADED_MODELS=1 · NUM_PARALLEL=1 · CONTEXT_LENGTH=32768
```

That's why browsers and heavy apps must be closed first. Open a tab-heavy browser and a couple of Electron apps, and macOS starts swapping: replies get choppy, the machine gets hot, and the session turns painful. One model, one session, close the rest.

## What still doesn't work

- **Loops on side tasks.** Small, clear tasks are okay. Ask it to do something on the side and it repeats commands or edits in a circle. It needs supervision.
- **Complex tasks still fail.** I can't hand over a real multi-step task and trust the result. A 9B model loses parts of the plan and misses context.
- **Heat.** The laptop has no fan; sustained generation makes the body noticeably warm.
- **Speed.** 22–28 tok/s is fine in chat, but agents generate lots of tokens and call tools in between. Long outputs take real time.
## Install from scratch

If you just want the commands without the reasoning, here's the full sequence from a clean machine. The sections above explain why each step matters.

Links: [Ollama](https://ollama.com) · [Pi](https://pi.dev) / [GitHub](https://github.com/earendil-works/pi) · Pi config: [zip](/files/pi-local-ai-config.zip), [models.json](/files/pi/models.json), [settings.json](/files/pi/settings.json).

```bash
# 1. Ollama (macOS)
brew install --cask ollama
open -a Ollama

# 2. Models
ollama pull qwen3.5:9b
ollama pull gemma4:12b

# 3. 32k context + memory limits (then restart Ollama)
launchctl setenv OLLAMA_CONTEXT_LENGTH 32768
launchctl setenv OLLAMA_NUM_PARALLEL 1
launchctl setenv OLLAMA_MAX_LOADED_MODELS 1

# 4. Pi
npm install -g @earendil-works/pi-coding-agent

# 5. Pi config
mkdir -p ~/.pi/agent
curl -fsSL https://ksorok.in/files/pi-local-ai-config.zip -o /tmp/pi-local-ai-config.zip
cp -r ~/.pi/agent ~/.pi/agent.bak 2>/dev/null
unzip -o /tmp/pi-local-ai-config.zip -d ~/.pi/agent

# 6. Launch Qwen through Pi
cd /path/to/your/project
pi --model ollama/qwen3.5:9b --thinking off
```

## Verdict

The results aren't very encouraging yet. On 16 GB you're limited to one model at a time, the 9B model loops on side tasks, and I can't trust it with a real multi-step job without watching every move. It's a useful experiment, but not something I'd hand real work to yet. I'll be back in a week with a follow-up: testing other models and settings to get more out of this MacBook.
