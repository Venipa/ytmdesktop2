import { createHash } from "node:crypto";
import { Script } from "node:vm";

export interface AllowedScript {
	/** Hash of the version the user switched on. */
	hash: string;
	enabled: boolean;
}

export type ScriptState = "new" | "off" | "on" | "changed";

const EXPORT_DEFAULT = /^[^\S\n]*export\s+default\s+/m;

export function hashScript(source: string): string {
	return createHash("sha256").update(source).digest("hex");
}

/** Only a version the user switched on counts as "on". */
export function scriptState(hash: string, allowed: AllowedScript | undefined): ScriptState {
	if (!allowed) return "new";
	if (!allowed.enabled) return "off";
	return allowed.hash === hash ? "on" : "changed";
}

/** Reads `// @name` and `// @description` from the comment lines on top, without running the script. */
export function readScriptHeader(source: string): { name?: string; description?: string } {
	const header: Record<string, string> = {};
	for (const line of source.split(/\r?\n/)) {
		if (line.trim() && !line.trimStart().startsWith("//")) break;
		const [, key, value] = line.match(/^\s*\/\/\s*@(name|description)\s+(.*\S)/) ?? [];
		if (key) header[key] ??= value.slice(0, 200);
	}
	return header;
}

/**
 * Turns a script file into page code that starts it. Throws a readable error when the file can't run.
 * Not an ES module import: YouTube's security rules decide about those, not about `executeJavaScript`.
 */
export function buildStartCode(file: string, source: string): string {
	if (!EXPORT_DEFAULT.test(source)) throw new Error('The script needs an "export default function".');
	// shortcut: only `export default` at the start of a line works, no `import`; bundle with esbuild if scripts ever need modules.
	// The wrapper stays on the first line, so line numbers match the file.
	const start = `(function (__script) { "use strict"; ${source.replace(EXPORT_DEFAULT, "__script.default = ")}\n})`;
	try {
		new Script(start, { filename: file });
	} catch (error) {
		const line = String((error as Error).stack).match(/:(\d+)\r?\n/)?.[1];
		throw new Error(`${(error as Error).message}${line ? ` (line ${line})` : ""}`);
	}
	return `window.__YTMD_SCRIPTS__?.start(${JSON.stringify(file)}, ${start})\n//# sourceURL=ytmd-scripts/${encodeURIComponent(file)}`;
}
