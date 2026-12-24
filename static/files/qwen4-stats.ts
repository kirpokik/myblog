/**
 * Qwen4 Stats Extension
 *
 * Adds a live/final token stats line to the Pi footer:
 *   Qwen4 · last ↑6.8k (cache 95%) · ↓76 · 40.8 tok/s · TTFT 0.9s · 3.6s total · tools 2
 *
 * During streaming it shows estimated live generation speed and output tokens.
 * After the response it uses the provider's reported usage and duration.
 */

import type { AssistantMessage, Usage } from "@earendil-works/pi-ai";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

const STATUS_KEY = "qwen4-stats";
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
		show(ctx, "Qwen4 · waiting for first token…");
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
