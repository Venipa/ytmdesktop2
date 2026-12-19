import { RiSipLine } from "@remixicon/react";
import { type KeyboardEvent, type PointerEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { type Hsv, hexToHsv, hsvToHex, parseHex } from "@/lib/color";
import { cn } from "@/lib/utils";

/** Chromium only; missing from TypeScript's DOM types. */
type EyeDropperApi = new () => { open(): Promise<{ sRGBHex: string }> };
const EyeDropper = (globalThis as { EyeDropper?: EyeDropperApi }).EyeDropper;

const clamp = (n: number, max = 1) => Math.min(max, Math.max(0, n));

const thumbClass =
	"pointer-events-none absolute size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white ring-1 ring-black/50";
const areaClass = "relative touch-none focus-visible:ring-2 focus-visible:ring-ring";

export interface ColorPickerProps {
	/** Starting color, "#rrggbb". The picker keeps its own state after that, so a slow save can't pull the thumb back. */
	defaultValue: string;
	/** Called on every change, also while dragging. */
	onValueChange: (hex: string) => void;
	className?: string;
}

/** Saturation/brightness square, hue strip, hex field and screen pipette. Put it in a PopoverContent. */
export function ColorPicker({ defaultValue, onValueChange, className }: ColorPickerProps) {
	const [hsv, setHsv] = useState(() => hexToHsv(defaultValue));
	/** Text being typed; null shows the current color. */
	const [draft, setDraft] = useState<string | null>(null);
	const hex = hsvToHex(hsv);

	const update = (next: Hsv) => {
		setHsv(next);
		setDraft(null);
		onValueChange(hsvToHex(next));
	};

	const drag = (move: (x: number, y: number) => Hsv) => {
		const apply = (event: PointerEvent<HTMLDivElement>) => {
			const box = event.currentTarget.getBoundingClientRect();
			update(move(clamp((event.clientX - box.x) / box.width), clamp((event.clientY - box.y) / box.height)));
		};
		return {
			onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
				event.currentTarget.setPointerCapture(event.pointerId);
				apply(event);
			},
			onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
				if (event.currentTarget.hasPointerCapture(event.pointerId)) apply(event);
			},
		};
	};

	const arrows = (move: (x: number, y: number) => Hsv) => (event: KeyboardEvent) => {
		const step = event.shiftKey ? 10 : 1;
		const x = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
		const y = event.key === "ArrowUp" ? step : event.key === "ArrowDown" ? -step : 0;
		if (!x && !y) return;
		event.preventDefault();
		update(move(x, y));
	};

	return (
		<div data-slot="color-picker" className={cn("flex flex-col gap-2.5", className)}>
			<div
				role="slider"
				tabIndex={0}
				aria-label="Saturation and brightness"
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={Math.round(hsv.s * 100)}
				aria-valuetext={`Saturation ${Math.round(hsv.s * 100)}%, brightness ${Math.round(hsv.v * 100)}%`}
				className={cn(areaClass, "h-32 cursor-crosshair rounded-md")}
				style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h} 100% 50%))` }}
				{...drag((x, y) => ({ ...hsv, s: x, v: 1 - y }))}
				onKeyDown={arrows((x, y) => ({ ...hsv, s: clamp(hsv.s + x / 100), v: clamp(hsv.v + y / 100) }))}
			>
				<span className={thumbClass} style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, backgroundColor: hex }} />
			</div>
			<div
				role="slider"
				tabIndex={0}
				aria-label="Hue"
				aria-valuemin={0}
				aria-valuemax={360}
				aria-valuenow={Math.round(hsv.h)}
				className={cn(areaClass, "h-3 cursor-ew-resize rounded-full")}
				style={{ background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
				{...drag((x) => ({ ...hsv, h: x * 359.9 }))}
				onKeyDown={arrows((x, y) => ({ ...hsv, h: clamp(hsv.h + x + y, 359.9) }))}
			>
				<span className={cn(thumbClass, "top-1/2")} style={{ left: `${(hsv.h / 359.9) * 100}%`, backgroundColor: `hsl(${hsv.h} 100% 50%)` }} />
			</div>
			<div className="flex items-center gap-1.5">
				<span aria-hidden className="size-7 shrink-0 rounded-lg inset-ring inset-ring-foreground/20" style={{ backgroundColor: hex }} />
				<Input
					aria-label="Hex color"
					aria-invalid={draft !== null && !parseHex(draft)}
					spellCheck={false}
					maxLength={7}
					className="h-7 flex-1 font-mono uppercase md:text-xs"
					value={draft ?? hex}
					onChange={(event) => {
						const typed = event.target.value;
						const parsed = parseHex(typed);
						// Wait for all six digits: "#abc" may be the start of "#abcdef".
						if (parsed && typed.replace("#", "").length === 6) update(hexToHsv(parsed));
						else setDraft(typed);
					}}
					onKeyDown={(event) => {
						const parsed = event.key === "Enter" && draft !== null && parseHex(draft);
						if (parsed) update(hexToHsv(parsed));
					}}
					onBlur={() => setDraft(null)}
				/>
				{EyeDropper ? (
					<Button
						variant="outline"
						size="icon-sm"
						aria-label="Pick a color from the screen"
						title="Pick a color from the screen"
						onClick={() => {
							// Rejects when the user presses Escape.
							new EyeDropper().open().then(
								({ sRGBHex }) => update(hexToHsv(parseHex(sRGBHex) ?? hex)),
								() => undefined,
							);
						}}
					>
						<RiSipLine />
					</Button>
				) : null}
			</div>
		</div>
	);
}
