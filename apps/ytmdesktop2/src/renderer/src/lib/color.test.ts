import { describe, expect, it } from "vitest";
import { hexToHsv, hsvToHex, parseHex } from "./color";

describe("color", () => {
	it("converts to hsv and back without changing the color", () => {
		for (const hex of ["#000000", "#ffffff", "#808080", "#ff0033", "#c084fc", "#22c1a4", "#1e3a8a", "#f5a524"]) {
			expect(hsvToHex(hexToHsv(hex))).toBe(hex);
		}
	});

	it("reads typed hex colors and rejects the rest", () => {
		expect(parseHex("22C1A4")).toBe("#22c1a4");
		expect(parseHex(" #f0a ")).toBe("#ff00aa");
		for (const bad of ["", "#12", "#12345", "red", "#gggggg"]) expect(parseHex(bad)).toBeNull();
	});
});
