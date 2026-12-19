import fs from "node:fs/promises";
import path from "node:path";

/** CSS of a custom theme file. Throws with a readable message when it is missing, unsupported or broken. */
export async function compileThemeFile(filePath: string): Promise<string> {
	const ext = path.extname(filePath).toLowerCase();
	if (ext === ".css") return fs.readFile(filePath, "utf8");
	if (ext !== ".scss" && ext !== ".sass") throw new Error(`Unsupported theme file type: ${ext || "none"}`);
	// sass is slow to load and only custom themes need it
	const { compileAsync } = await import("sass");
	return (await compileAsync(filePath)).css;
}
