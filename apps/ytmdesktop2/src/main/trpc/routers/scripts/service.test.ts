import type { App } from "electron";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ files: {} as Record<string, string>, ready: (_event: { sender: unknown }) => {} }));
vi.mock("@main/infra/devUtils", () => ({ defaultUrl: "https://music.youtube.com" }));
vi.mock("@main/ipc/serverEvents", () => ({
	serverMain: {
		on: (_event: string, handler: typeof mocks.ready) => {
			mocks.ready = handler;
		},
	},
}));
vi.mock("@main/core/baseProvider", () => ({ BaseProvider: class { logger = { warn() {}, info() {}, error() {} }; } }));
vi.mock("node:fs/promises", () => ({
	default: {
		readdir: async () => Object.keys(mocks.files).map((name) => ({ name, isFile: () => true })),
		readFile: async (path: string) => mocks.files[path.split(/[\\/]/).pop() ?? ""],
	},
}));

import ScriptsProvider from "./service";
import { hashScript } from "./source";

const source = (text: string) => `export default () => "${text}";`;
let settings: Record<string, unknown>;
let execute: ReturnType<typeof vi.fn<(code: string) => Promise<unknown>>>;
let webContents: object;
let scripts: ScriptsProvider;

/** What the page was told, like "start a.js". */
const calls = () => execute.mock.calls.map(([code]) => code.replace(/^window\.__YTMD_SCRIPTS__\?\.(start|stop)\("([^"]+)"[\s\S]*/, "$1 $2"));
const states = async () => Object.fromEntries((await scripts.sync()).map(({ file, state, error }) => [file, error ?? state]));

beforeEach(() => {
	vi.useFakeTimers();
	mocks.files = { "a.js": source("a"), "b.js": source("b") };
	settings = {
		"scripts.enabled": true,
		"scripts.files": { "a.js": { hash: hashScript(source("a")), enabled: true }, "b.js": { hash: hashScript(source("b")), enabled: true } },
	};
	execute = vi.fn(async () => ({ error: null }));
	webContents = { isDestroyed: () => false, getURL: () => "https://music.youtube.com/", mainFrame: { executeJavaScript: execute } };
	scripts = new ScriptsProvider({ getPath: () => "/documents" } as unknown as App);
	Object.assign(scripts, {
		getProvider: () => ({
			get: (key: string) => settings[key],
			set: (key: string, value: unknown) => {
				settings[key] = value;
			},
			onSettingChange() {},
		}),
	});
	Object.defineProperty(scripts, "views", { value: { youtubeView: { webContents } } });
});
afterEach(() => vi.useRealTimers());

it("starts only approved versions, and stops a file that changed", async () => {
	mocks.files["new.js"] = source("new");
	mocks.files["b.js"] = source("edited");
	expect(await states()).toEqual({ "a.js": "on", "b.js": "changed", "new.js": "new" });
	expect(calls()).toEqual(["start a.js"]);

	mocks.files["a.js"] = source("edited too");
	expect(await states()).toMatchObject({ "a.js": "changed" });
	expect(calls()).toEqual(["start a.js", "stop a.js"]);
});

it("runs nothing while scripts are not allowed, or on a page that is not YouTube Music", async () => {
	settings["scripts.enabled"] = false;
	await scripts.sync();
	settings["scripts.enabled"] = true;
	Object.assign(webContents, { getURL: () => "https://accounts.google.com/" });
	await scripts.sync();
	expect(execute).not.toHaveBeenCalled();
});

it("blames a script that hangs, still answers, and leaves the others alone", async () => {
	execute.mockImplementation(() => new Promise(() => {}));
	const list = states();
	await vi.advanceTimersByTimeAsync(5000);
	expect(await list).toEqual({ "a.js": expect.stringContaining("did not answer"), "b.js": "on" });

	await scripts.setEnabled("a.js", hashScript(source("a")), false);
	expect(await states()).toEqual({ "a.js": "off", "b.js": "on" });
	expect(calls()).toEqual(["start a.js"]);
});

it("goes on with the others when a slow page answers after all", async () => {
	let answer = (_value: unknown) => {};
	execute.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
	const list = states();
	await vi.advanceTimersByTimeAsync(5000);
	await list;
	answer({ error: null });
	await vi.advanceTimersByTimeAsync(0);
	await scripts.sync();
	expect(calls()).toEqual(["start a.js", "start b.js"]);
});

it("starts everything again when the page reloads during a start", async () => {
	let answer = (_value: unknown) => {};
	execute.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));
	scripts.AfterInit();
	await vi.advanceTimersByTimeAsync(0);
	mocks.ready({ sender: webContents });
	answer({ error: null });
	await scripts.sync();
	expect(calls()).toEqual(["start a.js", "start b.js", "start a.js", "start b.js"]);
});
