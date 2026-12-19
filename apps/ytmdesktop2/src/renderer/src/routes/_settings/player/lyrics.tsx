import { RiChatQuoteLine } from "@remixicon/react";
import { createFileRoute } from "@tanstack/react-router";
import { LyricsProvidersOrder } from "@/components/lyrics-providers-order";
import { SettingsCheckbox } from "@/components/settings-checkbox";
import { SettingsAdvanced, SettingsFeature, SettingsFeatureIcon, SettingsGroup, SettingsGroupBody } from "@/components/settings-group";
import { SettingsInput } from "@/components/settings-input";
import { SettingsSelect, type SettingsSelectOption } from "@/components/settings-select";
import { useSettingsState } from "@/hooks/use-settings";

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

const LYRICS_ADVANCED = [
	["lyrics.preferWordSync", true],
	["lyrics.showEvenIfInexact", true],
	["lyrics.showTimeCodes", false],
	["lyrics.lineBackground", true],
] as const;

const PROVIDERS_ADVANCED = [["lyrics.betterLyricsApiKey", ""]] as const;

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
