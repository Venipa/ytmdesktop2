import { Logger } from "@shared/utils/console";
import { createHashHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import "non.geist";
import { StrictMode, Suspense } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { SpinnerPage } from "@/components/ui/spinner";
import { waitForFirstData } from "@/lib/page-ready";
import { routeTree } from "./routeTree.gen";
import "./styles/globals.css";

if (import.meta.env.PROD) Logger.enableProductionMode();

const history = createHashHistory();
const router = createRouter({
	routeTree,
	history,
	defaultPreload: false,
	// Page chunks are local and load in a few ms. Showing the spinner at once makes React hold the real page back
	// for 300 ms (its Suspense throttle), so only fall back to it when a page is really slow.
	defaultPendingMs: 150,
	defaultPendingMinMs: 0,
	defaultPendingComponent: SpinnerPage,
});

declare module "@tanstack/react-router" {
	interface Register {
		router: typeof router;
	}
}

const rootEl = document.getElementById("app");
if (!rootEl) throw new Error("#app root missing");

async function start(root: HTMLElement) {
	// Load the first page's chunk before drawing, so the first frame is the page and not the spinner.
	await router.load().catch(() => {}); // a failed load still renders, with the router's error page
	flushSync(() =>
		createRoot(root).render(
			<StrictMode>
				<Suspense fallback={<SpinnerPage />}>
					<RouterProvider router={router} />
				</Suspense>
			</StrictMode>,
		),
	);
	await waitForFirstData();
}

window.pageReady = start(rootEl);
