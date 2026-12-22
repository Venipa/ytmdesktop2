import { RiInboxArchiveLine, RiRocketLine } from "@remixicon/react";
import { createFileRoute } from "@tanstack/react-router";
import { SettingsCheckbox } from "@/components/settings-checkbox";
import { SettingsAdvanced, SettingsFeature, SettingsFeatureIcon, SettingsGroup } from "@/components/settings-group";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useSettingsState } from "@/hooks/use-settings";

export const Route = createFileRoute("/_settings/")({
	component: GenericSettingsPage,
});

const APPLICATION_ADVANCED = [["app.cpuTamer", true]] as const;

function GenericSettingsPage() {
	const [getStartedEnabled, setGetStartedEnabled, { isPending: getStartedPending }] = useSettingsState("app.getstarted", false);
	const [appAutostartEnabled, , { isPending: autostartPending }] = useSettingsState("app.autostart", false);
	const [closeToTray] = useSettingsState("app.minimizeTrayOverride", false);

	return (
		<>
			{getStartedEnabled && (
				<Card>
					<CardHeader>
						<CardTitle>Get Started</CardTitle>
						<CardDescription>
							Welcome to YouTube Music for Desktop. Adjust settings and personalize your experience.
						</CardDescription>
					</CardHeader>
					<CardFooter className="justify-between gap-2">
						<a href="https://youtube-music.app/" target="_blank" rel="noreferrer" className="text-xs text-primary underline-offset-4 hover:underline">
							Learn more
						</a>
						<Button variant="ghost" size="sm" disabled={getStartedPending} onClick={() => setGetStartedEnabled(false)}>
							Don't show again
						</Button>
					</CardFooter>
				</Card>
			)}

			<SettingsGroup
				title="Application"
				feature={
					<>
						<SettingsFeature
							control={
								<SettingsCheckbox
									configKey="app.autostart"
									icon={<SettingsFeatureIcon icon={RiRocketLine} active={appAutostartEnabled} />}
									description="Launch YouTube Music when you sign in."
								>
									Enable autostart
								</SettingsCheckbox>
							}
						>
							<SettingsCheckbox configKey="app.autostartMinimized" nested disabled={!appAutostartEnabled || autostartPending}>
								Start minimized
							</SettingsCheckbox>
						</SettingsFeature>
						<SettingsFeature
							control={
								<SettingsCheckbox
									configKey="app.minimizeTrayOverride"
									icon={<SettingsFeatureIcon icon={RiInboxArchiveLine} active={closeToTray} />}
									description="Close window to tray instead of quitting."
								>
									Minimize to tray on close
								</SettingsCheckbox>
							}
						>
							<SettingsCheckbox
								configKey="trayView.openOnHide"
								nested
								disabled={!closeToTray}
								description="Opens next to the tray icon and closes when the window comes back."
							>
								Show Tray View while the window is hidden
							</SettingsCheckbox>
						</SettingsFeature>
					</>
				}
			>
				<SettingsCheckbox configKey="app.disableHardwareAccel" description="Requires an app restart to apply.">
					Disable hardware acceleration
				</SettingsCheckbox>
				<SettingsAdvanced watch={APPLICATION_ADVANCED}>
					<SettingsCheckbox configKey="app.cpuTamer" description="Turn off if very long playlists are slow; requires an app restart.">
						Limit background CPU usage
					</SettingsCheckbox>
				</SettingsAdvanced>
			</SettingsGroup>

			<SettingsGroup title="Updates & privacy">
				<SettingsCheckbox configKey="app.autoupdate">Enable autoupdate</SettingsCheckbox>
				<SettingsCheckbox
					configKey="app.enableStatisticsAndErrorTracing"
					description="Allows faster bug fixing via anonymized error reports."
				>
					Allow anonymized error reporting
				</SettingsCheckbox>
			</SettingsGroup>

			<SettingsGroup
				title={
					<>
						Developer
						<Badge variant="destructive">Caution</Badge>
					</>
				}
				description="Advanced tools for debugging. Do not paste unknown scripts into the console."
			>
				<SettingsCheckbox configKey="app.enableDev" description="Enables developer tools for testing additional functionality.">
					Enable developer mode
				</SettingsCheckbox>
			</SettingsGroup>
		</>
	);
}
