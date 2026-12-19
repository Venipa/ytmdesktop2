/** CSS text color for a filled area: black, or white when the fill is dark (at least 4.5:1 either way). */
export const onAccentColor = (fill: string) => `oklch(from ${fill} clamp(0, (0.565 - l) * 1000, 1) 0 0 / 1)`;
