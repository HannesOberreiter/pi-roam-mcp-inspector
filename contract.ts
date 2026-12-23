// The plugin's one public name: its app's id. It declares no kind and stores nothing.

import { mcpInspectorPlugin } from "./plugin.ts";

/** The inspector app (`?app=hannesoberreiter.mcp-inspector.app`). */
export const InspectorApp = mcpInspectorPlugin.view("app");
