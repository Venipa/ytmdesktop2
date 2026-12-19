import { joinHexColor, splitHexColor } from "@shared/lyrics/overlay";
import type { ReactNode } from "react";
import { SettingsRow } from "@/components/settings-group";
import { ColorPicker } from "@/components/ui/color-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { useSettingsState } from "@/hooks/use-settings";

export interface SettingsColorProps {
	configKey: string;
	/** `#rrggbb` or `#rrggbbaa`. */
	defaultValue: string;
	label: string;
	hint?: ReactNode;
	disabled?: boolean;
	/** Indent under the setting it depends on. */
	nested?: boolean;
	/** Show the opacity slider (stored as the alpha byte of the same key). */
	withOpacity?: boolean;
}

/** Color picker (+ optional opacity slider) persisted as one `#rrggbb[aa]` string. */
export function SettingsColor({ configKey, defaultValue, label, hint, disabled, nested, withOpacity = true }: SettingsColorProps) {
	const [value, setValue, { isPending }] = useSettingsState<string>(configKey, defaultValue, { debounce: 50 });
	const { hex, alpha } = splitHexColor(typeof value === "string" ? value : defaultValue);
	const percent = Math.round(alpha * 100);
	const locked = disabled || isPending;

	return (
		<SettingsRow label={label} description={hint} nested={nested} disabled={locked}>
			<div className="flex items-center gap-3">
				{withOpacity ? (
					<>
						<Slider
							aria-label={`${label} opacity`}
							className="data-horizontal:w-24"
							min={0}
							max={100}
							step={1}
							disabled={locked}
							value={[percent]}
							onValueChange={(next) => setValue(joinHexColor(hex, (Array.isArray(next) ? next[0] : next) / 100))}
						/>
						<span className="w-9 text-right text-xs/4 tabular-nums text-muted-foreground">{percent}%</span>
					</>
				) : null}
				<Popover>
					<PopoverTrigger
						disabled={locked}
						aria-label={label}
						className="size-5 shrink-0 cursor-pointer rounded-full ring-offset-2 ring-offset-card inset-ring inset-ring-foreground/20 transition-[scale,box-shadow] duration-150 ease-out hover:ring-2 hover:ring-foreground/40 focus-visible:ring-2 focus-visible:ring-ring active:scale-90 data-disabled:pointer-events-none"
						style={{ backgroundColor: hex }}
					/>
					<PopoverContent align="end" sideOffset={8} className="w-56 rounded-xl p-2.5">
						<ColorPicker defaultValue={hex} onValueChange={(next) => setValue(joinHexColor(next, alpha))} />
					</PopoverContent>
				</Popover>
			</div>
		</SettingsRow>
	);
}
