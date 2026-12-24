---
title: "Best Local Model for a 16 GB Mac: Qwen4 and Splash"
date: 2026-12-23
draft: false
description: "The best local AI I've run on a 16 GB MacBook Air M5: Qwen4-35B-A3B on Splash 1.8.2 with Pi. Stack, launch flags, prompts and measured tok/s."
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

## Live tok/s in the Pi footer

The speed numbers above came from a small Pi extension I wrote, `qwen4-stats.ts`. It adds a clean, aligned Tokens row below the Pi editor with token usage, cache hit, tok/s, TTFT and total time. You can [download qwen4-stats.ts here](/files/qwen4-stats.ts) — the full code is below too.

{{< img src="/images/pi-tokens-footer.webp" alt="Pi showing aligned Tokens and Memory rows above the footer, with the model name on its own bar at the bottom" style="max-width: 100%;" >}}

<p align="center"><em>The Tokens row: last prompt tokens, cache hit, output tokens, tok/s, TTFT and total time. The Memory row comes from the RAM plugin and the model bar at the bottom from the footer plugin.</em></p>

While a response is streaming, the extension counts stream delta events and updates the row about every 200 ms:

```text
Tokens  ↓24  ·  30.9 tok/s  ·  TTFT 2.85s
```

When the response finishes, it switches to the numbers reported by the provider:

```text
Tokens  ↑20k (cache 100%)  ·  ↓2  ·  25.0 tok/s  ·  TTFT 0.65s  ·  0.73s total
```

The row is rendered with `ctx.ui.setWidget(..., { placement: "belowEditor" })`, so it sits on its own line below the editor instead of being crammed into the footer. It is compiled from:

- **input tokens** = `usage.input + usage.cacheRead + usage.cacheWrite`, with cache percentage when `cacheRead > 0`;
- **output tokens** = `usage.output`;
- **TTFT** = time from the request timestamp to the first streaming token;
- **tok/s** = output tokens divided by `durationMs - TTFT`;
- **total time** = the provider duration;
- **tools** = number of tool calls if the assistant message had any.

The final numbers matched the Splash server log closely: for a 167-token test answer the footer showed `31.7 tok/s` and `TTFT 2.85s`, while Splash logged `31.5 tok/s` and `TTFT 2.8s`. Short replies are noisier — a 2-token answer can show anything — so trust the longer completions.

Save the file as `~/.pi/agent/extensions/qwen4-stats.ts`, run `/reload` in Pi, and it's active. You can also [download qwen4-stats.ts](/files/qwen4-stats.ts).

```ts
/**
 * Qwen4 Stats Extension
 *
 * Adds a live/final token stats row below the Pi editor:
 *   Tokens  ↑6.8k (cache 95%)  ·  ↓76  ·  40.8 tok/s  ·  TTFT 0.9s  ·  3.6s total  ·  tools 2
 *
 * During streaming it shows estimated live generation speed and output tokens.
 * After the response it uses the provider's reported usage and duration.
 */

import type { AssistantMessage, Usage } from "@earendil-works/pi-ai";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

const WIDGET_KEY = "qwen4-stats";
const LIVE_RENDER_INTERVAL_MS = 200;

interface ActiveStream {
	startedAt: number;
	firstTokenAt?: number;
	deltaTokens: number;
	lastRenderAt: number;
}

function formatTokens(count: number): string {
	if (count < 1000) return `${Math.round(count)}`;
	if (count < 10000) return `${(count / 1000).toFixed(1)}k`;
	if (count < 1000000) return `${Math.round(count / 1000)}k`;
	return `${(count / 1000000).toFixed(1)}M`;
}

function formatSeconds(ms: number): string {
	const seconds = ms / 1000;
	return seconds < 10 ? `${seconds.toFixed(2)}s` : `${seconds.toFixed(1)}s`;
}

function promptTokens(usage: Usage): number {
	return usage.input + usage.cacheRead + usage.cacheWrite;
}

function show(ctx: ExtensionContext, parts: string[]): void {
	ctx.ui.setWidget(WIDGET_KEY, [`Tokens  ${parts.join("  ·  ")}`], { placement: "belowEditor" });
}

function finalLine(message: AssistantMessage, active: ActiveStream | null): string {
	const usage = message.usage;
	const prompt = promptTokens(usage);
	const output = usage.output > 0 ? usage.output : (active?.deltaTokens ?? 0);
	const parts: string[] = [`↑${formatTokens(prompt)}`];

	if (usage.cacheRead > 0 && prompt > 0) {
		parts[0] += ` (cache ${Math.round((usage.cacheRead / prompt) * 100)}%)`;
	}
	parts.push(`↓${formatTokens(output)}`);

	const durationMs = message.durationMs;
	const ttftMs = active?.firstTokenAt !== undefined ? Math.max(0, active.firstTokenAt - active.startedAt) : undefined;
	if (durationMs !== undefined && durationMs > 0) {
		if (output > 0) {
			const generationMs = ttftMs !== undefined && ttftMs < durationMs ? durationMs - ttftMs : durationMs;
			if (generationMs > 0) {
				parts.push(`${((output / generationMs) * 1000).toFixed(1)} tok/s`);
			}
		}
		if (ttftMs !== undefined) {
			parts.push(`TTFT ${formatSeconds(ttftMs)}`);
		}
		parts.push(`${formatSeconds(durationMs)} total`);
	}

	const toolCalls = message.content.filter((block) => block.type === "toolCall").length;
	if (toolCalls > 0) {
		parts.push(`tools ${toolCalls}`);
	}
	return parts.join("  ·  ");
}

export default function (pi: ExtensionAPI) {
	let active: ActiveStream | null = null;

	pi.on("session_start", async (_event, ctx) => {
		active = null;
		ctx.ui.setWidget(WIDGET_KEY, undefined);
	});

	pi.on("message_start", async (event, ctx) => {
		if (event.message.role !== "assistant") return;
		active = {
			startedAt: typeof event.message.timestamp === "number" ? event.message.timestamp : Date.now(),
			deltaTokens: 0,
			lastRenderAt: 0,
		};
		show(ctx, ["waiting for first token…"]);
	});

	pi.on("message_update", async (event, ctx) => {
		if (!active) return;
		const update = event.assistantMessageEvent;
		const isDelta = update.type === "text_delta" || update.type === "thinking_delta" || update.type === "toolcall_delta";
		const isBlockStart = update.type === "text_start" || update.type === "thinking_start" || update.type === "toolcall_start";
		if (!isDelta && !isBlockStart) return;

		const now = Date.now();
		if (isBlockStart && active.firstTokenAt === undefined) {
			active.firstTokenAt = now;
		}
		if (isDelta) {
			if (active.firstTokenAt === undefined) active.firstTokenAt = now;
			active.deltaTokens += 1;
		}
		if (now - active.lastRenderAt < LIVE_RENDER_INTERVAL_MS) return;
		active.lastRenderAt = now;

		const parts: string[] = [];
		const generationMs = active.firstTokenAt !== undefined ? Math.max(1, now - active.firstTokenAt) : 0;
		if (generationMs > 0 && active.deltaTokens > 0) {
			parts.push(`${((active.deltaTokens / generationMs) * 1000).toFixed(1)} tok/s`);
		}
		if (active.deltaTokens > 0) {
			parts.push(`↓${formatTokens(active.deltaTokens)}`);
		}
		if (active.firstTokenAt !== undefined) {
			parts.push(`TTFT ${formatSeconds(active.firstTokenAt - active.startedAt)}`);
		}
		if (parts.length === 0) {
			parts.push(`generating ${formatSeconds(now - active.startedAt)}`);
		}
		show(ctx, parts);
	});

	pi.on("message_end", async (event, ctx) => {
		if (event.message.role !== "assistant") return;
		const message = event.message;
		const current = active;
		active = null;

		if (message.stopReason === "error" || message.stopReason === "aborted") {
			const reason = message.errorMessage || message.stopReason;
			show(ctx, [message.stopReason === "aborted" ? "aborted" : "error", reason]);
			return;
		}
		show(ctx, [finalLine(message, current)]);
	});
}
```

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
- Agent and RAM monitor: [Pi for Local AI + a RAM Monitor in the Footer](/posts/why-pi-local-ai-token-speed-footer/)

Testing continues: I want to try longer tasks, real coding work, and see how it behaves with the browser closed. For now, Qwen 4 + Splash + Pi is the setup I'm actually using on this MacBook Air.
