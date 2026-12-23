// The whole way in a real browser: Pi Roam's server, two MCP servers over stdio and one nobody answers at.
// Needs CHROMIUM_BIN; skipped without it.
import assert from "node:assert/strict";
import { cp, mkdtemp, realpath, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { BACKGROUND_CONTEXT as context } from "@earendil-works/pi-roam/v1";
import { McpServerKind } from "@earendil-works/pi-roam/v1/mcp";
import { makeThing, Things } from "@earendil-works/pi-roam/v1/server";
import { openPage, owner } from "@earendil-works/pi-roam/v1/testing";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const MCP_SERVER = join(ROOT, "test/fixtures/mcp-server.mjs");
const LEFT_OUT = new Set(["node_modules", ".git", "test"]);

const skip = process.env.CHROMIUM_BIN === undefined ? "CHROMIUM_BIN isn't set" : false;

it("opens from the command menu and shows real servers' tools", { skip }, async () => {
	// Pi Roam refuses a plugin folder with its own package in node_modules.
	const plugin = await realpath(await mkdtemp(join(tmpdir(), "mcp-inspector-")));
	await cp(ROOT, plugin, {
		recursive: true,
		filter: (from) => !LEFT_OUT.has(from.slice(ROOT.length).split("/")[0] ?? ""),
	});
	const page = await openPage(
		{ plugins: [plugin], viewport: { width: 1000, height: 960, phone: false }, as: owner },
		context,
	);
	const { browser } = page;
	try {
		await page.server.host.root(async (ctx) => {
			const things = await ctx.get(Things, {});
			const workspace = await things.pi({}, ctx);
			const by = { kind: "person", person: page.as.person } as const;
			for (const [name, set] of [
				["Code host", "code"],
				["Issue tracker", "tracker"],
			] as const) {
				const transport = { kind: "stdio" as const, command: process.execPath, args: [MCP_SERVER, set] };
				await makeThing(things, McpServerKind, { workspace, name, input: { transport }, by }, ctx);
			}
			const transport = { kind: "http", url: "http://127.0.0.1:9/mcp" } as const;
			await makeThing(things, McpServerKind, { workspace, name: "Internal docs", input: { transport }, by }, ctx);
		}, context);

		await page.open("/");
		await browser.wait(`document.querySelector("[data-home-app]")`);
		// The page takes commands once its holds are mounted: press again until the menu is there.
		await browser.wait(`document.querySelector("[data-command-menu] input") !== null || (() => {
			const mac = navigator.platform.includes("Mac");
			(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", {
				key: "k", code: "KeyK", metaKey: mac, ctrlKey: !mac, bubbles: true, cancelable: true,
			}));
			return false;
		})()`);
		await browser.type("[data-command-menu] input", "MCP Inspector");
		await browser.wait(`document.querySelector("[data-command-menu]").textContent.includes("MCP Inspector")`);
		await browser.enter();

		await browser.wait(`document.querySelectorAll("[data-inspector-tool]").length === 4`);
		await browser.wait(
			`document.querySelector('[data-inspector-server="Internal docs"]').textContent.includes("Failed")`,
		);
		await browser.click('[data-inspector-tool="create_issue"]');
		await browser.wait(
			`document.querySelector("[data-inspector-sheet]")?.textContent.includes("mcp__Code_host__create_issue")`,
		);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	} finally {
		await page.close(context);
		await rm(plugin, { recursive: true, force: true });
	}
});
