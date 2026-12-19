/** Off is never emitted; only used to silence Logger.level. */
export enum LogLevel {
	Off = 0,
	Error,
	Warning,
	Info,
	Debug,
}

export type LogOutput = (source: string | undefined, level: LogLevel, objects: unknown[]) => void;

const LEVEL_LABEL: Record<LogLevel, string> = {
	[LogLevel.Off]: "off",
	[LogLevel.Error]: "error",
	[LogLevel.Warning]: "warn",
	[LogLevel.Info]: "info",
	[LogLevel.Debug]: "debug",
};

export function logLevelLabel(level: LogLevel): string {
	return LEVEL_LABEL[level] ?? String(level);
}

/** Serialize log args for console/file (Errors keep stack). */
export function formatLogArgs(objects: unknown[]): string {
	return objects
		.map((item) => {
			if (item instanceof Error) return item.stack || item.message;
			if (typeof item === "string") return item;
			try {
				return JSON.stringify(item);
			} catch {
				return String(item);
			}
		})
		.join(" ");
}

/** Local time as HH:mm:ss.SSS. */
export function logTime(date: Date): string {
	return `${date.toTimeString().slice(0, 8)}.${String(date.getMilliseconds()).padStart(3, "0")}`;
}

export class Logger {
	static level = LogLevel.Debug;
	static outputs: LogOutput[] = [];

	static enableProductionMode() {
		Logger.level = LogLevel.Warning;
	}

	constructor(private source?: string) {}

	debug(...objects: unknown[]) {
		this.emit(console.debug, LogLevel.Debug, objects);
	}

	info(...objects: unknown[]) {
		this.emit(console.info, LogLevel.Info, objects);
	}

	warn(...objects: unknown[]) {
		this.emit(console.warn, LogLevel.Warning, objects);
	}

	error(...objects: unknown[]) {
		this.emit(console.error, LogLevel.Error, objects);
	}

	child(tag: string) {
		const next = this.source ? `${this.source}:${tag}` : tag;
		return new Logger(next);
	}

	private emit(func: (...args: unknown[]) => void, level: LogLevel, objects: unknown[]) {
		if (level > Logger.level) return;
		const prefix = this.source ? `${logTime(new Date())} [${this.source}]` : null;
		// A log transport must never take the app down. stdout/stderr can be a pipe whose
		// reader is gone (EPIPE, e.g. a launcher/CI step exited); without this guard the
		// throw becomes an uncaughtException — and the handler logs through the same stream.
		try {
			func(...(prefix ? [prefix, ...objects] : objects));
		} catch {
			// Intentionally swallowed: console output is best-effort.
		}
		for (const output of Logger.outputs) {
			try {
				output(this.source, level, objects);
			} catch {
				// A full disk or rotated-away file sink is not a fatal app error either.
			}
		}
	}
}

export const createLogger = (name?: string) => new Logger(name);
export const logger = createLogger("App");
