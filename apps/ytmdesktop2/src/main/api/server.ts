import fs from "node:fs/promises";
import path from "node:path";
import { type ServerType, serve, upgradeWebSocket } from "@hono/node-server";
import { isAllowedHost, isAllowedMutationContentType, isAllowedOrigin, resolveApiHost as resolveConfiguredHost } from "@main/api/apiSecurity";
import { resolveEmbedsRoot } from "@main/api/resolveEmbedsRoot";
import { tryServeEmbedFile } from "@main/api/serveEmbeds";
import { isDevelopment } from "@main/infra/devUtils";
import { thumbnailCache } from "@main/services/thumbnailCache";
import type { SettingsStore } from "@main/trpc/routers/settings/service";
import { isCachableThumbUrl } from "@shared/media/appThumbUrl";
import { resolveTrackThumbnailUrl } from "@shared/track/thumbnail";
import type { TrackData } from "@shared/track/trackData";
import { createLogger } from "@shared/utils/console";
import { Hono } from "hono";
import { cors } from "hono/cors";
import type { WSContext } from "hono/ws";
import { WebSocketServer } from "ws";

const log = createLogger("api-server");
const DEFAULT_API_PORT = 13091;
const MIN_PORT = 9999;
const MAX_PORT = 39999;
export type ApiRequestHandler = (name: string, data?: unknown) => Promise<unknown>;

export interface ApiServerHandle {
	port: number;
	send(name: string, ...args: unknown[]): void;
	destroy(): Promise<void>;
}
const isValidPort = (port: number): boolean => {
	return port >= MIN_PORT && port <= MAX_PORT;
};

function resolveApiPort(config: SettingsStore): number {
	const raw = config?.api?.port;
	const port = typeof raw === "number" ? raw : Number(raw);
	if (!Number.isInteger(port) || !isValidPort(port)) {
		log.warn(`invalid api.port=${String(raw)}, falling back to ${DEFAULT_API_PORT}`);
		return DEFAULT_API_PORT;
	}
	return port;
}

function resolveListenHost(config: SettingsStore): string {
	return resolveConfiguredHost(config?.api?.host);
}

function extractBearerToken(header: string | undefined): string | null {
	if (!header) return null;
	const value = header.trim();
	if (!value) return null;
	if (/^bearer\s+/i.test(value)) return value.replace(/^bearer\s+/i, "").trim() || null;
	return value;
}

/** Map known API failures to HTTP status. */
function mapApiError(err: unknown): { status: 400 | 503; message: string } | null {
	if (!err || typeof err !== "object") return null;
	const e = err as { code?: string; message?: string; name?: string };
	const message = typeof e.message === "string" && e.message.trim() ? e.message.trim() : null;
	if (!message) return null;
	if (/failed — (youtube view missing|ytm not ready)/i.test(message)) {
		return { status: 503, message };
	}
	if (e.code === "BAD_REQUEST" || e.code === "PARSE_ERROR") return { status: 400, message };
	if (e.name === "TRPCError" && e.code === "BAD_REQUEST") return { status: 400, message };
	if (/^(unsupported or invalid url|videoId or playlistId required|channelId or handle required)/i.test(message)) {
		return { status: 400, message };
	}
	if (/invalid (input|type|enum|string|url|videoId|playlistId)/i.test(message) || e.name === "ZodError") {
		return { status: 400, message };
	}
	return null;
}

/**
 * Local HTTP/WS API — Hono + @hono/node-server (bundled into main; keeps `ws` for Node upgrades).
 */
export async function startApiServer(options: {
	config: SettingsStore;
	routes: string[];
	onRequest: ApiRequestHandler;
	isAuthorized: (token: string | null) => boolean;
}): Promise<ApiServerHandle> {
	const { config, routes, onRequest, isAuthorized } = options;
	const serverPort = resolveApiPort(config);
	const serverHost = resolveListenHost(config);
	const authRequired = config?.api?.authRequired === true;
	const trackClients = new Set<WSContext>();

	const app = new Hono();

	// Cross-origin guard: browsers always send Origin on cross-origin requests (even without preflight),
	// while local non-browser clients (Stream Deck, scripts, OBS) send none. Applies to WS upgrades too,
	// which previously bypassed every origin check entirely. See issues #264/#265.
	app.use("*", async (c, next) => {
		const origin = c.req.header("Origin") ?? c.req.header("origin");
		if (!isAllowedOrigin(origin, serverHost, serverPort)) {
			log.warn(`blocked cross-origin request from ${String(origin)}`);
			return c.json({ error: "forbidden" }, 403);
		}
		if (!isAllowedHost(c.req.header("Host"), serverHost, serverPort)) {
			log.warn(`blocked request with unexpected Host ${String(c.req.header("Host"))}`);
			return c.json({ error: "forbidden" }, 403);
		}
		return next();
	});

	// Skip CORS on WS upgrade — Hono WS mutates headers and CORS can conflict
	app.use("*", async (c, next) => {
		if (c.req.header("upgrade")?.toLowerCase() === "websocket") return next();
		return cors({
			origin: (origin) => (isAllowedOrigin(origin, serverHost, serverPort) ? origin : undefined),
			allowHeaders: ["Origin", "X-Requested-With", "Content-Type", "Accept", "Authorization"],
			allowMethods: ["GET", "POST", "OPTIONS"],
		})(c, next);
	});

	// Mutation bodies must declare JSON (when present): JSON sent as text/plain is a CORS "simple request"
	// that skips preflight, enabling blind cross-origin control. See issue #264.
	app.use("/track/*", async (c, next) => {
		if (c.req.method === "POST" && !isAllowedMutationContentType(c.req.header("Content-Type"))) {
			return c.json({ error: "unsupported media type" }, 415);
		}
		return next();
	});
	app.use("/nav/*", async (c, next) => {
		if (c.req.method === "POST" && !isAllowedMutationContentType(c.req.header("Content-Type"))) {
			return c.json({ error: "unsupported media type" }, 415);
		}
		return next();
	});

	// Legacy clients (Windows PowerShell 5.1 Invoke-RestMethod) decode JSON as
	// ISO-8859-1 unless charset is explicit. See github.com/Venipa/ytmdesktop2/issues/233
	app.use("*", async (c, next) => {
		await next();
		const contentType = c.res.headers.get("Content-Type");
		if (contentType && contentType.split(";", 1)[0]?.trim().toLowerCase() === "application/json") {
			c.res.headers.set("Content-Type", "application/json; charset=utf-8");
		}
	});

	const extractRequestToken = (c: { req: { header: (name: string) => string | undefined; query: (key: string) => string | undefined } }) =>
		extractBearerToken(c.req.header("Authorization")) ?? c.req.query("token") ?? null;

	const requireAuth = async (c: any, next: () => Promise<void>) => {
		if (!authRequired) return next();
		const token = extractRequestToken(c);
		if (!isAuthorized(token)) {
			return c.json({ error: "unauthorized" }, 401);
		}
		return next();
	};

	const embedsRoot = resolveEmbedsRoot();

	app.get("/", (c) =>
		c.json({
			name: "YTMDesktop2 Api",
			channel: config?.app?.channel ?? "stable",
			player: config?.player,
			authRequired,
			routes,
			embeds: embedsRoot ? ["/embed/now-playing"] : [],
		}),
	);

	/** Public static OBS embeds (auth is on /track via ?token=). */
	app.get("/embed/now-playing", async (c) => {
		if (!embedsRoot) return c.json({ error: "embeds not built" }, 503);
		const served = await tryServeEmbedFile(c, {
			root: path.join(embedsRoot, "now-playing"),
			urlPrefix: "/embed/now-playing",
		});
		if (served) return served;
		// Trailing-less path → index.html
		const indexPath = path.join(embedsRoot, "now-playing", "index.html");
		try {
			const data = await fs.readFile(indexPath);
			return c.body(data, 200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
		} catch {
			return c.json({ error: "embeds not built" }, 503);
		}
	});

	app.get("/embed/now-playing/", async (c) => {
		if (!embedsRoot) return c.json({ error: "embeds not built" }, 503);
		try {
			const data = await fs.readFile(path.join(embedsRoot, "now-playing", "index.html"));
			return c.body(data, 200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
		} catch {
			return c.json({ error: "embeds not built" }, 503);
		}
	});

	app.get("/embed/now-playing/*", async (c) => {
		if (!embedsRoot) return c.json({ error: "embeds not built" }, 503);
		const served = await tryServeEmbedFile(c, {
			root: path.join(embedsRoot, "now-playing"),
			urlPrefix: "/embed/now-playing",
		});
		return served ?? c.json({ error: "not found" }, 404);
	});

	app.post("/auth/requestcode", async (c) => {
		try {
			const body = await c.req.json().catch(() => ({}));
			return c.json(await onRequest("api/auth/requestcode", body));
		} catch (err) {
			log.error(err);
			return c.json({ error: err instanceof Error ? err.message : "failed to request auth code" }, 400);
		}
	});

	app.post("/auth/request", async (c) => {
		try {
			const body = await c.req.json().catch(() => ({}));
			return c.json(await onRequest("api/auth/request", body));
		} catch (err) {
			log.error(err);
			return c.json({ error: err instanceof Error ? err.message : "failed to request auth token" }, 400);
		}
	});

	app.get("/track", requireAuth, async (c) => c.json((await onRequest("api/track")) ?? null));
	app.get("/track/state", requireAuth, async (c) => c.json((await onRequest("api/track/state")) ?? null));

	/**
	 * Current track art via disk thumb-cache (same path as tray `ytmd-thumb://`).
	 * Query `id` = videoId for browser cache-bust on track change.
	 */
	app.get("/track/thumbnail", requireAuth, async (c) => {
		try {
			const track = (await onRequest("api/track")) as TrackData | null;
			if (!track) return c.json({ error: "no track" }, 404);
			const remote = resolveTrackThumbnailUrl(track);
			if (!remote) return c.json({ error: "no thumbnail" }, 404);
			if (!isCachableThumbUrl(remote)) {
				// Non-CDN URL — redirect so clients still get something.
				return c.redirect(remote, 302);
			}
			const entry = await thumbnailCache.get(remote);
			const data = await fs.readFile(entry.filePath);
			const videoId = track.video?.videoId ?? "";
			return c.body(data, 200, {
				"Content-Type": entry.mime || "image/jpeg",
				"Content-Length": String(data.byteLength),
				"Cache-Control": "public, max-age=3600",
				ETag: `"${videoId || entry.filePath}"`,
			});
		} catch (err) {
			log.error("track thumbnail failed", err);
			return c.json({ error: "thumbnail unavailable" }, 502);
		}
	});

	app.post("/track/*", requireAuth, async (c) => {
		const operation = `api${c.req.path}`;
		try {
			const body = await c.req.json().catch(() => undefined);
			return c.json(await onRequest(operation, body));
		} catch (err) {
			log.error(err);
			return c.json({ error: `failed to do requested operation (${operation})` }, 500);
		}
	});

	app.post("/nav/*", requireAuth, async (c) => {
		const operation = `api${c.req.path}`;
		try {
			const body = await c.req.json().catch(() => undefined);
			return c.json(await onRequest(operation, body));
		} catch (err) {
			log.error(err);
			const mapped = mapApiError(err);
			return c.json(
				{ error: mapped ? mapped.message : `failed to do requested operation (${operation})` },
				mapped?.status ?? 500,
			);
		}
	});

	app.get("/nav/queue", requireAuth, async (c) => {
		try {
			return c.json(await onRequest("api/nav/queue/list"));
		} catch (err) {
			log.error(err);
			const mapped = mapApiError(err);
			return c.json(
				{ error: mapped ? mapped.message : "failed to do requested operation (api/nav/queue/list)" },
				mapped?.status ?? 500,
			);
		}
	});

	app.get(
		"/socket",
		upgradeWebSocket((c) => {
			const token = extractRequestToken(c);
			const allowed = !authRequired || isAuthorized(token);
			return {
				onOpen(_event, ws) {
					if (!allowed) {
						ws.close(1008, "unauthorized");
						return;
					}
					trackClients.add(ws);
					log.debug("socket open", trackClients.size);
					void (async () => {
						try {
							const track = (await onRequest("api/track")) as TrackData | null;
							if (track) {
								ws.send(JSON.stringify({ event: "track:change", data: [{ ...track }] }));
							} else {
								ws.send("null");
							}
							const state = await onRequest("api/track/state");
							if (state) {
								ws.send(JSON.stringify({ event: "track:state", data: [state] }));
							}
						} catch (err) {
							log.error("socket open track push failed", err);
						}
					})();
				},
				onClose(_event, ws) {
					trackClients.delete(ws);
				},
				onError(event) {
					if (isDevelopment) log.error("socket error", event);
				},
			};
		}),
	);

	app.get(
		"/socket/ping",
		upgradeWebSocket(() => ({
			onMessage(_event, ws) {
				ws.send("Pong!");
			},
		})),
	);

	app.notFound((c) => c.json({ error: "not found" }, 404));
	app.onError((err, c) => {
		log.error(err);
		return c.json({ error: "internal error" }, 500);
	});

	const wss = new WebSocketServer({ noServer: true });
	let server: ServerType | undefined;

	await new Promise<void>((resolve, reject) => {
		try {
			server = serve(
				{
					fetch: app.fetch,
					hostname: serverHost,
					port: serverPort,
					websocket: { server: wss },
				},
				(info) => {
					log.debug(`listening on ${serverHost}:${info.port}`);
					resolve();
				},
			);
			server.once("error", (err) => {
				log.error("api listen failed", err);
				reject(err);
			});
		} catch (err) {
			reject(err);
		}
	});

	return {
		port: serverPort,
		send(name: string, ...args: unknown[]) {
			const data = JSON.stringify({ event: name, data: [...args] });
			for (const client of trackClients) {
				try {
					client.send(data);
				} catch (err) {
					log.error("ws broadcast failed", err);
				}
			}
		},
		async destroy() {
			for (const client of [...trackClients]) {
				try {
					client.close();
				} catch {
					/* ignore */
				}
			}
			trackClients.clear();

			for (const client of wss.clients) {
				try {
					client.terminate();
				} catch {
					/* ignore */
				}
			}

			await new Promise<void>((resolve) => wss.close(() => resolve()));

			const active = server;
			server = undefined;
			if (!active) return;

			await new Promise<void>((resolve) => {
				active.close((err) => {
					if (err) log.error("failed to destroy api server", err);
					resolve();
				});
			});
			log.debug("api server destroyed");
		},
	};
}
