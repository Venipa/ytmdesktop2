import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createScriptHost } from "./custom-scripts.renderer";

let styles: string[];
const offSong = vi.fn();
const logError = vi.fn();
const host = () => createScriptHost({ on: () => offSong, settings: {} } as unknown as Parameters<typeof createScriptHost>[0], logError);

beforeEach(() => {
	styles = [];
	vi.clearAllMocks();
	vi.stubGlobal("document", {
		querySelector: () => null,
		createElement: () => {
			const style = { textContent: "", remove: () => styles.splice(styles.indexOf(style.textContent), 1) };
			return style;
		},
		head: { append: (style: { textContent: string }) => styles.push(style.textContent) },
	});
});
afterEach(() => vi.unstubAllGlobals());

it("undoes helpers and the returned clean-up when a script stops", async () => {
	const scripts = host();
	const cleanUp = vi.fn(() => {
		throw new Error("broken clean-up");
	});
	const result = await scripts.start("a.js", (script) => {
		script.default = (ytmd) => {
			ytmd.css("a");
			ytmd.onSong(() => undefined);
			return cleanUp;
		};
	});
	expect(result).toEqual({ error: null });
	expect(styles).toEqual(["a"]);

	scripts.stop("a.js");
	scripts.stop("a.js");
	expect(cleanUp).toHaveBeenCalledOnce();
	expect(offSong).toHaveBeenCalledOnce();
	expect(styles).toEqual([]);
});

it.each([
	["throws", () => { throw new Error("oops"); }],
	["rejects", async () => { throw new Error("oops"); }],
])("leaves nothing of a script that %s, and keeps the others", async (_, fail) => {
	const scripts = host();
	await scripts.start("good.js", (script) => {
		script.default = (ytmd) => ytmd.css("good");
	});
	const result = await scripts.start("bad.js", (script) => {
		script.default = (ytmd) => {
			ytmd.css("bad");
			return fail();
		};
	});
	expect(result).toEqual({ error: "oops" });
	expect(styles).toEqual(["good"]);
});

it("cleans up an async script that was switched off before it finished", async () => {
	const scripts = host();
	const cleanUp = vi.fn();
	const started = scripts.start("a.js", (script) => {
		script.default = async () => cleanUp;
	});
	scripts.stop("a.js");
	await started;
	expect(cleanUp).toHaveBeenCalledOnce();
});

it("goes on with the other elements when one fails", async () => {
	const elements = [1, 2, 3];
	vi.stubGlobal("document", { documentElement: {}, querySelectorAll: () => elements.map(Object) });
	vi.stubGlobal("MutationObserver", class { observe() {} });
	const handled: number[] = [];
	const result = await host().start("a.js", (script) => {
		script.default = (ytmd) =>
			ytmd.onElement("a", (element) => {
				if (Number(element) === 1) throw new Error("bad element");
				handled.push(Number(element));
			});
	});
	expect(result).toEqual({ error: null });
	expect(handled).toEqual([2, 3]);
});
