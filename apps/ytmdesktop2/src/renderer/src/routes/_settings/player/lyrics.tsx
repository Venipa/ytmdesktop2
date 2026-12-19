import { RiChatQuoteLine } from "@remixicon/react";
import { DEFAULT_LYRICS_OVERLAY_SETTINGS, LYRICS_OVERLAY_FONT_SIZE, LYRICS_OVERLAY_OUTLINE_WIDTH } from "@shared/lyrics/overlay";
import { createFileRoute } from "@tanstack/react-router";
import { LyricsProvidersOrder } from "@/components/lyrics-providers-order";
import { SettingsCheckbox } from "@/components/settings-checkbox";
import { SettingsColor } from "@/components/settings-color";
import { SettingsAdvanced, SettingsFeature, SettingsFeatureIcon, SettingsGroup, SettingsGroupBody, SettingsRow } from "@/components/settings-group";
import { SettingsInput } from "@/components/settings-input";
import { SettingsSelect, type SettingsSelectOption } from "@/components/settings-select";
import { Button } from "@/components/ui/button";
import { useSettingsState } from "@/hooks/use-settings";
import { trpc } from "@/lib/trpc";

export const Route = createFileRoute("/_settings/player/lyrics")({
	component: LyricsSettingsPage,
});

const LINE_STYLE_OPTIONS: SettingsSelectOption[] = [
	{
		value: "highlight",
		label: "Highlight only",
		description: "Light the current line up. Word-synced lyrics still step word by word; no extra indicator.",
	},
	{
		value: "fill",
		label: "Text fill",
		description:
			"Word-synced lyrics: each word sweeps to white as it's sung. Songs with line timing only fall back to Highlight only.",
	},
	{
		value: "bar",
		label: "Progress bar",
		description: "Songs with line timing only: a row background advances across the line at a constant rate.",
	},
];

const OVERLAY_ALIGN_OPTIONS: SettingsSelectOption[] = [
	{ value: "center", label: "Center" },
	{ value: "left", label: "Left" },
	{ value: "right", label: "Right" },
];

const LYRICS_ADVANCED = [
	["lyrics.preferWordSync", true],
	["lyrics.showEvenIfInexact", true],
	["lyrics.showTimeCodes", false],
	["lyrics.lineBackground", true],
] as const;

const PROVIDERS_ADVANCED = [["lyrics.betterLyricsApiKey", ""]] as const;

const OVERLAY_ADVANCED = [
	["lyrics.overlay.align", DEFAULT_LYRICS_OVERLAY_SETTINGS.align],
	["lyrics.overlay.showNextLine", DEFAULT_LYRICS_OVERLAY_SETTINGS.showNextLine],
	["lyrics.overlay.textColor", DEFAULT_LYRICS_OVERLAY_SETTINGS.textColor],
	["lyrics.overlay.accentColor", DEFAULT_LYRICS_OVERLAY_SETTINGS.accentColor],
	["lyrics.overlay.nextLineColor", DEFAULT_LYRICS_OVERLAY_SETTINGS.nextLineColor],
	["lyrics.overlay.barBackground", DEFAULT_LYRICS_OVERLAY_SETTINGS.barBackground],
	["lyrics.overlay.barProgressColor", DEFAULT_LYRICS_OVERLAY_SETTINGS.barProgressColor],
	["lyrics.overlay.textOutline", DEFAULT_LYRICS_OVERLAY_SETTINGS.textOutline],
	["lyrics.overlay.outlineColor", DEFAULT_LYRICS_OVERLAY_SETTINGS.outlineColor],
	["lyrics.overlay.outlineWidth", DEFAULT_LYRICS_OVERLAY_SETTINGS.outlineWidth],
	["lyrics.overlay.textShadow", DEFAULT_LYRICS_OVERLAY_SETTINGS.textShadow],
	["lyrics.overlay.shadowColor", DEFAULT_LYRICS_OVERLAY_SETTINGS.shadowColor],
] as const;

function DesktopLyricsGroup({ lyricsEnabled }: { lyricsEnabled: boolean }) {
	const [overlayEnabled] = useSettingsState<boolean>("lyrics.overlay.enabled", DEFAULT_LYRICS_OVERLAY_SETTINGS.enabled);
	const [lineStyle] = useSettingsState<string>("lyrics.overlay.lineStyle", DEFAULT_LYRICS_OVERLAY_SETTINGS.lineStyle);
	const [showNextLine] = useSettingsState<boolean>("lyrics.overlay.showNextLine", DEFAULT_LYRICS_OVERLAY_SETTINGS.showNextLine);
	const [textOutline] = useSettingsState<boolean>("lyrics.overlay.textOutline", DEFAULT_LYRICS_OVERLAY_SETTINGS.textOutline);
	const [textShadow] = useSettingsState<boolean>("lyrics.overlay.textShadow", DEFAULT_LYRICS_OVERLAY_SETTINGS.textShadow);
	const { mutate: resetPosition } = trpc.lyrics.resetOverlayPosition.useMutation();
	const controlsDisabled = !lyricsEnabled || !overlayEnabled;

	return (
		<SettingsGroup
			title="Desktop lyrics"
			description="Shows the current line in a see-through window above all other apps."
			feature={
				<SettingsFeature
					control={
						<SettingsCheckbox
							configKey="lyrics.overlay.enabled"
							icon={<SettingsFeatureIcon icon={RiChatQuoteLine} active={lyricsEnabled && overlayEnabled} />}
							defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.enabled}
							disabled={!lyricsEnabled}
							description="Drag it anywhere and pull its edges to resize."
						>
							Show desktop lyrics
						</SettingsCheckbox>
					}
				>
					<SettingsCheckbox
						configKey="lyrics.overlay.locked"
						defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.locked}
						disabled={controlsDisabled}
						nested
						description="Mouse and keyboard go to the app underneath."
					>
						Lock position
					</SettingsCheckbox>
					<SettingsSelect
						configKey="lyrics.overlay.lineStyle"
						defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.lineStyle}
						disabled={controlsDisabled}
						nested
						label="Highlight style"
						options={LINE_STYLE_OPTIONS}
					/>
					<SettingsInput
						configKey="lyrics.overlay.fontSize"
						type="number"
						min={LYRICS_OVERLAY_FONT_SIZE.min}
						max={LYRICS_OVERLAY_FONT_SIZE.max}
						defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.fontSize}
						disabled={controlsDisabled}
						nested
						label="Font size (px)"
					/>
					<SettingsRow label="Position" description="Move the window back to the bottom of the main screen." nested disabled={controlsDisabled}>
						<Button type="button" variant="outline" size="sm" disabled={controlsDisabled} onClick={() => resetPosition()}>
							Reset
						</Button>
					</SettingsRow>
				</SettingsFeature>
			}
		>
			<SettingsAdvanced watch={OVERLAY_ADVANCED} >
				<SettingsSelect
					configKey="lyrics.overlay.align"
					defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.align}
					disabled={controlsDisabled}
					label="Alignment"
					options={OVERLAY_ALIGN_OPTIONS}
				/>
				<SettingsCheckbox
					configKey="lyrics.overlay.showNextLine"
					defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.showNextLine}
					disabled={controlsDisabled}
					description="Smaller, under the current line."
				>
					Show next line
				</SettingsCheckbox>
				<SettingsColor
					configKey="lyrics.overlay.textColor"
					defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.textColor}
					disabled={controlsDisabled}
					withOpacity={false}
					label="Text color"
				/>
				<SettingsColor
					configKey="lyrics.overlay.accentColor"
					defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.accentColor}
					disabled={controlsDisabled}
					withOpacity={false}
					label="Sung text color"
									/>
				<SettingsColor
					configKey="lyrics.overlay.nextLineColor"
					defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.nextLineColor}
					disabled={controlsDisabled || !showNextLine}
					nested
					label="Next line color"
				/>
				<SettingsColor
					configKey="lyrics.overlay.barBackground"
					defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.barBackground}
					disabled={controlsDisabled || lineStyle !== "bar"}
					label="Progress bar background"
					hint="Only for the Progress bar style."
				/>
				<SettingsColor
					configKey="lyrics.overlay.barProgressColor"
					defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.barProgressColor}
					disabled={controlsDisabled || lineStyle !== "bar"}
					label="Progress bar fill"
					hint="Only for the Progress bar style."
				/>
				<SettingsCheckbox
					configKey="lyrics.overlay.textOutline"
					defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.textOutline}
					disabled={controlsDisabled}
					description="Keeps light text readable over bright windows."
				>
					Text outline
				</SettingsCheckbox>
				<SettingsColor
					configKey="lyrics.overlay.outlineColor"
					defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.outlineColor}
					disabled={controlsDisabled || !textOutline}
					nested
					label="Outline color"
				/>
				<SettingsInput
					configKey="lyrics.overlay.outlineWidth"
					type="number"
					step={0.5}
					min={LYRICS_OVERLAY_OUTLINE_WIDTH.min}
					max={LYRICS_OVERLAY_OUTLINE_WIDTH.max}
					defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.outlineWidth}
					disabled={controlsDisabled || !textOutline}
					nested
					label="Outline width (px)"
				/>
				<SettingsCheckbox
					configKey="lyrics.overlay.textShadow"
					defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.textShadow}
					disabled={controlsDisabled}
					description="Soft shadow under the text."
				>
					Text shadow
				</SettingsCheckbox>
				<SettingsColor
					configKey="lyrics.overlay.shadowColor"
					defaultValue={DEFAULT_LYRICS_OVERLAY_SETTINGS.shadowColor}
					disabled={controlsDisabled || !textShadow}
					nested
					label="Shadow color"
				/>
			</SettingsAdvanced>
		</SettingsGroup>
	);
}

function LyricsSettingsPage() {
	const [lyricsEnabled] = useSettingsState<boolean>("lyrics.enabled", false);

	return (
		<>
			<SettingsGroup
				title="Lyrics"
				description="Replace the YouTube Music Lyrics tab with timed lyrics. Word or syllable highlighting uses whatever the winning provider returns."
				feature={
					<SettingsFeature
						control={
							<SettingsCheckbox
								configKey="lyrics.enabled"
								icon={<SettingsFeatureIcon icon={RiChatQuoteLine} active={lyricsEnabled} />}
								description="When enabled, open the Lyrics tab in the player to see synced lines. Click a line or word to seek."
							>
								Enable lyrics
							</SettingsCheckbox>
						}
					>
						<SettingsCheckbox
							configKey="lyrics.autoOpenTab"
							nested
							defaultValue={true}
							disabled={!lyricsEnabled}
							description="Switch the player page to the Lyrics tab when lyrics for a new track are found. Once per track, so switching away by hand sticks."
						>
							Auto-open Lyrics tab
						</SettingsCheckbox>
						<SettingsSelect
							configKey="lyrics.lineStyle"
							nested
							defaultValue="fill"
							disabled={!lyricsEnabled}
							label="Highlight style"
							description="How the current line shows progress. Text fill needs word/syllable timing from the provider; line timing only says when a line starts, not how fast it's sung, so those songs get a plain highlight or the constant-rate bar."
							options={LINE_STYLE_OPTIONS}
						/>
					</SettingsFeature>
				}
			>
				<SettingsAdvanced watch={LYRICS_ADVANCED}>
					<SettingsCheckbox
						configKey="lyrics.preferWordSync"
						defaultValue={true}
						disabled={!lyricsEnabled}
						description="Keep trying later providers for word/syllable timing before settling for line-synced lyrics. A few extra requests on line-only songs."
					>
						Prefer word-synced sources
					</SettingsCheckbox>
					<SettingsCheckbox
						configKey="lyrics.showEvenIfInexact"
						defaultValue={true}
						disabled={!lyricsEnabled}
						description="For LRCLib matches, show lyrics when title/artist are close but not exact."
					>
						Allow approximate matches
					</SettingsCheckbox>
					<SettingsCheckbox configKey="lyrics.showTimeCodes" disabled={!lyricsEnabled} description="Prefix each line with its timestamp.">
						Show time codes
					</SettingsCheckbox>
					<SettingsCheckbox
						configKey="lyrics.lineBackground"
						defaultValue={true}
						disabled={!lyricsEnabled}
						description="Tint the row behind the current line. Turn off to brighten the text only. The Progress bar style still draws its bar."
					>
						Active line background
					</SettingsCheckbox>
				</SettingsAdvanced>
			</SettingsGroup>

			<DesktopLyricsGroup lyricsEnabled={lyricsEnabled} />

			<SettingsGroup
				title="Providers"
				description="Tried in order until one returns lyrics (default: Better Lyrics → Unison → LRCLib → YouTube captions). Better Lyrics and Unison can return syllable sync; LRCLib is line/plain (word sync when the entry has it); YouTube captions is line-only and uses the current video's own caption track. Toggle sources on or off and drag to reorder."
				footer="Site links open each provider's homepage or docs."
			>
				<SettingsGroupBody>
					<LyricsProvidersOrder disabled={!lyricsEnabled} />
				</SettingsGroupBody>
				<SettingsAdvanced watch={PROVIDERS_ADVANCED} summary="API key">
					<SettingsInput
						configKey="lyrics.betterLyricsApiKey"
						type="password"
						autoComplete="off"
						spellCheck={false}
						disabled={!lyricsEnabled}
						placeholder="Optional"
						label="Better Lyrics API key"
						hint={
							<>
								Sent as <code>X-API-Key</code>. Cached songs never need a key; uncached songs do, and Better Lyrics is not issuing new
								keys right now. Without one, play a song once in the Better Lyrics browser extension to cache it.
							</>
						}
					/>
				</SettingsAdvanced>
			</SettingsGroup>
		</>
	);
}
