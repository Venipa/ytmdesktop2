import { injectCpuTamer } from "@plugins/scripts/cpu-tamer";
import { injectRm3 } from "@plugins/scripts/rm3";
import type { RendererPluginRegistration } from "./world0/types";

/**
 * Run rm3 + cpu-tamer (unless `app.cpuTamer` is off) in page world after ytmd-ready.
 * Bundled into world0 IIFE (no Trusted Types script inject).
 */
const perfFixesRenderer: RendererPluginRegistration = {
	id: "perf-fixes",
	enabled: true,
	start(ctx) {
		let started = false;
		const inject = async () => {
			if (started) return;
			started = true;
			// cpu-tamer patches page timers for good, so the setting only applies on the next load.
			let cpuTamerEnabled = true;
			try {
				cpuTamerEnabled = (await ctx.ytmd?.settings.get("app.cpuTamer")) !== false;
			} catch {
				/* keep default */
			}
			try {
				injectRm3();
				if (cpuTamerEnabled) injectCpuTamer();
				else ctx.log.debug("cpu-tamer disabled in settings");
				ctx.log.debug("performance fixes injected (post-load)");
			} catch (err) {
				ctx.log.error("performance fixes inject failed", err);
			}
		};

		const schedule = () => {
			window.setTimeout(inject, 250);
		};

		const onMessage = (ev: MessageEvent) => {
			if (ev.data === "ytmd-ready") schedule();
		};
		window.addEventListener("message", onMessage, { once: true });
		if (window.isYTMLoaded?.()) schedule();

		return () => {
			window.removeEventListener("message", onMessage);
		};
	},
};

export default perfFixesRenderer;
