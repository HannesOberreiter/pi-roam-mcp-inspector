// The call names against Pi Roam's own naming code, which it doesn't export: a change there must fail here.
import assert from "node:assert/strict";
import { it } from "node:test";
import type { ThingId } from "@earendil-works/pi-roam/v1";
import { createMcpToolName } from "@earendil-works/pi-roam/v1/worker";
import { inspect, namePart } from "../inventory.ts";

const NAMING = new URL("../node_modules/@earendil-works/pi-roam/plugins/mcp/code-mode-tools.ts", import.meta.url).href;
const pi: { namePart(name: string): string } = await import(NAMING);

const SERVERS = [
	"btree",
	"My  GitHub (work)",
	"a__b",
	"_x_",
	"--",
	"",
	"Größe",
	"日本",
	"x".repeat(40),
	`${"a".repeat(29)} b`,
	`${"a".repeat(30)} b`,
];
const TOOLS = ["search", "list-issues", "a.b/c", "ü", "UPPER_case", "t".repeat(30), "t".repeat(80)];

it("writes every server's part as Pi Roam does", () => {
	for (const name of SERVERS) assert.equal(namePart(name), pi.namePart(name), JSON.stringify(name));
});

it("writes a call name as Pi Roam does, or claims none", () => {
	for (const name of SERVERS) {
		for (const tool of TOOLS) {
			const [found] = inspect([
				{ id: "s" as ThingId, name, alias: "", tools: [{ name: tool, title: "", description: "" }] },
			]);
			const actual = createMcpToolName(pi.namePart(name), tool);
			const plain = `mcp__${pi.namePart(name)}__${tool}`.replace(/[^A-Za-z0-9_]/g, "_");
			assert.equal(found?.callName, actual === plain ? actual : undefined, `${name} / ${tool}`);
		}
	}
});
