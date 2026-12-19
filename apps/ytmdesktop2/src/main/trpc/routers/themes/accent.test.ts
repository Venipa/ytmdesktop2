import { describe, expect, it } from "vitest";
import { accentVariables } from "./accent";

describe("accentVariables", () => {
	it("uses a picked colour", () => {
		expect(accentVariables("#22C1a4")).toContain("from #22C1a4 ");
	});

	it("follows the cover for cover, missing or unsafe values", () => {
		for (const value of ["cover", undefined, "#fff; } * { display: none"]) {
			expect(accentVariables(value)).toContain("from var(--ytmd-thumbnail-accent, #fff) ");
		}
	});
});
