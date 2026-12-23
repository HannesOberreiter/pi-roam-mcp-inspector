// The page: the inspector app and its texts. The plugin has no server or worker code.

import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import {
	appView,
	type Command,
	command,
	homePath,
	LanIcon,
	navigate,
	pageHold,
	useCommand,
} from "@earendil-works/pi-roam/v1/web";
import { InspectorApp } from "./contract.ts";
import { InspectorScreen } from "./inspector.tsx";
import { messages } from "./messages.ts";
import { mcpInspectorPlugin } from "./plugin.ts";

/** Opens the inspector in Global from Cmd+K: Home shows no tile for an installed app. */
const OpenInspector: Command = {
	id: mcpInspectorPlugin.id("open"),
	title: messages.message("app"),
	searchTerms: [messages.message("search")],
	icon: LanIcon,
};

export default defineFacet((_host, self) => {
	appView(self, { id: InspectorApp, title: messages.message("app"), icon: LanIcon, component: InspectorScreen });
	command(self, OpenInspector);
	pageHold(self, OpenInspectorHold);
	self.contribute(Translations, messages.translations);
});

/** Handles the command for the page's life. */
function OpenInspectorHold() {
	useCommand(OpenInspector, () => navigate(homePath([], InspectorApp)));
	return null;
}
