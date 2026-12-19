import { createContext, runInContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { EXPERIMENT_LIST_SCRIPT, experimentFlagsScript, listExperiments, PLAYER_BAR_EXPERIMENT, readExperimentFlags } from "./experiments";

/** Same shape as YouTube's inline `ytcfg`. */
const YTCFG = `var ytcfg = { data: {}, get(k) { return this.data[k]; }, set(k, v) { if (typeof k === "object") Object.assign(this.data, k); else this.data[k] = v; } };`;

function page(forced: Record<string, boolean>, setCall: string) {
	const window = createContext({});
	for (const script of ["var window = globalThis", experimentFlagsScript(forced), YTCFG, setCall]) runInContext(script, window);
	return runInContext(EXPERIMENT_LIST_SCRIPT, window);
}

describe("experiments", () => {
	it("forces flags in both ytcfg.set forms and keeps YouTube's value", () => {
		for (const call of ['ytcfg.set({ EXPERIMENT_FLAGS: { a: true, n: 3 } })', 'ytcfg.set("EXPERIMENT_FLAGS", { a: true, n: 3 })']) {
			const list = listExperiments(page({ a: false, b: true }, call), { a: false, b: true });
			expect(list).toEqual([
				{ name: "a", youtube: true, active: false },
				{ name: "b", youtube: null, active: true },
				{ name: PLAYER_BAR_EXPERIMENT, youtube: null, active: null },
			]);
		}
	});

	it("lists a forced flag before the page was reloaded", () => {
		expect(listExperiments({ active: { a: true } }, { a: false })[0]).toEqual({ name: "a", youtube: true, active: true });
		expect(listExperiments(null, { a: false })[0]).toEqual({ name: "a", youtube: null, active: null });
	});

	it("drops names that could break out of the script", () => {
		expect(readExperimentFlags({ ok_1: true, "x</script>": true, n: 1 })).toEqual({ ok_1: true });
		expect(readExperimentFlags(null)).toEqual({});
	});
});
