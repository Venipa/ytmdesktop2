import { RiHeadphoneLine } from "@remixicon/react";
import { type FormEvent, useState } from "react";
import { SettingsCheckbox } from "@/components/settings-checkbox";
import { SettingsFeature, SettingsFeatureIcon, SettingsGroup, SettingsRow } from "@/components/settings-group";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useSettingsState } from "@/hooks/use-settings";
import { trpc } from "@/lib/trpc";

const CONNECT_ERRORS = {
	invalid: "Unknown token",
	unreachable: "Can't reach ListenBrainz",
} as const;

export function ListenBrainzGroup() {
	const utils = trpc.useUtils();
	const [enabled] = useSettingsState<boolean>("listenbrainz.enabled", false);
	const [token, setToken] = useState("");
	const [error, setError] = useState<string | null>(null);
	const { data: status } = trpc.listenbrainz.status.useQuery();
	const refresh = () => utils.listenbrainz.status.invalidate();
	const connect = trpc.listenbrainz.connect.useMutation({
		onSuccess: (result) => {
			if (result !== "connected") return setError(CONNECT_ERRORS[result]);
			setToken("");
			return refresh();
		},
		// the token has characters that no ListenBrainz token has
		onError: () => setError(CONNECT_ERRORS.invalid),
	});
	const disconnect = trpc.listenbrainz.disconnect.useMutation({ onSuccess: refresh });
	const hasToken = !!status?.hasToken;
	const problem = error ?? (status?.rejected ? "Token refused. Disconnect and enter a new one." : null);

	const submit = (ev: FormEvent) => {
		ev.preventDefault();
		setError(null);
		connect.mutate(token);
	};

	return (
		<SettingsGroup
			title="ListenBrainz"
			description="Send your listens to your ListenBrainz profile."
			feature={
				<SettingsFeature
					control={
						<SettingsCheckbox
							configKey="listenbrainz.enabled"
							icon={<SettingsFeatureIcon icon={RiHeadphoneLine} active={hasToken && enabled} />}
							disabled={!hasToken}
							description="Uses the same listening rules as Last.fm."
						>
							Enable ListenBrainz
						</SettingsCheckbox>
					}
				>
					<SettingsRow
						label="User token"
						nested
						description={
							problem ? (
								<span role="alert" className="text-destructive">
									{problem}
								</span>
							) : hasToken ? (
								<span className="text-green-500">{status?.name ? `Connected as ${status.name}` : "Connected"}</span>
							) : (
								<a href="https://listenbrainz.org/settings/" target="_blank" rel="noreferrer" className="text-primary underline-offset-2 hover:underline">Get your token</a>
							)
						}
					>
						{hasToken ? (
							<Button type="button" size="sm" variant="outline" disabled={disconnect.isPending} onClick={() => disconnect.mutate()}>
								Disconnect
							</Button>
						) : (
							<form className="flex items-center gap-2" onSubmit={submit}>
								<Input
									type="password"
									autoComplete="off"
									aria-label="ListenBrainz user token"
									aria-invalid={!!error}
									className="w-44"
									value={token}
									disabled={connect.isPending}
									onChange={(ev) => setToken(ev.target.value)}
								/>
								<Button type="submit" size="sm" variant="outline" disabled={!token.trim() || connect.isPending}>
									{connect.isPending ? <Spinner size="sm" /> : "Connect"}
								</Button>
							</form>
						)}
					</SettingsRow>
				</SettingsFeature>
			}
		/>
	);
}
