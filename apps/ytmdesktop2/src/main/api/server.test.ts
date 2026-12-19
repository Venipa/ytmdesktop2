import { get, request } from "node:http";
import type { SettingsStore } from "@main/trpc/routers/settings/service";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { WebSocket } from "ws";
import { isThisPc } from "./apiSecurity";
import { type ApiServerHandle, startApiServer } from "./server";

let otherDevice = false;
vi.mock("./apiSecurity", async (original) => {
	const actual = await original<typeof import("./apiSecurity")>();
	return { ...actual, isThisPc: (socket: Parameters<typeof actual.isThisPc>[0]) => !otherDevice && actual.isThisPc(socket) };
});
vi.mock("@main/services/thumbnailCache", () => ({ thumbnailCache: {} }));
vi.mock("@main/api/resolveEmbedsRoot", () => ({ resolveEmbedsRoot: () => null }));

const port = 20000 + Math.floor(Math.random() * 10000);
const local = `127.0.0.1:${port}`;
let api: ApiServerHandle;

beforeAll(async () => {
	api = await startApiServer({
		config: { api: { port } } as SettingsStore,
		routes: [],
		onRequest: async () => null,
		isAuthorized: (token) => token === "good",
	});
});
afterAll(() => api.destroy());

const status = (headers: Record<string, string>, path = "/track", method = "GET") =>
	new Promise<number | undefined>((resolve, reject) => {
		request({ port, host: "127.0.0.1", path, method, headers }, (res) => resolve(res.resume().statusCode)).on("error", reject).end();
	});

const socket = (origin: string | undefined, query = "") =>
	new Promise<string>((resolve) => {
		const ws = new WebSocket(`ws://${local}/socket${query}`, { origin });
		ws.on("open", () => (ws.close(), resolve("open")));
		ws.on("error", () => resolve("blocked"));
	});

it("answers Stream Deck, scripts and its own pages without a token", async () => {
	expect(await status({})).toBe(200);
	expect(await status({ Origin: `http://${local}` })).toBe(200);
	expect(await status({ Host: `192.168.1.10:${port}`, Origin: `http://192.168.1.10:${port}` })).toBe(200);
	expect(await status({ Host: `my-pc.local:${port}` })).toBe(200);
	// Windows PowerShell 5.1 sends this type for a POST without a body
	expect(await status({ "Content-Type": "application/x-www-form-urlencoded" }, "/track/pause", "POST")).toBe(200);
	expect(await socket(undefined)).toBe("open");
	expect(await socket(`http://${local}`)).toBe("open");
});

it("blocks websites without a valid token", async () => {
	for (const Origin of ["https://evil.example", "null", "http://127.0.0.1:3000"]) {
		expect(await status({ Origin })).toBe(403);
		expect(await status({ Origin }, "/track/pause", "POST")).toBe(403);
		expect(await status({ Origin }, "/track?token=bad")).toBe(403);
		expect(await socket(Origin)).toBe("blocked");
	}
	// DNS rebinding: the website's own name points at this PC
	expect(await status({ Host: `evil.example:${port}`, Origin: `http://evil.example:${port}` })).toBe(403);
});

it("lets custom overlays in with a token", async () => {
	expect(await status({ Origin: "null" }, "/track?token=good")).toBe(200);
	expect(await status({ Origin: "null", Authorization: "Bearer good" })).toBe(200);
	expect(await status({ Origin: "null", "Access-Control-Request-Method": "POST" }, "/track/pause", "OPTIONS")).toBe(204);
	expect(await socket("null", "?token=good")).toBe("open");
});

it("tells this PC from other devices", () => {
	for (const remoteAddress of ["127.0.0.1", "::1", "::ffff:127.0.0.1", "::ffff:192.168.1.10"]) {
		expect(isThisPc({ remoteAddress, localAddress: "::ffff:192.168.1.10" })).toBe(true);
	}
	for (const remoteAddress of ["::ffff:192.168.1.50", "192.168.1.127", "fe80::1", undefined]) {
		expect(isThisPc({ remoteAddress, localAddress: "::ffff:192.168.1.10" })).toBe(false);
	}
});

it("wants a token from other devices, but lets them ask for one", async () => {
	otherDevice = true;
	try {
		expect(await status({})).toBe(401);
		expect(await status({}, "/track/pause", "POST")).toBe(401);
		expect(await status({}, "/nav/queue")).toBe(401);
		expect(await status({ Authorization: "Bearer good" })).toBe(200);
		expect(await status({}, "/auth/requestcode", "POST")).toBe(200);
		const closed = (query = "") =>
			new Promise<number>((resolve) => {
				const ws = new WebSocket(`ws://${local}/socket${query}`);
				ws.on("close", resolve).on("message", () => ws.close(1000));
			});
		expect(await closed()).toBe(1008);
		expect(await closed("?token=good")).not.toBe(1008);
	} finally {
		otherDevice = false;
	}
});

it("listens on this PC only by default", async () => {
	const { networkInterfaces } = await import("node:os");
	const lan = Object.values(networkInterfaces()).flat().find((i) => i?.family === "IPv4" && !i.internal)?.address;
	if (!lan) return;
	await expect(new Promise((resolve, reject) => get({ host: lan, port, timeout: 2000 }, resolve).on("error", reject).on("timeout", () => reject(new Error("timeout"))))).rejects.toThrow();
});
