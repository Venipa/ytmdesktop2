import { expect, it } from "vitest";
import { buildStartCode, hashScript, readScriptHeader, scriptState } from "./source";

/** Some editors put this invisible character at the start of a file. */
const BOM = String.fromCharCode(0xfeff);

it("runs only the version the user switched on", () => {
	const hash = hashScript("a");
	expect(scriptState(hash, undefined)).toBe("new");
	expect(scriptState(hash, { hash, enabled: true })).toBe("on");
	expect(scriptState(hash, { hash, enabled: false })).toBe("off");
	expect(scriptState(hashScript("b"), { hash, enabled: true })).toBe("changed");
});

it("reads the name only from the comment lines on top", () => {
	expect(readScriptHeader(`${BOM}// @name        Clean sidebar\r\n\r\n// @description Hides text \r\nrun();\n// @name Other`)).toEqual({
		name: "Clean sidebar",
		description: "Hides text",
	});
	expect(readScriptHeader("run();\n// @name Late")).toEqual({});
});

it("starts the exported function and keeps code around it", () => {
	const started: Array<{ default?: () => unknown }> = [];
	const window = {
		__YTMD_SCRIPTS__: {
			start: (file: string, load: (script: object) => void) => {
				const script = {};
				load(script);
				started.push(script);
				return file;
			},
		},
	};
	const run = (source: string) => new Function("window", `return ${buildStartCode("a b.js", source)}`)(window);
	expect(run("const n = 2;\nexport default function () { return n * after; }\nconst after = 3; // end")).toBe("a b.js");
	run(`${BOM}export default async (ytmd) => ytmd;`);
	expect(started[0].default?.()).toBe(6);
	expect(started[1].default).toBeTypeOf("function");
});

it("explains why a file can't run", () => {
	expect(() => buildStartCode("a.js", "console.log(1)")).toThrow("export default function");
	expect(() => buildStartCode("a.js", "export default function () {\n  const = 1;\n}")).toThrow("(line 2)");
	expect(() => buildStartCode("a.js", "import x from 'y';\nexport default function () {}")).toThrow("import");
});
