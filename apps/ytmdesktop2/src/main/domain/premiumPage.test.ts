import { describe, expect, it } from "vitest";
import { isPremiumPage } from "./premiumPage";

describe("isPremiumPage", () => {
	it("matches the Premium pages", () => {
		expect(isPremiumPage("https://www.youtube.com/musicpremium")).toBe(true);
		expect(isPremiumPage("https://youtube.com/premium/")).toBe(true);
		expect(isPremiumPage("https://www.youtube.com/musicpremium?ref=x")).toBe(true);
	});
	it("ignores other pages", () => {
		expect(isPremiumPage("https://music.youtube.com/")).toBe(false);
		expect(isPremiumPage("https://www.youtube.com/premium/family")).toBe(false);
		expect(isPremiumPage("https://evil.com/youtube.com/premium")).toBe(false);
		expect(isPremiumPage("not a url")).toBe(false);
	});
});
