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

it("undoes helpers and the returned clean-up when a script stops", () => {
	const scripts = host();
	const cleanUp = vi.fn(() => {
		throw new Error("broken clean-up");
	});
	const result = scripts.start("a.js", (script) => {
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

it("keeps other scripts running when one crashes, and leaves nothing of the crashed one", () => {
	const scripts = host();
	scripts.start("good.js", (script) => {
		script.default = (ytmd) => ytmd.css("good");
	});
	const result = scripts.start("bad.js", (script) => {
		script.default = (ytmd) => {
			ytmd.css("bad");
			throw new Error("oops");
		};
	});
	expect(result).toEqual({ error: "oops" });
	expect(styles).toEqual(["good"]);
});

it("cleans up an async script that was switched off before it finished", async () => {
	const scripts = host();
	const cleanUp = vi.fn();
	scripts.start("a.js", (script) => {
		script.default = async () => cleanUp;
	});
	scripts.stop("a.js");
	await Promise.resolve();
	await Promise.resolve();
	expect(cleanUp).toHaveBeenCalledOnce();
});
