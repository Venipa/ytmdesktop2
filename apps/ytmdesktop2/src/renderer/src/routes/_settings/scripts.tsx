import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SettingsGroup, SettingsGroupBody, SettingsRow } from "@/components/settings-group";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Switch } from "@/components/ui/switch";
import { useSettingsState } from "@/hooks/use-settings";
import { trpc } from "@/lib/trpc";

export const Route = createFileRoute("/_settings/scripts")({
	component: ScriptsSettingsPage,
});

const BADGES = { new: "New", changed: "Changed", on: null, off: null } as const;

function ScriptsSettingsPage() {
	const utils = trpc.useUtils();
	const refresh = () => utils.scripts.list.invalidate();
	const [enabled, setEnabled, { isPending }] = useSettingsState("scripts.enabled", false, { onPersisted: refresh });
	const [accepted, setAccepted, { isPending: acceptedPending }] = useSettingsState("scripts.accepted", false);
	const [warning, setWarning] = useState(false);
	// Files change in the editor, so look again when the user comes back.
	const { data: scripts = [], isLoading, error } = trpc.scripts.list.useQuery(undefined, { refetchOnMount: "always", refetchOnWindowFocus: "always" });
	const setScript = trpc.scripts.setEnabled.useMutation({
		onSettled: refresh,
		onError: (reason) => toast.error("Script not switched", { description: reason.message }),
	});
	const openFolder = trpc.scripts.openFolder.useMutation({
		onError: (reason) => toast.error("Folder not opened", { description: reason.message }),
	});
	const reload = trpc.experiments.reload.useMutation({
		onError: (reason) => toast.error("YouTube Music not reloaded", { description: reason.message }),
	});

	return (
		<>
			<SettingsGroup title="Custom scripts" description="Add your own features to YouTube Music.">
				<SettingsRow label="Allow custom scripts" description="Runs your own JavaScript on the YouTube Music page.">
					<Switch
						aria-label="Allow custom scripts"
						checked={enabled}
						disabled={isPending || acceptedPending}
						onCheckedChange={(next) => (next && !accepted ? setWarning(true) : setEnabled(next))}
					/>
				</SettingsRow>
				<SettingsRow label="Something left behind?" description="Reloads YouTube Music and stops the current song.">
					<Button type="button" size="sm" variant="outline" disabled={reload.isLoading} onClick={() => reload.mutate()}>
						{reload.isLoading ? <Spinner size="sm" /> : null}
						Reload
					</Button>
				</SettingsRow>
			</SettingsGroup>
			<SettingsGroup
				title="Your scripts"
				description="Every .js file in the folder shows up here."
				action={
					<Button type="button" size="sm" variant="outline" disabled={openFolder.isLoading} onClick={() => openFolder.mutate()}>
						Open folder
					</Button>
				}
				footer={
					<>
						New here? The{" "}
						<a href="https://youtube-music.app/docs/features/scripts/" target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-foreground">
							guide
						</a>{" "}
						has an example to copy.
					</>
				}
			>
				{scripts.map(({ file, hash, name, description, state, error: failure }) => (
					<SettingsRow
						key={file}
						disabled={!enabled}
						label={
							<span className="flex min-w-0 items-center gap-2">
								<span className="truncate" title={file}>
									{name}
								</span>
								{BADGES[state] ? <Badge variant={state === "new" ? "secondary" : "outline"}>{BADGES[state]}</Badge> : null}
							</span>
						}
						description={
							failure ? (
								<span className="text-destructive">{failure}</span>
							) : state === "changed" ? (
								"Changed since you allowed it. Switch it on to run it."
							) : (
								(description ?? (name === file ? "No description." : file))
							)
						}
					>
						<Switch
							aria-label={name}
							checked={state === "on"}
							disabled={!enabled || setScript.isLoading}
							onCheckedChange={(next) => setScript.mutate({ file, hash, enabled: next })}
						/>
					</SettingsRow>
				))}
				{scripts.length ? null : (
					<SettingsGroupBody className={isLoading ? "items-center" : "text-xs/4 text-muted-foreground"}>
						{isLoading ? <Spinner /> : error ? `Folder not read: ${error.message}` : "No scripts yet. Put a .js file in the folder."}
					</SettingsGroupBody>
				)}
			</SettingsGroup>
			<ConfirmDialog
				open={warning}
				onOpenChange={setWarning}
				title="Only run scripts you trust"
				description="A script can do anything you can do on YouTube Music, with your account. It cannot change app settings."
				confirmLabel="Allow scripts"
				confirmVariant="default"
				onConfirm={() => {
					setAccepted(true);
					setEnabled(true);
				}}
			/>
		</>
	);
}
