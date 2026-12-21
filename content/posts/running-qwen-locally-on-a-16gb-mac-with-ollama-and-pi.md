---
title: "Running Qwen 3.5 Locally on a 16 GB Mac with Ollama and Pi"
date: 2026-12-21
draft: false
description: "How to run Qwen 3.5 9B locally on an Apple Silicon Mac with 16 GB of RAM using Ollama and the Pi coding agent — with a 32k context and no money spent on tokens."
tags: ["Local AI", "Ollama", "Qwen", "Pi", "macOS", "Tutorial"]
categories: ["Guides"]
ShowToc: true
showBreadcrumbs: true
comments: true
---

I wanted a coding assistant that runs entirely on my laptop. No API key, no billing dashboard, no sending my notes to a server. On a 16 GB Mac, that is very doable — as long as you pick a model that actually fits in memory and don't try to be too ambitious with the context window.

Here is the setup I run with Ollama, Qwen 3.5 9B, and the Pi agent.

## Step 1: Install Ollama and pull Qwen

Download Ollama from the official site or install it with Homebrew, then grab the model:

```bash
ollama pull qwen3.5:9b
```

It is about 7.6 GB on disk. The `9b` label is slightly modest — this is a 9.7B parameter model with vision, tool calling, and thinking support.

Check that it is there:

```bash
ollama list
```

## Step 2: Set a 32k context window

This is the part that trips people up on a 16 GB machine. Qwen 3.5 supports a huge native context, but loading it all into memory will make your Mac swap. I cap it at 32k and allow only one model and one request at a time:

```bash
launchctl setenv OLLAMA_CONTEXT_LENGTH 32768
launchctl setenv OLLAMA_NUM_PARALLEL 1
launchctl setenv OLLAMA_MAX_LOADED_MODELS 1
```

Then restart Ollama so it picks up the new environment. I also put those three lines in `~/.zprofile` so they survive a reboot (the `launchctl` values themselves do not persist).

You can confirm the model loaded with the right context by checking `ollama ps` or the `/api/ps` endpoint — it should show `context_length: 32768`.

## Step 3: Point Pi at Ollama

Pi is a terminal coding agent that reads files, runs commands, and edits code. It has a built-in OpenAI-compatible provider setup, so Ollama only needs a local URL and a placeholder API key.

In `~/.pi/agent/models.json`:

```json
{
  "providers": {
    "ollama": {
      "api": "openai-completions",
      "apiKey": "ollama",
      "baseUrl": "http://127.0.0.1:11434/v1",
      "models": [
        {
          "id": "qwen3.5:9b",
          "contextWindow": 32768,
          "maxTokens": 4096,
          "reasoning": true,
          "input": ["text", "image"]
        }
      ]
    }
  }
}
```

And in `~/.pi/agent/settings.json` make it the default:

```json
{
  "defaultProvider": "ollama",
  "defaultModel": "qwen3.5:9b",
  "defaultThinkingLevel": "off",
  "compaction": {
    "enabled": true,
    "reserveTokens": 4096,
    "keepRecentTokens": 4096
  }
}
```

Thinking is off by default because on a 9B local model it spends a lot of time "reasoning" before doing simple things. You can switch it on per run with `--thinking` when you actually need it.

## Step 4: Run it in a project

```bash
cd ~/Projects/my-project
pi
```

You can also pass everything on the command line:

```bash
pi --model ollama/qwen3.5:9b --thinking off
```

## What it is good — and not so good — at

On my machine a 9B model is great for small, well-scoped tasks: adding a script, updating a config, writing a simple page, renaming things, running a build and fixing the obvious error. It is not a replacement for a frontier model on long debugging sessions or big refactors.

Two practical tips:

- **Close heavy apps while you work.** The model takes around 8 GB; a browser with dozens of tabs and a couple of Electron apps on top of that is how you end up in swap.
- **Keep the context short.** Compaction is enabled, but starting a fresh session per task is still the fastest way to keep replies quick.

For me the trade-off is worth it. It is free, private, and fast enough for everyday chores — and when a task needs more brainpower, I still have the cloud option.

**Hardware note:** this guide is written from an Apple Silicon Mac with 16 GB of unified memory. Results on 8 GB machines will be much tighter; on 24 GB or more you can afford a longer context or a bigger model like a 12B.
