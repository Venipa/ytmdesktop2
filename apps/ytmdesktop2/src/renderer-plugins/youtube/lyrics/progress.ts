import { activeWordIndex, primaryActiveLineIndex } from "./lrc";
import type { LyricLine, LyricWord } from "./types";

/** Absolute playback time keeps fills correct through pauses, seeks and overlapping cues. */
export function wordProgress(word: LyricWord, timeMs: number): number {
	if (!Number.isFinite(timeMs) || !Number.isFinite(word.timeMs) || timeMs < word.timeMs) return 0;
	if (!Number.isFinite(word.durationMs)) return 0;
	if (word.durationMs <= 0) return 1;
	return Math.min(1, (timeMs - word.timeMs) / word.durationMs);
}

/** Same key = same picture. Only the word sweep and the line bar move on every frame; the rest steps per word or line. */
export function redrawKey(lines: LyricLine[], timeMs: number, lineStyle: "highlight" | "bar" | "fill"): string {
	const index = primaryActiveLineIndex(lines, timeMs);
	const words = lines[index]?.words;
	const moving = index >= 0 && lineStyle === (words?.length ? "fill" : "bar");
	return moving ? String(timeMs) : `${index}:${words?.length ? activeWordIndex(words, timeMs) : -1}`;
}
