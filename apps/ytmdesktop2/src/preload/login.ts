import preloadRoot from "./base";
import { createHostDetector, createIpcReporter, initializeWithDomLoaded, YOUTUBE_HOST_PREFIX } from "./utils";

// Initialize utilities
const reportLoginSuccess = createIpcReporter("g-login-success");
const isYoutubeWindow = createHostDetector(YOUTUBE_HOST_PREFIX);

// Initialize login functionality
initializeWithDomLoaded(() => {
	if (isYoutubeWindow()) reportLoginSuccess();
}, preloadRoot);
