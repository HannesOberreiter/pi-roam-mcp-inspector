// The whole way in a real browser, on Pi Roam's own server with real MCP servers. Needs CHROMIUM_BIN; skipped without it.
import assert from "node:assert/strict";
import { it } from "node:test";
import { openCommandMenu, withExamplePi } from "./fixtures/example-pi.ts";

const skip = process.env.CHROMIUM_BIN === undefined ? "CHROMIUM_BIN isn't set" : false;

it("opens from the command menu, shows real servers' tools and Pi Roam's add form", { skip }, async () => {
	await withExamplePi({ width: 1000, height: 960 }, async (page) => {
		const { browser } = page;
		await openCommandMenu(page);
		await browser.type("[data-command-menu] input", "MCP Inspector");
		await browser.wait(`document.querySelector("[data-command-menu]").textContent.includes("MCP Inspector")`);
		await browser.enter();

		await browser.wait(`document.querySelectorAll("[data-inspector-tool]").length === 7`);
		await browser.wait(
			`document.querySelector('[data-inspector-server="Internal docs"]').textContent.includes("Failed")`,
		);
		await browser.click('[data-inspector-tool="search_issues"]');
		await browser.wait(
			`document.querySelector("[data-inspector-sheet] code")?.textContent === "mcp__Issue_tracker__search_issues"`,
		);
		// Shown whole: nothing around the name cuts it.
		assert.equal(
			await browser.evaluate(`(() => {
				for (let e = document.querySelector("[data-inspector-sheet] code"); !e.matches("[data-inspector-sheet]"); e = e.parentElement)
					if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== "visible") return e.className;
				return "whole";
			})()`),
			"whole",
		);
		await browser.escape();
		await browser.wait(`document.querySelector("[data-inspector-sheet]") === null`);

		await browser.click("[data-inspector-add]");
		await browser.wait(`document.querySelector("[data-mcp-make]")`);
		assert.deepEqual(browser.errors, []);
		assert.deepEqual(page.server.errors, []);
	});
});
