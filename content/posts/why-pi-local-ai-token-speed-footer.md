---
title: "Pi for Local AI + a RAM Monitor in the Footer"
date: 2026-12-23
draft: false
description: "Why I use the Pi coding agent with local Qwen4 on a 16 GB Mac, how it compares with OpenCode, and a small Pi extension that keeps free RAM, total memory and swap in the footer."
tags: ["AI", "Local AI", "Pi", "Qwen", "Extensions", "RAM"]
categories: ["Blog"]
ShowToc: true
showBreadcrumbs: true
comments: true
---

After I moved my local setup from Ollama to Splash 1.8.2 with Qwen 4 (covered in the [previous note](/posts/qwen4-16gb-macbook-air-splash-pi/)), the other half of the experiment was the terminal agent. I used [Pi](https://pi.dev) ([GitHub](https://github.com/earendil-works/pi)) instead of OpenCode, and then added a small extension that keeps RAM and swap usage at the bottom of the Pi window.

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

## A RAM monitor in Pi's footer

On a 16 GB machine the model is most of the RAM, so I added a second small Pi extension: `~/.pi/agent/extensions/ram-status.ts`. It keeps a live memory line at the bottom of Pi while the agent is open. You can [download ram-status.ts here](/files/ram-status.ts) — the full code is below too.

{{< img src="/images/pi-qwen4-footer.webp" alt="Pi footer in Herdr showing the Qwen4 token line and the RAM monitor with free RAM, total memory and swap" style="max-width: 100%;" >}}

<p align="center"><em>The RAM line sits next to the token stats: free RAM, total memory and swap, refreshed every two seconds.</em></p>

The memory line looks like this:

```text
│ RAM · 15% free · 16 GB total · swap 4.7/6.0G
```

When the token script from the [16 GB MacBook Air note](/posts/qwen4-16gb-macbook-air-splash-pi/) is loaded too, both lines share the footer status line:

```text
Qwen4 · last ↑20k (cache 100%) · ↓2 · 25.0 tok/s · TTFT 0.65s · 0.73s total │ RAM · 15% free · 16 GB total · swap 4.7/6.0G
```

Where the numbers come from:

- **free %** — `memory_pressure -Q` (`free percentage`);
- **total memory** — `sysctl -n hw.memsize`;
- **swap** — `sysctl -n vm.swapusage` (`used` / `total`);
- the line refreshes every 2 seconds with `setInterval` and stops the timer on `session_shutdown`.

It's macOS-only; on other systems the status is simply not shown. On 16 GB this makes it obvious when free RAM drops into single digits or swap starts growing — before the laptop starts swapping hard. Save it as `~/.pi/agent/extensions/ram-status.ts`, run `/reload` in Pi, and the line appears.

```ts
/**
 * Pi RAM Status Extension
 *
 * Adds a compact memory monitor to the Pi footer (macOS):
 *   │ RAM · 17% free · 16 GB total · swap 4.7/6.0G
 *
 * Refreshes every couple of seconds and stays visible while Pi is open.
 */

import { execFileSync } from "node:child_process";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

const STATUS_KEY = "ram-status";
const REFRESH_MS = 2000;

interface MemoryInfo {
	totalGb?: number;
	freePercent: number;
	swapUsedGb?: number;
	swapTotalGb?: number;
}

function run(command: string, args: string[]): string {
	return execFileSync(command, args, { encoding: "utf8", timeout: 1500 });
}

function readMemory(): MemoryInfo | null {
	if (process.platform !== "darwin") return null;
	try {
		const totalBytes = Number(run("sysctl", ["-n", "hw.memsize"]).trim());
		const pressure = run("memory_pressure", ["-Q"]);
		const free = pressure.match(/free percentage:\s*(\d+)%/i);
		if (!free) return null;
		const info: MemoryInfo = { freePercent: Number(free[1]) };
		if (Number.isFinite(totalBytes) && totalBytes > 0) info.totalGb = totalBytes / 1024 ** 3;

		const swap = run("sysctl", ["-n", "vm.swapusage"]);
		const used = swap.match(/used = ([\d.]+)M/);
		const total = swap.match(/total = ([\d.]+)M/);
		if (used) info.swapUsedGb = Number(used[1]) / 1024;
		if (total) info.swapTotalGb = Number(total[1]) / 1024;
		return info;
	} catch {
		return null;
	}
}

function memoryLine(info: MemoryInfo): string {
	const parts: string[] = [`${info.freePercent}% free`];
	if (info.totalGb !== undefined) parts.push(`${Math.round(info.totalGb)} GB total`);
	if (info.swapUsedGb !== undefined) {
		parts.push(
			info.swapTotalGb !== undefined
				? `swap ${info.swapUsedGb.toFixed(1)}/${info.swapTotalGb.toFixed(1)}G`
				: `swap ${info.swapUsedGb.toFixed(1)}G`,
		);
	}
	return parts.join(" · ");
}

function show(ctx: ExtensionContext): void {
	const info = readMemory();
	if (!info) {
		ctx.ui.setStatus(STATUS_KEY, undefined);
		return;
	}
	const theme = ctx.ui.theme;
	ctx.ui.setStatus(STATUS_KEY, `${theme.fg("accent", "│ RAM")}${theme.fg("dim", ` · ${memoryLine(info)}`)}`);
}

export default function (pi: ExtensionAPI) {
	let timer: ReturnType<typeof setInterval> | undefined;

	const stop = () => {
		if (timer) clearInterval(timer);
		timer = undefined;
	};

	pi.on("session_start", async (_event, ctx) => {
		show(ctx);
		stop();
		timer = setInterval(() => show(ctx), REFRESH_MS);
	});

	pi.on("message_end", async (_event, ctx) => {
		show(ctx);
	});

	pi.on("session_shutdown", async () => {
		stop();
	});
}
```

## Verdict

Pi plus Qwen 4 on Splash is much more usable than the old 9B Ollama setup, and the RAM line makes it obvious how tight memory is on a 16 GB machine. It doesn't turn the MacBook Air into a cloud cluster, and testing is still ongoing, but for supervised edits, shell commands and publishing this blog, it now does the job. For the model, Splash setup and the token-speed footer script, read the [Best Local Model for a 16 GB Mac note](/posts/qwen4-16gb-macbook-air-splash-pi/).
