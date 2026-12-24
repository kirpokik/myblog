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
