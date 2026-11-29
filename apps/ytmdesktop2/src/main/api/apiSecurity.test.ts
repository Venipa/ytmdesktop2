import { describe, expect, it } from "vitest";
import {
	DEFAULT_API_HOST,
	isAllowedHost,
	isAllowedMutationContentType,
	isAllowedOrigin,
	isWildcardHost,
	resolveApiHost,
} from "./apiSecurity";

describe("resolveApiHost", () => {
	it("defaults to loopback for missing or invalid values", () => {
		expect(resolveApiHost(undefined)).toBe(DEFAULT_API_HOST);
		expect(resolveApiHost(null)).toBe(DEFAULT_API_HOST);
		expect(resolveApiHost(13091)).toBe(DEFAULT_API_HOST);
		expect(resolveApiHost("")).toBe(DEFAULT_API_HOST);
		expect(resolveApiHost("  ")).toBe(DEFAULT_API_HOST);
	});

	it("passes through explicit hosts", () => {
		expect(resolveApiHost("192.168.1.10")).toBe("192.168.1.10");
		expect(resolveApiHost("localhost")).toBe("localhost");
	});

	it("keeps explicit wildcard binds but warns", () => {
		expect(resolveApiHost("0.0.0.0")).toBe("0.0.0.0");
		expect(resolveApiHost("::")).toBe("::");
		expect(resolveApiHost("*")).toBe("*");
	});
});

describe("isWildcardHost", () => {
	it("detects wildcard binds", () => {
		expect(isWildcardHost("0.0.0.0")).toBe(true);
		expect(isWildcardHost("::")).toBe(true);
		expect(isWildcardHost("*")).toBe(true);
		expect(isWildcardHost("127.0.0.1")).toBe(false);
	});
});
