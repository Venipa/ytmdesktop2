/** Hue 0–360, saturation and brightness 0–1. */
export type Hsv = { h: number; s: number; v: number };

/** "#rrggbb" for a hex colour typed with or without "#", short or long; null when it is not one. */
export function parseHex(input: string): string | null {
	const hex = input.trim().replace(/^#/, "").toLowerCase();
	if (/^[0-9a-f]{3}$/.test(hex)) return `#${[...hex].map((c) => c + c).join("")}`;
	return /^[0-9a-f]{6}$/.test(hex) ? `#${hex}` : null;
}

export function hexToHsv(hex: string): Hsv {
	const [r, g, b] = [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
	const v = Math.max(r, g, b);
	const d = v - Math.min(r, g, b);
	let h = 0;
	if (d) h = v === r ? (g - b) / d : v === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return { h: (h * 60 + 360) % 360, s: v ? d / v : 0, v };
}

export function hsvToHex({ h, s, v }: Hsv): string {
	const channel = (n: number) => {
		const k = (n + h / 60) % 6;
		const value = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
		return Math.round(value * 255)
			.toString(16)
			.padStart(2, "0");
	};
	return `#${channel(5)}${channel(3)}${channel(1)}`;
}
