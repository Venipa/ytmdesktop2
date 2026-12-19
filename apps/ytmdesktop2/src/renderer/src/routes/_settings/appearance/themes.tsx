import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { RiAddLine, RiAlbumLine, RiDropLine, RiImageLine, RiPaletteLine, RiResetLeftLine } from "@remixicon/react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { SettingsCheckbox } from "@/components/settings-checkbox";
import { SettingsAdvanced, SettingsFeature, SettingsFeatureIcon, SettingsGroup, SettingsRow } from "@/components/settings-group";
import { SettingsInput } from "@/components/settings-input";
import { SettingsSelect } from "@/components/settings-select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ColorPicker } from "@/components/ui/color-picker";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { useSettingsState } from "@/hooks/use-settings";
import { useTrack } from "@/hooks/use-track";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_settings/appearance/themes")({
	component: ThemesSettingsPage,
});

function ThemesSettingsPage() {
	const [enabled, , { isPending: enabledPending }] = useSettingsState("themes.enabled", false);
	const [accentEnabled] = useSettingsState("themes.accentEnabled", false);
	const [thumbnailEnabled] = useSettingsState("themes.thumbnailBackground", true);
	const [blurEnabled] = useSettingsState("themes.blur", false);
	const [selected, , { isPending: selectedPending }] = useSettingsState("themes.selected", "default");
	const [customFile, , { isPending: pathPending }] = useSettingsState("themes.customFile", "");
	const { data: themes } = trpc.themes.list.useQuery();
	const reload = trpc.themes.reload.useMutation({
		onSuccess: () => toast.success("Theme reloaded"),
		onError: (error) => toast.error("Theme not applied", { description: error.message }),
	});
	const { mutateAsync: openFile } = trpc.app.openFile.useMutation();

	const isCustom = selected === "custom";
	const themeLocked = !enabled || enabledPending;
	const themeOptions =
		themes?.map((t) => ({ value: t.id, label: t.name })) ??
		[
			{ value: "default", label: "Default" },
			{ value: "custom", label: "Custom" },
		];

	return (
		<SettingsGroup
			title="Themes"
			description="Pick a bundled theme or inject your own SCSS/CSS into YouTube Music."
			footer={
				<>
					Want YouTube's new player bar? Switch it under{" "}
					<Link to="/experiments" className="underline underline-offset-4 hover:text-foreground">
						Experiments
					</Link>
					.
				</>
			}
			feature={
				<>
					<SettingsFeature
						control={
							<SettingsCheckbox configKey="themes.enabled" icon={<SettingsFeatureIcon icon={RiPaletteLine} active={enabled} />}>
								Enable themes
							</SettingsCheckbox>
						}
					>
						<SettingsSelect
							configKey="themes.selected"
							label="Theme"
							defaultValue="default"
							nested
							disabled={themeLocked}
							options={themeOptions}
						/>
						{isCustom && !selectedPending && (
							<>
								<SettingsCheckbox
									configKey="themes.watching"
									nested
									disabled={themeLocked}
									description="Recompile and inject when the file changes on disk."
								>
									Update on changes
								</SettingsCheckbox>
								<SettingsInput
									configKey="themes.customFile"
									type="file"
									accept=".scss,.sass,.css"
									label="Custom theme file"
									nested
									disabled={themeLocked}
									hint={
										<div className="flex justify-end gap-2">
											<Button
												type="button"
												size="sm"
												variant="outline"
												disabled={themeLocked || pathPending || !customFile}
												onClick={() => {
													if (customFile) void openFile(customFile);
												}}
											>
												Open file
											</Button>
										</div>
									}
								/>
							</>
					)}
					<SettingsRow label="Reload theme" description="Recompile and inject the selected theme now." nested disabled={themeLocked}>
						<Button type="button" size="sm" variant="outline" disabled={themeLocked || pathPending || reload.isLoading} onClick={() => reload.mutate()}>
							Reload
						</Button>
					</SettingsRow>
				</SettingsFeature>
				<SettingsFeature
					control={
						<SettingsCheckbox
							configKey="themes.accentEnabled"
							icon={<SettingsFeatureIcon icon={RiDropLine} active={accentEnabled} />}
							description="Colors the player controls and the current song."
						>
							Accent color
						</SettingsCheckbox>
					}
				>
					<AccentColorRow disabled={!accentEnabled} />
					<SettingsCheckbox
						configKey="themes.accentSettings"
						defaultValue
						nested
						disabled={!accentEnabled}
						description="Use the accent color in this window too."
					>
						Tint settings window
					</SettingsCheckbox>
				</SettingsFeature>
				<SettingsFeature
					control={
						<SettingsCheckbox
							configKey="themes.thumbnailBackground"
							icon={<SettingsFeatureIcon icon={RiImageLine} active={thumbnailEnabled} />}
							description="Shows the cover behind the player page."
						>
							Thumbnail background
						</SettingsCheckbox>
					}
				>
					<SliderRow
						configKey="themes.thumbnailBlur"
						label="Blur"
						unit="px"
						min={0}
						max={60}
						step={2}
						autoValue={blurEnabled ? 16 : 0}
						nested
						disabled={!thumbnailEnabled}
					/>
				</SettingsFeature>
				</>
			}
		>
			<SettingsCheckbox configKey="themes.compact" description="Smaller player bar, queue and sidebar rows. Works with any theme.">
				Compact mode
			</SettingsCheckbox>
			<SettingsCheckbox configKey="themes.blur" description="Glass blur on player, bar, and dialogs. Turn off for better performance.">
				Enable blur
			</SettingsCheckbox>
			<SettingsCheckbox configKey="themes.titleBarCover" description="Shows the blurred cover instead of the theme color.">
				Album cover in title bar <Badge variant="secondary">Experimental</Badge>
			</SettingsCheckbox>
			<SettingsAdvanced watch={OPACITY_WATCH}>
				{OPACITY_ROWS.map((row) => (
					<SliderRow key={row.configKey} {...row} unit="%" min={30} max={100} step={5} autoValue={100} />
				))}
			</SettingsAdvanced>
		</SettingsGroup>
	);
}

const OPACITY_ROWS = [
	{ configKey: "themes.pageOpacity", label: "Player page opacity" },
	{ configKey: "themes.barOpacity", label: "Player bar opacity" },
	{ configKey: "themes.menuOpacity", label: "Menu and dialog opacity" },
];
const OPACITY_WATCH = OPACITY_ROWS.map((row) => [row.configKey, null] as const);

interface SliderRowProps {
	configKey: string;
	label: string;
	unit: string;
	min: number;
	max: number;
	step: number;
	/** Where the thumb sits while the setting is on "Auto". */
	autoValue: number;
	nested?: boolean;
	disabled?: boolean;
}

/** "Auto" (null) keeps the value the theme and blur give. */
function SliderRow({ configKey, label, unit, min, max, step, autoValue, nested, disabled }: SliderRowProps) {
	const [value, setValue, { isPending }] = useSettingsState<number | null>(configKey, null, { debounce: 50 });

	return (
		<SettingsRow label={label} nested={nested} disabled={disabled || isPending}>
			<div className="flex items-center gap-3">
				<Slider
					aria-label={label}
					className="data-horizontal:w-36"
					min={min}
					max={max}
					step={step}
					disabled={disabled || isPending}
					value={[value ?? autoValue]}
					onValueChange={(next) => setValue(Array.isArray(next) ? next[0] : next)}
				/>
				<span className="w-9 text-right text-xs/4 tabular-nums text-muted-foreground">{value === null ? "Auto" : `${value}${unit}`}</span>
				<Button
					type="button"
					size="icon-sm"
					variant="ghost"
					aria-label={`Reset ${label.toLowerCase()}`}
					title="Back to Auto"
					disabled={disabled || value === null}
					onClick={() => setValue(null)}
				>
					<RiResetLeftLine />
				</Button>
			</div>
		</SettingsRow>
	);
}

const ACCENT_PRESETS = [
	{ value: "#ff0033", name: "Red" },
	{ value: "#c084fc", name: "Purple" },
	{ value: "#546fc3", name: "Blue" },
	{ value: "#22c1a4", name: "Teal" },
	{ value: "#f5a524", name: "Orange" },
	{ value: "#ffffff", name: "White" },
];

// Rings, not outlines: globals.css removes outlines app-wide.
const swatchClass =
	"relative flex size-5 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full ring-offset-2 ring-offset-card inset-ring inset-ring-foreground/20 transition-[scale,box-shadow] duration-150 ease-out hover:ring-2 hover:ring-foreground/40 active:scale-90 data-checked:ring-2 data-checked:ring-foreground data-disabled:pointer-events-none";

function AccentColorRow({ disabled }: { disabled: boolean }) {
	const [accent, setAccent, { isPending }] = useSettingsState("themes.accent", "cover", { debounce: 50 });
	const cover = useTrack()?.video?.thumbnail?.thumbnails?.[0]?.url;
	const isCustom = accent !== "cover" && !ACCENT_PRESETS.some((preset) => preset.value === accent);
	const locked = disabled || isPending;

	return (
		<SettingsRow label="Color" nested disabled={locked}>
			<div className="flex items-center gap-2">
				<RadioGroup
					aria-label="Accent color"
					value={accent}
					disabled={locked}
					onValueChange={(value) => setAccent(String(value))}
					className="flex items-center gap-2"
				>
					<Radio.Root value="cover" aria-label="Album cover" title="Album cover" className={cn(swatchClass, "bg-secondary focus-visible:ring-2 focus-visible:ring-ring")}>
						{cover ? <img src={cover} alt="" className="size-full object-cover" /> : <RiAlbumLine className="size-3" />}
					</Radio.Root>
					{ACCENT_PRESETS.map(({ value, name }) => (
						<Radio.Root
							key={value}
							value={value}
							aria-label={name}
							title={name}
							className={cn(swatchClass, "focus-visible:ring-2 focus-visible:ring-ring")}
							style={{ backgroundColor: value }}
						/>
					))}
				</RadioGroup>
				<Popover>
					<PopoverTrigger
						disabled={locked}
						aria-label="Custom color"
						title="Custom color"
						data-checked={isCustom || undefined}
						className={cn(swatchClass, "bg-secondary focus-visible:ring-2 focus-visible:ring-ring")}
						style={isCustom ? { backgroundColor: accent } : undefined}
					>
						{isCustom ? null : <RiAddLine className="size-3" />}
					</PopoverTrigger>
					<PopoverContent align="end" sideOffset={8} className="w-56 rounded-xl p-2.5">
						<ColorPicker defaultValue={accent === "cover" ? "#c084fc" : accent} onValueChange={setAccent} />
					</PopoverContent>
				</Popover>
			</div>
		</SettingsRow>
	);
}
