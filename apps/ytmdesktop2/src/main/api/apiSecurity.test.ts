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

describe("isAllowedOrigin", () => {
	const port = 13091;

	it("allows requests without an Origin header (non-browser clients)", () => {
		expect(isAllowedOrigin(undefined, DEFAULT_API_HOST, port)).toBe(true);
		expect(isAllowedOrigin(null, DEFAULT_API_HOST, port)).toBe(true);
	});

	it("allows same-machine origins", () => {
		expect(isAllowedOrigin(`http://127.0.0.1:${port}`, DEFAULT_API_HOST, port)).toBe(true);
		expect(isAllowedOrigin(`http://localhost:${port}`, DEFAULT_API_HOST, port)).toBe(true);
	});

	it("blocks cross-origin browser requests", () => {
		expect(isAllowedOrigin("http://evil.example", DEFAULT_API_HOST, port)).toBe(false);
		expect(isAllowedOrigin(`http://127.0.0.1:9999`, DEFAULT_API_HOST, port)).toBe(false);
		expect(isAllowedOrigin("file:///tmp/poc.html", DEFAULT_API_HOST, port)).toBe(false);
		expect(isAllowedOrigin("not a url", DEFAULT_API_HOST, port)).toBe(false);
	});

	it("honours a custom LAN bind host", () => {
		expect(isAllowedOrigin(`http://192.168.1.10:${port}`, "192.168.1.10", port)).toBe(true);
		expect(isAllowedOrigin("http://evil.example", "192.168.1.10", port)).toBe(false);
	});
});

describe("isAllowedHost", () => {
	const port = 13091;

	it("skips enforcement on wildcard binds", () => {
		expect(isAllowedHost("anything:1234", "0.0.0.0", port)).toBe(true);
		expect(isAllowedHost(undefined, "::", port)).toBe(true);
	});

	it("enforces the bind host on specific binds", () => {
		expect(isAllowedHost(`127.0.0.1:${port}`, DEFAULT_API_HOST, port)).toBe(true);
		expect(isAllowedHost(`localhost:${port}`, DEFAULT_API_HOST, port)).toBe(true);
		expect(isAllowedHost("evil.example", DEFAULT_API_HOST, port)).toBe(false);
		expect(isAllowedHost(`192.168.1.10:${port}`, DEFAULT_API_HOST, port)).toBe(false);
	});
});

describe("isAllowedMutationContentType", () => {
	it("allows absent content type (no body)", () => {
		expect(isAllowedMutationContentType(undefined)).toBe(true);
		expect(isAllowedMutationContentType(null)).toBe(true);
	});

	it("allows application/json variants", () => {
		expect(isAllowedMutationContentType("application/json")).toBe(true);
		expect(isAllowedMutationContentType("application/json; charset=utf-8")).toBe(true);
		expect(isAllowedMutationContentType("Application/JSON")).toBe(true);
	});

	it("blocks simple-request content types", () => {
		expect(isAllowedMutationContentType("text/plain")).toBe(false);
		expect(isAllowedMutationContentType("text/html")).toBe(false);
		expect(isAllowedMutationContentType("application/x-www-form-urlencoded")).toBe(false);
	});
});
