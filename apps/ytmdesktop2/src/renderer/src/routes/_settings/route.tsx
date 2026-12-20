import {
	RiAlbumLine,
	RiArrowRightSLine,
	RiChatQuoteLine,
	RiCodeSLine,
	RiCodeSSlashLine,
	RiCommandLine,
	RiComputerLine,
	RiDashboardLine,
	RiDiscordLine,
	RiFlaskLine,
	RiGithubFill,
	RiGlobalLine,
	RiInformationLine,
	RiKey2Line,
	RiLiveLine,
	RiMusic2Line,
	RiPaletteLine,
	RiQrCodeLine,
	RiServerLine,
	RiSettings3Line,
	RiShieldKeyholeLine,
} from "@remixicon/react";
import { onAccentColor } from "@shared/theme/onAccent";
import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { type ComponentType, type CSSProperties, memo, Suspense, useEffect, useState } from "react";
import LogoIcon from "@/assets/logo.svg?react";
import { ControlBar } from "@/components/control-bar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarInset,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
	SidebarProvider,
	SidebarSeparator,
} from "@/components/ui/sidebar";
import { SpinnerPage } from "@/components/ui/spinner";
import { useSettingsState } from "@/hooks/use-settings";
import { useTrackState } from "@/hooks/use-track";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_settings")({
	component: SettingsLayout,
});

const tabs = {
	generic: { to: "/", label: "Generic", icon: RiSettings3Line },
	discord: { to: "/discord", label: "Discord", icon: RiDiscordLine },
	lastfm: { to: "/lastfm", label: "Scrobbling", icon: RiAlbumLine },
	experiments: { to: "/experiments", label: "Experiments", icon: RiFlaskLine },
	scripts: { to: "/scripts", label: "Scripts", icon: RiCodeSLine },
	about: { to: "/about", label: "About", icon: RiInformationLine },
} as const;

const playerSubs = [
	{ to: "/player/general", label: "General", icon: RiMusic2Line },
	{ to: "/player/lyrics", label: "Lyrics", icon: RiChatQuoteLine },
	{ to: "/player/shortcuts", label: "Shortcuts", icon: RiCommandLine },
] as const;

const apiCoreSubs = [
	{ to: "/api-integrations/api", label: "API", icon: RiServerLine },
	{ to: "/api-integrations/authentication", label: "Authentication", icon: RiKey2Line },
] as const;

const apiIntegrationSubs = [
	{ to: "/api-integrations/remote", label: "Remote", icon: RiQrCodeLine },
	{ to: "/api-integrations/streamdeck", label: "Stream Deck", icon: RiDashboardLine },
	{ to: "/api-integrations/obs", label: "OBS", icon: RiLiveLine },
] as const;

const appearanceSubs = [
	{ to: "/appearance/themes", label: "Themes", icon: RiCodeSSlashLine },
	{ to: "/appearance/display", label: "Display", icon: RiComputerLine },
] as const;

const socials = [
	{ href: "https://github.com/Venipa/ytmdesktop2", label: "GitHub", icon: RiGithubFill },
	{ href: "https://youtube-music.app", label: "Website", icon: RiGlobalLine },
] as const;

type SettingsTabTo =
	| (typeof tabs)[keyof typeof tabs]["to"]
	| (typeof playerSubs)[number]["to"]
	| (typeof apiCoreSubs)[number]["to"]
	| (typeof apiIntegrationSubs)[number]["to"]
	| (typeof appearanceSubs)[number]["to"];

/** Avoid Link+useRender compose — breaks first click with hash history. */
const SettingsNavItem = memo(function SettingsNavItem({
	to,
	label,
	icon: Icon,
}: {
	to: SettingsTabTo;
	label: string;
	icon: ComponentType<{ className?: string }>;
}) {
	const navigate = useNavigate();
	const isActive = useRouterState({
		select: (s) => s.location.pathname === to,
	});

	return (
		<SidebarMenuItem>
			<SidebarMenuButton
				isActive={isActive}
				onClick={() => {
					if (isActive) return;
					void navigate({ to });
				}}
			>
				<Icon />
				<span>{label}</span>
			</SidebarMenuButton>
		</SidebarMenuItem>
	);
});

const SettingsNavSubItem = memo(function SettingsNavSubItem({
	to,
	label,
	icon: Icon,
}: {
	to: SettingsTabTo;
	label: string;
	icon: ComponentType<{ className?: string }>;
}) {
	const navigate = useNavigate();
	const isActive = useRouterState({
		select: (s) => s.location.pathname === to,
	});

	return (
		<SidebarMenuSubItem>
			<SidebarMenuSubButton
				isActive={isActive}
				onClick={() => {
					if (isActive) return;
					void navigate({ to });
				}}
			>
				<Icon />
				<span>{label}</span>
			</SidebarMenuSubButton>
		</SidebarMenuSubItem>
	);
});

const PlayerNav = memo(function PlayerNav() {
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const isSectionActive = pathname.startsWith("/player");
	const [open, setOpen] = useState(isSectionActive);

	useEffect(() => {
		if (isSectionActive) setOpen(true);
	}, [isSectionActive]);

	return (
		<SidebarMenuItem>
			<Collapsible open={open} onOpenChange={setOpen} className="group/collapsible w-full">
				<CollapsibleTrigger render={<SidebarMenuButton isActive={isSectionActive} />}>
					<RiMusic2Line />
					<span>Player</span>
					<RiArrowRightSLine
						className={cn("ml-auto transition-transform duration-150 ease-out", open && "rotate-90")}
					/>
				</CollapsibleTrigger>
				<CollapsibleContent>
					<SidebarMenuSub>
						{playerSubs.map((item) => (
							<SettingsNavSubItem key={item.to} {...item} />
						))}
					</SidebarMenuSub>
				</CollapsibleContent>
			</Collapsible>
		</SidebarMenuItem>
	);
});

const ApiIntegrationsNav = memo(function ApiIntegrationsNav() {
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const isSectionActive = pathname.startsWith("/api-integrations");
	const [open, setOpen] = useState(isSectionActive);

	useEffect(() => {
		if (isSectionActive) setOpen(true);
	}, [isSectionActive]);

	return (
		<SidebarMenuItem>
			<Collapsible open={open} onOpenChange={setOpen} className="group/collapsible w-full">
				<CollapsibleTrigger render={<SidebarMenuButton isActive={isSectionActive} />}>
					<RiShieldKeyholeLine />
					<span>API & Integrations</span>
					<RiArrowRightSLine
						className={cn("ml-auto transition-transform duration-150 ease-out", open && "rotate-90")}
					/>
				</CollapsibleTrigger>
				<CollapsibleContent>
					<SidebarMenuSub>
						{apiCoreSubs.map((item) => (
							<SettingsNavSubItem key={item.to} {...item} />
						))}
						<li className="px-2 pt-2 pb-0.5" aria-hidden>
							<span className="text-[10px] font-medium tracking-wide text-muted-foreground uppercase">Integrations</span>
						</li>
						{apiIntegrationSubs.map((item) => (
							<SettingsNavSubItem key={item.to} {...item} />
						))}
					</SidebarMenuSub>
				</CollapsibleContent>
			</Collapsible>
		</SidebarMenuItem>
	);
});

const AppearanceNav = memo(function AppearanceNav() {
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	const isSectionActive = pathname.startsWith("/appearance");
	const [open, setOpen] = useState(isSectionActive);

	useEffect(() => {
		if (isSectionActive) setOpen(true);
	}, [isSectionActive]);

	return (
		<SidebarMenuItem>
			<Collapsible open={open} onOpenChange={setOpen} className="group/collapsible w-full">
				<CollapsibleTrigger render={<SidebarMenuButton isActive={isSectionActive} />}>
					<RiPaletteLine />
					<span>Appearance</span>
					<RiArrowRightSLine
						className={cn("ml-auto transition-transform duration-150 ease-out", open && "rotate-90")}
					/>
				</CollapsibleTrigger>
				<CollapsibleContent>
					<SidebarMenuSub>
						{appearanceSubs.map((item) => (
							<SettingsNavSubItem key={item.to} {...item} />
						))}
					</SidebarMenuSub>
				</CollapsibleContent>
			</Collapsible>
		</SidebarMenuItem>
	);
});

/** Tints this window with the accent color from Themes (see data-accent-tint in globals.css). Its own component, because the track state updates several times a second. */
function SettingsAccent() {
	const [enabled] = useSettingsState("themes.accentEnabled", false);
	const [tint] = useSettingsState("themes.accentSettings", true);
	const [accent] = useSettingsState("themes.accent", "cover");
	const cover = useTrackState()?.accent;
	const color = enabled && tint ? (accent === "cover" ? cover : accent) : null;

	useEffect(() => {
		if (!color) return;
		// On <html>, so menus and popups outside the layout get it too.
		const { style, dataset } = document.documentElement;
		dataset.accentTint = "";
		style.setProperty("--accent", color);
		style.setProperty("--accent-foreground", onAccentColor(color));
		return () => {
			delete dataset.accentTint;
			style.removeProperty("--accent");
			style.removeProperty("--accent-foreground");
		};
	}, [color]);

	return null;
}

/** Escape closes the window, unless a popup, menu, dialog or key capture uses it first. */
function useCloseOnEscape() {
	const { mutate: closeWindow } = trpc.app.closeWindow.useMutation();

	useEffect(() => {
		let popupOpen = false;
		// Checked before the popup reacts, because it may already be gone when the event bubbles up.
		const onCapture = () => {
			popupOpen = !!document.querySelector("[data-base-ui-portal] [data-open]");
		};
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape" && !popupOpen && !event.defaultPrevented) closeWindow();
		};
		window.addEventListener("keydown", onCapture, true);
		window.addEventListener("keydown", onKeyDown);
		return () => {
			window.removeEventListener("keydown", onCapture, true);
			window.removeEventListener("keydown", onKeyDown);
		};
	}, [closeWindow]);
}

function SettingsLayout() {
	useEffect(() => {
		document.title = "YouTube Music - Settings";
	}, []);
	useCloseOnEscape();

	const pathname = useRouterState({ select: (s) => s.location.pathname });

	return (
		<div className="absolute inset-0 flex h-full flex-col overflow-hidden bg-background">
			<SettingsAccent />
			<ControlBar title="Settings" />
			<SidebarProvider className="min-h-0 flex-1" defaultOpen style={{ "--sidebar-width": "14rem" } as CSSProperties}>
				<Sidebar collapsible="none" className="border-r border-sidebar-border">
					<SidebarHeader className="gap-2 border-b border-sidebar-border p-3">
						<div className="flex items-center gap-2 px-1">
							<LogoIcon className="size-5 shrink-0" />
							<div className="flex min-w-0 flex-col">
								<span className="truncate text-xs font-medium text-sidebar-foreground">YouTube Music</span>
								<span className="truncate text-[10px] text-muted-foreground">Desktop Settings</span>
							</div>
						</div>
					</SidebarHeader>
					<SidebarContent>
						<SidebarGroup>
							<SidebarGroupLabel>Preferences</SidebarGroupLabel>
							<SidebarGroupContent>
								<SidebarMenu className="flex flex-col gap-1">
									<SettingsNavItem {...tabs.generic} />
									<PlayerNav />
									<AppearanceNav />
									<SettingsNavItem {...tabs.discord} />
									<SettingsNavItem {...tabs.lastfm} />
									<ApiIntegrationsNav />
									<SettingsNavItem {...tabs.experiments} />
									<SettingsNavItem {...tabs.scripts} />
									<SettingsNavItem {...tabs.about} />
								</SidebarMenu>
							</SidebarGroupContent>
						</SidebarGroup>
					</SidebarContent>
					<SidebarFooter className="gap-y-2 border-t border-sidebar-border py-3 px-0">
						<div className="flex flex-col gap-1 px-3 text-[10px] text-muted-foreground">
							<span>
								v{window.api.version} ({window.app.environment})
							</span>
							<span>{window.app.platform}</span>
						</div>
						<SidebarSeparator className="p-0 m-0" />
						<div className="flex items-center gap-1 px-3">
							{socials.map(({ href, label, icon: Icon }) => (
								<a
									key={href}
									href={href}
									target="_blank"
									rel="noreferrer"
									aria-label={label}
									title={label}
									className={cn(
										"inline-flex size-8 items-center justify-center rounded-md text-muted-foreground",
										"transition-colors duration-150 ease-out hover:bg-sidebar-accent hover:text-sidebar-foreground",
										"active:scale-[0.97]",
									)}
								>
									<Icon className="size-4" />
									<span className="sr-only">{label}</span>
								</a>
							))}
						</div>
					</SidebarFooter>
				</Sidebar>
				<SidebarInset className="min-h-0 overflow-hidden">
					{pathname.startsWith("/api-integrations") ? (
						<Outlet />
					) : (
						<ScrollArea className="h-full">
							<div className="mx-auto flex w-full max-w-3xl flex-col gap-6 p-6 pb-12">
								<Suspense key={pathname} fallback={<SpinnerPage />}>
									<Outlet />
								</Suspense>
							</div>
						</ScrollArea>
					)}
				</SidebarInset>
			</SidebarProvider>
		</div>
	);
}
