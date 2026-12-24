---
title: "Pi for Local AI + a RAM Monitor in the Footer"
date: 2026-12-23
draft: false
description: "Why I use the Pi coding agent with local Qwen4 on a 16 GB Mac, how it compares with OpenCode, and a small Pi extension that adds an aligned RAM/swap row below the editor."
tags: ["AI", "Local AI", "Pi", "Qwen", "Extensions", "RAM"]
categories: ["Blog"]
ShowToc: true
showBreadcrumbs: true
comments: true
---

After I moved my local setup from Ollama to Splash 1.8.2 with Qwen 4 (covered in the [previous note](/posts/qwen4-16gb-macbook-air-splash-pi/)), the other half of the experiment was the terminal agent. I used [Pi](https://pi.dev) ([GitHub](https://github.com/earendil-works/pi)) instead of OpenCode, and then added a small extension that shows RAM and swap usage as a clean row below the editor.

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

On a 16 GB machine the model is most of the RAM, so I added a second small Pi extension: `~/.pi/agent/extensions/ram-status.ts`. It adds an aligned Memory row below the Pi editor while the agent is open, so it does not collide with the Tokens row from the other script. You can [download ram-status.ts here](/files/ram-status.ts) — the full code is below too.

{{< img src="/images/pi-qwen4-footer.webp" alt="Pi in Herdr showing aligned Tokens and Memory rows, footer totals, and the model name on its own bar at the bottom" style="max-width: 100%;" >}}

<p align="center"><em>Two tidy rows below the editor (Tokens and Memory), then the footer totals, a divider, and the model name on its own bottom bar.</em></p>

The Memory row looks like this:

```text
Memory  RAM 15% free  ·  16 GB total  ·  swap 4.7/6.0G
```

When the token script from the [16 GB MacBook Air note](/posts/qwen4-16gb-macbook-air-splash-pi/) is loaded too, both widgets stack neatly below the editor:

```text
Tokens  ↑20k (cache 100%)  ·  ↓2  ·  25.0 tok/s  ·  TTFT 0.65s  ·  0.73s total
Memory  RAM 18% free  ·  16 GB total  ·  swap 4.2/5.0G
```

Where the numbers come from:

- **free %** — `memory_pressure -Q` (`free percentage`);
- **total memory** — `sysctl -n hw.memsize`;
- **swap** — `sysctl -n vm.swapusage` (`used` / `total`);
- rendered with `ctx.ui.setWidget(..., { placement: "belowEditor" })`, so it gets its own row instead of sharing the footer line;
- the row refreshes every 2 seconds with `setInterval` and stops the timer on `session_shutdown`.

It's macOS-only; on other systems the row is simply not shown. On 16 GB this makes it obvious when free RAM drops into single digits or swap starts growing — before the laptop starts swapping hard. Save it as `~/.pi/agent/extensions/ram-status.ts`, run `/reload` in Pi, and the row appears.

```ts
/**
 * Pi RAM Status Extension
 *
 * Adds a compact memory row below the Pi editor (macOS):
 *   Memory  RAM 17% free  ·  16 GB total  ·  swap 4.7/6.0G
 *
 * Refreshes every couple of seconds and stays visible while Pi is open.
 */

import { execFileSync } from "node:child_process";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

const WIDGET_KEY = "ram-status";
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
	const parts: string[] = [`RAM ${info.freePercent}% free`];
	if (info.totalGb !== undefined) parts.push(`${Math.round(info.totalGb)} GB total`);
	if (info.swapUsedGb !== undefined) {
		parts.push(
			info.swapTotalGb !== undefined
				? `swap ${info.swapUsedGb.toFixed(1)}/${info.swapTotalGb.toFixed(1)}G`
				: `swap ${info.swapUsedGb.toFixed(1)}G`,
		);
	}
	return parts.join("  ·  ");
}

function show(ctx: ExtensionContext): void {
	const info = readMemory();
	if (!info) {
		ctx.ui.setWidget(WIDGET_KEY, undefined);
		return;
	}
	ctx.ui.setWidget(WIDGET_KEY, [`Memory  ${memoryLine(info)}`], { placement: "belowEditor" });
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

## Model name on its own bottom bar

Pi's built-in footer puts the model name on the right side of the token totals line. In a narrow terminal it competes with the stats and looks cramped. I added one more small extension, `~/.pi/agent/extensions/qwen4-footer.ts`, that replaces the built-in footer with a cleaner layout: working directory, session token totals and context usage, a divider line, and the current model on its own full-width row at the very bottom. You can [download qwen4-footer.ts here](/files/qwen4-footer.ts) — the full code is below too.

The bottom of the Pi window then looks like this:

```text
Tokens  ↑20k (cache 100%)  ·  ↓2  ·  25.0 tok/s  ·  TTFT 0.65s  ·  0.73s total
Memory  RAM 14% free  ·  16 GB total  ·  swap 4.4/5.0G
~/Projects/myblog (main)
↑123k ↓5.5k R598k CH99.8% 41.0%/48k (auto)
──────────────────────────────────────────────────────────────
(splash) unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS • thinking off
```

It uses `ctx.ui.setFooter(...)` to replace Pi's default footer. The extension still reads the git branch and any `ctx.ui.setStatus(...)` texts from `footerData`, sums session usage from `ctx.sessionManager.getEntries()`, and takes context usage from `ctx.getContextUsage()`. The divider is drawn across the full terminal width, and the model line is left-aligned below it instead of being pushed to the right.

Save it as `~/.pi/agent/extensions/qwen4-footer.ts`, run `/reload` in Pi, and the footer switches to the new layout. If you remove the file and reload, Pi restores its built-in footer.

```ts
/**
 * Qwen4 Footer Extension
 *
 * Replaces Pi's built-in footer with a cleaner bottom area: cwd, session
 * token totals and context usage, a divider, and the current model on its
 * own full-width line at the very bottom instead of right-aligned:
 *
 *   ~/Projects/myblog (main)
 *   ↑123k ↓5.5k R579k CH99.8% 40.9%/48k (auto)
 *   ──────────────────────────────────────────────
 *   (splash) unsloth/Qwen4-35B-A3B-GGUF:UD-IQ4_XS • thinking off
 */

import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import type { Theme } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";

function formatTokens(count: number): string {
	if (count < 1000) return `${count}`;
	if (count < 10000) return `${(count / 1000).toFixed(1)}k`;
	if (count < 1000000) return `${Math.round(count / 1000)}k`;
	if (count < 10000000) return `${(count / 1000000).toFixed(1)}M`;
	return `${Math.round(count / 1000000)}M`;
}

function formatCwd(cwd: string, home: string | undefined): string {
	if (!home) return cwd;
	if (cwd === home) return "~";
	if (cwd.startsWith(`${home}/`)) return `~${cwd.slice(home.length)}`;
	return cwd;
}

function sanitizeStatus(text: string): string {
	return text
		.replace(/[\r\n\t]/g, " ")
		.replace(/ +/g, " ")
		.trim();
}

interface UsageTotals {
	input: number;
	output: number;
	cacheRead: number;
	cacheWrite: number;
	cost: number;
}

function collectTotals(ctx: ExtensionContext): { totals: UsageTotals; cacheHitRate?: number } {
	const totals: UsageTotals = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 };
	let cacheHitRate: number | undefined;

	const add = (usage: { input: number; output: number; cacheRead: number; cacheWrite: number; cost: { total: number } }) => {
		totals.input += usage.input;
		totals.output += usage.output;
		totals.cacheRead += usage.cacheRead;
		totals.cacheWrite += usage.cacheWrite;
		totals.cost += usage.cost.total;
	};

	for (const entry of ctx.sessionManager.getEntries()) {
		if (entry.type === "usage") {
			add(entry.usage);
		} else if (entry.type === "message" && entry.message.role === "assistant") {
			add(entry.message.usage);
			const prompt = entry.message.usage.input + entry.message.usage.cacheRead + entry.message.usage.cacheWrite;
			cacheHitRate = prompt > 0 ? (entry.message.usage.cacheRead / prompt) * 100 : undefined;
		} else if (entry.type === "message" && entry.message.role === "toolResult" && entry.message.usage) {
			add(entry.message.usage);
		} else if ((entry.type === "branch_summary" || entry.type === "compaction") && entry.usage) {
			add(entry.usage);
		}
	}
	return { totals, cacheHitRate };
}

function renderFooter(
	ctx: ExtensionContext,
	theme: Theme,
	footerData: {
		getGitBranch(): string | null;
		getExtensionStatuses(): ReadonlyMap<string, string>;
		getAvailableProviderCount(): number;
	},
	width: number,
	autoCompact: boolean,
): string[] {
	const { totals, cacheHitRate } = collectTotals(ctx);
	const contextUsage = ctx.getContextUsage();
	const contextWindow = contextUsage?.contextWindow ?? ctx.model?.contextWindow ?? 0;
	const contextPercentValue = contextUsage?.percent ?? 0;
	const contextPercent = contextUsage?.percent != null ? contextPercentValue.toFixed(1) : "?";

	let pwd = formatCwd(ctx.sessionManager.getCwd(), process.env.HOME || process.env.USERPROFILE);
	const branch = footerData.getGitBranch();
	if (branch) pwd = `${pwd} (${branch})`;
	const sessionName = ctx.sessionManager.getSessionName();
	if (sessionName) pwd = `${pwd} • ${sessionName}`;

	const statsParts: string[] = [];
	if (totals.input) statsParts.push(`↑${formatTokens(totals.input)}`);
	if (totals.output) statsParts.push(`↓${formatTokens(totals.output)}`);
	if (totals.cacheRead) statsParts.push(`R${formatTokens(totals.cacheRead)}`);
	if (totals.cacheWrite) statsParts.push(`W${formatTokens(totals.cacheWrite)}`);
	if ((totals.cacheRead > 0 || totals.cacheWrite > 0) && cacheHitRate !== undefined) {
		statsParts.push(`CH${cacheHitRate.toFixed(1)}%`);
	}
	if (totals.cost) statsParts.push(`$${totals.cost.toFixed(3)}`);

	const autoIndicator = autoCompact ? " (auto)" : "";
	const contextPercentDisplay =
		contextPercent === "?"
			? `?/${formatTokens(contextWindow)}${autoIndicator}`
			: `${contextPercent}%/${formatTokens(contextWindow)}${autoIndicator}`;
	const coloredContext =
		contextPercentValue > 90
			? theme.fg("error", contextPercentDisplay)
			: contextPercentValue > 70
				? theme.fg("warning", contextPercentDisplay)
				: contextPercentDisplay;
	statsParts.push(coloredContext);

	const statsLine = theme.fg("dim", statsParts.join(" "));

	const model = ctx.model;
	const modelName = model?.id || "no-model";
	let modelLabel = modelName;
	if (model?.reasoning) {
		const thinking = ctx.thinkingLevel || "off";
		modelLabel = thinking === "off" ? `${modelName} • thinking off` : `${modelName} • ${thinking}`;
	}
	let providerPrefix = "";
	if (footerData.getAvailableProviderCount() > 1 && model) {
		providerPrefix = `(${model.provider}) `;
	}
	const modelLine = `${theme.fg("dim", providerPrefix)}${theme.fg("accent", modelName)}${theme.fg("dim", modelLabel.slice(modelName.length))}`;

	const lines: string[] = [];
	lines.push(truncateToWidth(theme.fg("dim", pwd), width, theme.fg("dim", "...")));
	lines.push(truncateToWidth(statsLine, width, theme.fg("dim", "...")));

	const statuses = footerData.getExtensionStatuses();
	if (statuses.size > 0) {
		const sorted = Array.from(statuses.entries())
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([, text]) => sanitizeStatus(text));
		lines.push(truncateToWidth(sorted.join(" "), width, theme.fg("dim", "...")));
	}

	lines.push(theme.fg("borderMuted", "─".repeat(Math.max(1, width))));
	lines.push(truncateToWidth(modelLine, width, theme.fg("dim", "...")));
	return lines;
}

export default function (pi: ExtensionAPI) {
	let requestRender: (() => void) | undefined;

	pi.on("session_start", async (_event, ctx) => {
		ctx.ui.setFooter((tui, theme, footerData) => {
			requestRender = () => tui.requestRender();
			const unsubscribe = footerData.onBranchChange(() => tui.requestRender());
			return {
				dispose() {
					unsubscribe();
					requestRender = undefined;
				},
				invalidate() {},
				render(width: number): string[] {
					const autoCompact = pi.getSettings().compaction?.enabled !== false;
					return renderFooter(ctx, theme, footerData, width, autoCompact);
				},
			};
		});
	});

	pi.on("model_select", async () => requestRender?.());
	pi.on("thinking_level_select", async () => requestRender?.());
	pi.on("session_shutdown", async () => requestRender?.());
}
```

## Verdict

Pi plus Qwen 4 on Splash is much more usable than the old 9B Ollama setup, and the footer rows make it obvious how tight memory is on a 16 GB machine and which model is answering. It doesn't turn the MacBook Air into a cloud cluster, and testing is still ongoing, but for supervised edits, shell commands and publishing this blog, it now does the job. For the model, Splash setup and the token-speed footer script, read the [Best Local Model for a 16 GB Mac note](/posts/qwen4-16gb-macbook-air-splash-pi/).
