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
