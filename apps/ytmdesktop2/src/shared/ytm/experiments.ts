/** Settings key: YouTube experiment flags the user forces on or off. Missing = YouTube decides. */
export const EXPERIMENT_FLAGS_KEY = "experiments.flags";
/** Preload asks for the forced flags (sendSync), because they must be set before YouTube's scripts run. */
export const EXPERIMENT_FLAGS_CHANNEL = "experiments.flags";

export const PLAYER_BAR_EXPERIMENT = "music_web_enable_wiz_miniplayer";

export type ExperimentFlags = Record<string, boolean>;

export interface YoutubeExperiment {
	name: string;
	/** What YouTube chose for this account; null = not sent. */
	youtube: boolean | null;
	/** What the open page runs with. */
	active: boolean | null;
}

/** Names end up inside a script, so only plain identifiers pass. */
export function readExperimentFlags(raw: unknown): ExperimentFlags {
	if (!raw || typeof raw !== "object") return {};
	return Object.fromEntries(
		Object.entries(raw).filter((entry): entry is [string, boolean] => /^\w+$/.test(entry[0]) && typeof entry[1] === "boolean"),
	);
}

/** Page script: wraps `ytcfg.set`, so the forced flags are in place before YouTube reads them. Keeps YouTube's own values for the settings page. */
export function experimentFlagsScript(forced: ExperimentFlags): string {
	return `(() => {
  if (window.__YTMD_FLAGS__) return;
  const forced = ${JSON.stringify(forced)};
  const youtube = (window.__YTMD_FLAGS__ = {});
  const apply = (flags) => {
    if (!flags) return;
    for (const name in forced) {
      if (!(name in youtube)) youtube[name] = typeof flags[name] === "boolean" ? flags[name] : null;
      flags[name] = forced[name];
    }
  };
  let ytcfg;
  Object.defineProperty(window, "ytcfg", {
    configurable: true,
    get: () => ytcfg,
    set(next) {
      ytcfg = next;
      if (!next || typeof next.set !== "function") return;
      const set = next.set;
      next.set = function (key, value) {
        apply(key === "EXPERIMENT_FLAGS" ? value : key && key.EXPERIMENT_FLAGS);
        return set.apply(this, arguments);
      };
    },
  });
})()`;
}

/** Page script for the settings page: the on/off flags of the open page. */
export const EXPERIMENT_LIST_SCRIPT = `(() => {
  const active = window.ytcfg?.get?.("EXPERIMENT_FLAGS") ?? {};
  return { active: Object.fromEntries(Object.entries(active).filter((e) => typeof e[1] === "boolean")), youtube: { ...window.__YTMD_FLAGS__ } };
})()`;

/** Everything the page runs with, plus forced flags it does not know (yet). */
export function listExperiments(page: { active?: unknown; youtube?: unknown } | null | undefined, forced: ExperimentFlags): YoutubeExperiment[] {
	const active = readExperimentFlags(page?.active);
	const youtube = (page?.youtube ?? {}) as Record<string, boolean | null>;
	return [...new Set([PLAYER_BAR_EXPERIMENT, ...Object.keys(active), ...Object.keys(forced)])].sort().map((name) => ({
		name,
		youtube: name in youtube ? youtube[name] : (active[name] ?? null),
		active: active[name] ?? null,
	}));
}
