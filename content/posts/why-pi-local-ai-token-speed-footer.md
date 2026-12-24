---
title: "Pi for Local AI + Live tok/s in the Footer"
date: 2026-12-23
draft: false
description: "Why I use the Pi coding agent with local Qwen4 on a 16 GB Mac, how it compares with OpenCode, and the extension that adds live tok/s, TTFT, token usage, RAM and swap to Pi's footer."
tags: ["AI", "Local AI", "Pi", "Qwen", "Extensions"]
categories: ["Blog"]
ShowToc: true
showBreadcrumbs: true
comments: true
---

After I moved my local setup from Ollama to Splash 1.8.2 with Qwen 4 (covered in the [previous note](/posts/qwen4-16gb-macbook-air-splash-pi/)), the other half of the experiment was the terminal agent. I used [Pi](https://pi.dev) ([GitHub](https://github.com/earendil-works/pi)) instead of OpenCode, and then added a small extension so I could see token usage, generation speed, RAM and swap at the bottom of the Pi window.

Here's the short version of why Pi, what the alternatives are, and the script.

## Why Pi

The main reason is context overhead. On a 16 GB machine running a 35B A3B model with a 47K window, every token the harness spends on its own prompt and tools is a token taken away from the actual work. In my earlier test on this MacBook Air, the first local request through Pi used ~3.4k tokens including the system prompt, tools, and the project's `AGENTS.md`; OpenCode used ~7.1k on a simple "2+2" prompt. That gap was the deciding factor for me.

Pi also gave me exactly what I needed for this blog workflow:

- project rules loaded from `AGENTS.md`;
- shell/file tools that can run `./scripts/publish-post.sh`;
- a plain OpenAI-compatible provider config, so Splash just looks like a local API at `http://127.0.0.1:8000/v1`.

The Splash provider in `~/.pi/agent/models.json` is minimal:

```json
"splash": {
  "baseUrl": "http://127.0.0.1:8000/v1",
  "api": "openai-completions",
  "apiKey": "local",
  "models": [{
    "id": "unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS",
    "contextWindow": 48128,
    "thinkingLevelMap": { "off": "none" }
  }]
}
```

`~/.pi/agent/settings.json` points `defaultProvider` at `splash` and `defaultModel` at the Qwen 4 model, with thinking off. Start Splash first with `~/.local/bin/splash-qwen4`, then launch the agent with `splash pi`.

## What are the alternatives?

I only really compared two terminal agents on this machine, so I won't pretend the others were benchmarked.

| Option | How I see it |
|---|---|
| **Pi** | **What I use.** Small first-request context footprint, simple local provider config, project `AGENTS.md`, shell tools. |
| **OpenCode** | Full-featured TUI agent. My earlier 2+2 test used ~7.1k tokens vs ~3.4k for Pi — a big difference when the local model only has 48K total. |
| **Plain chat UI (LM Studio, Open WebUI, etc.)** | Great for chatting, but no tool loop for editing files, running builds, or publishing. |
| **Other coding agents (Aider, Crush, Claude Code, Codex CLI, etc.)** | I didn't benchmark them here. Worth trying if you already use one, but I wanted the smallest setup that could work with Splash's local OpenAI API. |

Pi is not magic — it's still an early, command-line-oriented tool, and a local model needs supervision. But for running Qwen 4 against this blog repo, it was the lightest option that worked.

## Adding live tok/s and RAM to Pi's footer

Pi has an extension API with session events and footer status hooks. I created `~/.pi/agent/extensions/qwen4-stats.ts`; Pi auto-loads files from that folder, and `/reload` picks up changes without restarting the session.

You can [download the full script here](/files/qwen4-stats.ts) — it is also included in full below.

{{< img src="/images/pi-qwen4-footer.webp" alt="Pi footer in Herdr showing the Qwen4 stats line with prompt tokens, cache hit, tok/s, TTFT, total time, free RAM and swap" style="max-width: 100%;" >}}

<p align="center"><em>The bottom line is the extension: last prompt tokens, cache hit, output tokens, tok/s, TTFT, total time, free RAM and swap.</em></p>

While a response is streaming, the extension counts stream delta events and updates the line about every 200 ms:

```text
Qwen4 · 30.9 tok/s · ↓24 · TTFT 2.85s
```

When the response finishes, it switches to the numbers reported by the provider:

```text
Qwen4 · last ↑20k (cache 100%) · ↓2 · 23.5 tok/s · TTFT 0.80s · 0.89s total · RAM 11% free · swap 4.3/5.0G
```

That line is compiled from:

- **input tokens** = `usage.input + usage.cacheRead + usage.cacheWrite`, with cache percentage when `cacheRead > 0`;
- **output tokens** = `usage.output`;
- **TTFT** = time from the request timestamp to the first streaming token;
- **tok/s** = output tokens divided by `durationMs - TTFT`;
- **total time** = the provider duration;
- **tools** = number of tool calls if the assistant message had any;
- **RAM** = free memory percentage from `memory_pressure -Q` (macOS);
- **swap** = used/total swap from `sysctl -n vm.swapusage` (macOS).

The memory numbers are refreshed at most once per second and are left out on systems where those macOS commands are unavailable. On 16 GB, seeing `RAM 11% free · swap 4.3/5.0G` in the footer is a quick reminder that the model is using most of the machine.

The final numbers matched the Splash server log closely: for a 167-token test answer the footer showed `31.7 tok/s` and `TTFT 2.85s`, while Splash logged `31.5 tok/s` and `TTFT 2.8s`. Short replies are noisier — a 2-token answer can show anything — so trust the longer completions.

Save the file as `~/.pi/agent/extensions/qwen4-stats.ts`, run `/reload` in Pi, and it's active. The same file is available as [download qwen4-stats.ts](/files/qwen4-stats.ts).

```ts
/**
 * Qwen4 Stats Extension
 *
 * Adds a live/final stats line to the Pi footer (plus RAM and swap on macOS):
 *   Qwen4 · last ↑6.8k (cache 95%) ↓76 · 40.8 tok/s · TTFT 0.9s · 3.6s · tools 2 · RAM 18% free · swap 3.8/5.0G
 *
 * During streaming it shows estimated live generation speed and output tokens.
 * After the response it uses the provider's reported usage and duration.
 */

import { execFileSync } from "node:child_process";
import type { AssistantMessage, Usage } from "@earendil-works/pi-ai";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

const STATUS_KEY = "qwen4-stats";
const LIVE_RENDER_INTERVAL_MS = 200;
const MEMORY_CACHE_MS = 1000;

interface MemoryInfo {
	freePercent?: number;
	swapUsedMb?: number;
	swapTotalMb?: number;
}

let memoryCache: { at: number; info: MemoryInfo } | null = null;

function readMemory(): MemoryInfo | null {
	if (memoryCache && Date.now() - memoryCache.at < MEMORY_CACHE_MS) return memoryCache.info;
	const info: MemoryInfo = {};
	try {
		if (process.platform === "darwin") {
			const pressure = execFileSync("memory_pressure", ["-Q"], { encoding: "utf8", timeout: 1500 });
			const free = pressure.match(/free percentage:\s*(\d+)%/i);
			if (free) info.freePercent = Number(free[1]);
			const swap = execFileSync("sysctl", ["-n", "vm.swapusage"], { encoding: "utf8", timeout: 1500 });
			const used = swap.match(/used = ([\d.]+)M/);
			const total = swap.match(/total = ([\d.]+)M/);
			if (used) info.swapUsedMb = Number(used[1]);
			if (total) info.swapTotalMb = Number(total[1]);
		}
	} catch {
		// Memory info is optional; skip it if the macOS commands are unavailable.
	}
	if (info.freePercent === undefined && info.swapUsedMb === undefined) {
		memoryCache = null;
		return null;
	}
	memoryCache = { at: Date.now(), info };
	return info;
}

function memoryParts(): string[] {
	const info = readMemory();
	if (!info) return [];
	const parts: string[] = [];
	if (info.freePercent !== undefined) parts.push(`RAM ${info.freePercent}% free`);
	if (info.swapUsedMb !== undefined) {
		if (info.swapTotalMb !== undefined) {
			parts.push(`swap ${(info.swapUsedMb / 1024).toFixed(1)}/${(info.swapTotalMb / 1024).toFixed(1)}G`);
		} else {
			parts.push(`swap ${(info.swapUsedMb / 1024).toFixed(1)}G`);
		}
	}
	return parts;
}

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

function style(ctx: ExtensionContext, text: string): string {
	const theme = ctx.ui.theme;
	const [head, ...rest] = text.split(" · ");
	return theme.fg("accent", head) + (rest.length > 0 ? theme.fg("dim", ` · ${rest.join(" · ")}`) : "");
}

function show(ctx: ExtensionContext, text: string): void {
	ctx.ui.setStatus(STATUS_KEY, style(ctx, text));
}

function finalLine(message: AssistantMessage, active: ActiveStream | null): string {
	const usage = message.usage;
	const prompt = promptTokens(usage);
	const output = usage.output > 0 ? usage.output : (active?.deltaTokens ?? 0);
	const parts: string[] = [`last ↑${formatTokens(prompt)}`];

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
	parts.push(...memoryParts());
	return `Qwen4 · ${parts.join(" · ")}`;
}

export default function (pi: ExtensionAPI) {
	let active: ActiveStream | null = null;

	pi.on("session_start", async (_event, ctx) => {
		active = null;
		ctx.ui.setStatus(STATUS_KEY, undefined);
	});

	pi.on("message_start", async (event, ctx) => {
		if (event.message.role !== "assistant") return;
		active = {
			startedAt: typeof event.message.timestamp === "number" ? event.message.timestamp : Date.now(),
			deltaTokens: 0,
			lastRenderAt: 0,
		};
		show(ctx, `Qwen4 · waiting for first token…${memoryParts().length > 0 ? ` · ${memoryParts().join(" · ")}` : ""}`);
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
		parts.push(...memoryParts());
		show(ctx, `Qwen4 · ${parts.join(" · ")}`);
	});

	pi.on("message_end", async (event, ctx) => {
		if (event.message.role !== "assistant") return;
		const message = event.message;
		const current = active;
		active = null;

		if (message.stopReason === "error" || message.stopReason === "aborted") {
			const reason = message.errorMessage || message.stopReason;
			show(ctx, `Qwen4 · ${message.stopReason === "aborted" ? "aborted" : "error"} · ${reason}`);
			return;
		}
		show(ctx, finalLine(message, current));
	});
}
```

## Verdict

Pi plus Qwen 4 on Splash is much more usable than the old 9B Ollama setup, and the extra footer line makes the speed and token cost visible at a glance. It doesn't turn the MacBook Air into a cloud cluster, and testing is still ongoing, but for supervised edits, shell commands and publishing this blog, it now does the job. If you want to see the actual model run and the prompt I gave it, read the [Qwen 4 on a 16 GB MacBook Air note](/posts/qwen4-16gb-macbook-air-splash-pi/).
