import fs from "node:fs/promises";
import path from "node:path";
import { type AfterInit, BaseProvider } from "@main/core/baseProvider";
import { defaultUrl } from "@main/infra/devUtils";
import { serverMain } from "@main/ipc/serverEvents";
import type { App, IpcMainEvent } from "electron";
import { type AllowedScript, buildStartCode, hashScript, readScriptHeader, type ScriptState, scriptState } from "./source";

export interface ScriptInfo {
	file: string;
	name: string;
	description: string | null;
	hash: string;
	state: ScriptState;
	/** Why the script that is switched on does not run. */
	error: string | null;
}

/** An endless loop in a script freezes the page, and then it never answers. */
const ANSWER_TIMEOUT_MS = 5000;

/** The user's own .js files for the YouTube Music page. */
export default class ScriptsProvider extends BaseProvider implements AfterInit {
	/** What the open page runs: file -> version and error. */
	private running = new Map<string, { hash: string; error: string | null }>();
	/** The page stopped answering. Nothing more is sent until it does, or until a new page opens. */
	private frozen = false;
	private syncChain: Promise<unknown> = Promise.resolve();

	constructor(private app: App) {
		super("scripts");
	}

	AfterInit() {
		// A new page starts without scripts.
		serverMain.on("scripts:ready", (ev: IpcMainEvent) => {
			if (ev.sender !== this.views.youtubeView?.webContents) return;
			// In the queue: a start that is still under way belongs to the old page.
			this.syncChain = this.syncChain.then(() => {
				this.running.clear();
				this.frozen = false;
			});
			this.syncOrLog();
		});
		this.getProvider("settings").onSettingChange("scripts.enabled", () => this.syncOrLog());
		// The page can be ready before this listens.
		this.syncOrLog();
	}

	private get folder(): string {
		return path.join(this.app.getPath("documents"), "ytmdesktop", "scripts");
	}

	private get allowed(): Record<string, AllowedScript> {
		return this.getProvider("settings").get<Record<string, AllowedScript>>("scripts.files") ?? {};
	}

	private syncOrLog(): void {
		this.sync().catch((error) => this.logger.error("Failed to update scripts", error));
	}

	/** Reads the folder, then starts and stops scripts until the page matches the switches. One at a time. */
	sync(): Promise<ScriptInfo[]> {
		const run = this.syncChain.then(() => this.syncNow());
		this.syncChain = run.catch(() => undefined);
		return run;
	}

	async setEnabled(file: string, hash: string, enabled: boolean): Promise<void> {
		this.getProvider("settings").set("scripts.files", { ...this.allowed, [file]: { hash, enabled } });
		await this.sync();
	}

	async openFolder(): Promise<void> {
		await fs.mkdir(this.folder, { recursive: true });
		await this.getProvider("app").handleOpenFile(null, this.folder);
	}

	private async readFolder(): Promise<Array<{ file: string; source: string }>> {
		const entries = await fs.readdir(this.folder, { withFileTypes: true }).catch((error: NodeJS.ErrnoException) => {
			if (error.code === "ENOENT") return [];
			throw error;
		});
		const files = entries.filter((entry) => entry.isFile() && /\.js$/i.test(entry.name)).map((entry) => entry.name);
		const sources = await Promise.all(
			files.map(async (file) => {
				try {
					return { file, source: await fs.readFile(path.join(this.folder, file), "utf8") };
				} catch (error) {
					this.logger.warn(`Could not read ${file}`, error);
					return null;
				}
			}),
		);
		return sources.filter((script) => script !== null);
	}

	private async syncNow(): Promise<ScriptInfo[]> {
		const scripts = (await this.readFolder()).map(({ file, source }) => ({ file, source, hash: hashScript(source) }));
		const { allowed } = this;
		const wanted = new Map(
			this.getProvider("settings").get("scripts.enabled", false)
				? scripts.filter(({ file, hash }) => scriptState(hash, allowed[file]) === "on").map((script) => [script.file, script])
				: [],
		);

		for (const [file, { hash }] of [...this.running]) {
			if (wanted.get(file)?.hash === hash) continue;
			if (this.frozen) break;
			try {
				await this.runInPage(`window.__YTMD_SCRIPTS__?.stop(${JSON.stringify(file)})`);
				this.running.delete(file);
			} catch (error) {
				this.logger.warn(`Could not stop ${file}`, error);
			}
		}
		for (const { file, source, hash } of wanted.values()) {
			if (!this.frozen && !this.running.has(file)) await this.start(file, source, hash);
		}

		return scripts.map(({ file, source, hash }) => {
			const header = readScriptHeader(source);
			const state = scriptState(hash, allowed[file]);
			return {
				file,
				name: header.name ?? file,
				description: header.description ?? null,
				hash,
				state,
				error: state === "on" ? (this.running.get(file)?.error ?? null) : null,
			};
		});
	}

	private async start(file: string, source: string, hash: string): Promise<void> {
		let error: string | null;
		try {
			const result = await this.runInPage(buildStartCode(file, source));
			// The page is not ready yet; "scripts:ready" comes back here.
			if (!result) return;
			error = result.error;
		} catch (reason) {
			error = reason instanceof Error ? reason.message : String(reason);
		}
		this.running.set(file, { hash, error });
		if (error) this.logger.warn(`Script ${file} failed: ${error}`);
		else this.logger.info(`Script ${file} started`);
	}

	/** Only YouTube Music has `__YTMD_SCRIPTS__`, so nothing runs on Google's sign-in pages in the same view. */
	private async runInPage(code: string): Promise<{ error: string | null } | undefined> {
		const contents = this.views.youtubeView?.webContents;
		if (!contents || contents.isDestroyed() || !contents.getURL().startsWith(defaultUrl)) return undefined;
		// Not `contents.executeJavaScript`: that one waits until the page has loaded completely, which would count against the time limit.
		const answer = contents.mainFrame.executeJavaScript(code) as Promise<{ error: string | null } | undefined>;
		let timer: NodeJS.Timeout | undefined;
		const timeout = new Promise<never>((_, reject) => {
			timer = setTimeout(() => {
				this.frozen = true;
				// Slow, not stuck: go on with the other scripts.
				const thaw = () => {
					this.frozen = false;
					this.syncOrLog();
				};
				answer.then(thaw, thaw);
				reject(new Error("The script did not answer. Switch it off, then restart the app."));
			}, ANSWER_TIMEOUT_MS);
		});
		return await Promise.race([answer, timeout]).finally(() => clearTimeout(timer));
	}
}
