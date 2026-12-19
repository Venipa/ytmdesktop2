import { describe, expect, it } from "vitest";
import { surfaceRules } from "./surfaces";
import type { ThemesConfig } from "./types";

const rules = (config: object) => surfaceRules(config as ThemesConfig);

describe("surfaceRules", () => {
	it("only touches surfaces that have a value", () => {
		expect(rules({ pageOpacity: null })).toBe("");
		const css = rules({ barOpacity: 50 });
		expect(css).toContain("#player-bar-background.ytmusic-app-layout {");
		expect(css).toContain("/ 50%)");
		expect(css).not.toContain("ytmusic-player-page");
	});

	it("sets the cover blur, also to 0", () => {
		expect(rules({ thumbnailBlur: 0 })).toBe(":root { --ytmd-thumbnail-blur: 0px; }\n");
		expect(rules({ thumbnailBlur: "4px" })).toBe("");
	});

	it("passes the page opacity on to the thumbnail background", () => {
		expect(rules({ pageOpacity: 30 })).toContain(":root { --ytmd-page-opacity: 0.3; }");
	});

	it("ignores values that are not a percentage", () => {
		for (const menuOpacity of [-1, 101, Number.NaN, "50", "1%) } * { display: none"]) expect(rules({ menuOpacity })).toBe("");
	});
});
