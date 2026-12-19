import { describe, expect, it } from "vitest";
import { logTime } from "./console";

describe("logTime", () => {
	it("pads local time to HH:mm:ss.SSS", () => {
		expect(logTime(new Date(2026, 0, 2, 3, 4, 5, 6))).toBe("03:04:05.006");
		expect(logTime(new Date(2026, 0, 2, 23, 59, 59, 999))).toBe("23:59:59.999");
	});
});
