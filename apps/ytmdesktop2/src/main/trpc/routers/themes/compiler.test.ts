import path from "node:path";
import { describe, expect, it } from "vitest";
import { compileThemeFile } from "./compiler";

const asset = (name: string) => path.join(__dirname, "assets", name);

describe("compileThemeFile", () => {
	it("compiles scss and keeps the opacity blur can change", async () => {
		const css = await compileThemeFile(asset("default.scss"));
		expect(css).not.toContain("$player");
		expect(css).toContain("var(--ytmd-surface-opacity, 0.96)");
	});

	it.each(["black", "compact", "album-tint"])("builds the %s theme on top of Default", async (name) => {
		expect(await compileThemeFile(asset(`${name}.scss`))).toContain("#player-bar-background");
	});

	it("throws for a missing or unsupported file", async () => {
		await expect(compileThemeFile(asset("missing.scss"))).rejects.toThrow();
		await expect(compileThemeFile(asset("theme.txt"))).rejects.toThrow("Unsupported theme file type: .txt");
	});
});
