// A throwaway Pi Roam in a real browser with example MCP servers: what the browser test checks and the demo records.
import { cp, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { McpServerKind, type McpTransport } from "@earendil-works/pi-roam/v1/mcp";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import { type OpenedPage, openPage, owner, person } from "@earendil-works/pi-roam/v1/testing";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
/** What the plugin needs: Pi Roam refuses a plugin folder with its own package in node_modules. */
const LEFT_OUT = new Set(["node_modules", ".git", "test", "docs"]);

const example = (set: string): McpTransport => ({
	kind: "stdio",
	command: process.execPath,
	args: [join(ROOT, "test/fixtures/mcp-server.mjs"), set],
});

/** Two servers that connect, and one nobody answers at. */
const SERVERS: readonly (readonly [string, McpTransport])[] = [
	["Code host", example("code")],
	["Issue tracker", example("tracker")],
	["Internal docs", { kind: "http", url: "http://127.0.0.1:9/mcp" }],
];

/** Runs `use` on Home of a new Pi Roam with the plugin and the example servers, as a person named Demo. */
export async function withExamplePi(
	size: { readonly width: number; readonly height: number },
	use: (page: OpenedPage) => Promise<void>,
): Promise<void> {
	const plugin = await realpath(await mkdtemp(join(tmpdir(), "mcp-inspector-")));
	try {
		await cp(ROOT, plugin, {
			recursive: true,
			filter: (from) => !LEFT_OUT.has(from.slice(ROOT.length).split("/")[0] ?? ""),
		});
		const page = await openPage(
			{
				plugins: [plugin],
				viewport: { ...size, phone: false },
				as: async (server, ctx) => {
					const by = { kind: "person", person: (await owner(server, ctx)).person } as const;
					const pi = await server.host.root(async (root) => {
						const things = await root.get(Things, {});
						const workspace = await things.pi({}, root);
						for (const [name, transport] of SERVERS) {
							await makeThing(things, McpServerKind, { workspace, name, input: { transport }, by }, root);
						}
						return workspace;
					}, ctx);
					return person(server, { name: "Demo", in: [pi] }, ctx);
				},
			},
			context,
		);
		try {
			await page.open("/");
			await page.browser.wait(`document.querySelector("[data-home-app]")`);
			await use(page);
		} finally {
			await page.close(context);
		}
	} finally {
		await rm(plugin, { recursive: true, force: true });
	}
}

/** Opens the command menu, pressing its key until the page takes it. */
export async function openCommandMenu({ browser }: OpenedPage): Promise<void> {
	await browser.wait(`document.querySelector("[data-command-menu] input") !== null || (() => {
		const mac = navigator.platform.includes("Mac");
		(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", {
			key: "k", code: "KeyK", metaKey: mac, ctrlKey: !mac, bubbles: true, cancelable: true,
		}));
		return false;
	})()`);
}
