import definePlugin from "@plugins/utils";
import keepPlayingRenderer from "./keep-playing.renderer";

/** Stops YouTube's "Continue watching?" prompt (#275). */
export default definePlugin(
	"keep-playing",
	{ enabled: true, displayName: "Keep playing" },
	{
		renderer: keepPlayingRenderer,
	},
);
