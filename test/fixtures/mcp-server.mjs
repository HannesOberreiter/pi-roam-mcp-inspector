// A tiny MCP server over stdio for the browser test: it lists the tools of the set its argument names.
import { createInterface } from "node:readline";

const SETS = {
	code: [
		{ name: "create_issue", description: "Opens an issue in a repository." },
		{ name: "search", description: "Searches code." },
		{ name: "merge" },
	],
	tracker: [{ name: "search", description: "Searches issues." }],
};
const [, , set] = process.argv;
const answer = (id, result) => process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);

createInterface({ input: process.stdin }).on("line", (line) => {
	const { id, method, params } = JSON.parse(line);
	if (id === undefined) return;
	if (method === "initialize") {
		answer(id, {
			protocolVersion: params.protocolVersion,
			capabilities: { tools: {} },
			serverInfo: { name: set, version: "1.0.0" },
		});
	} else if (method === "tools/list") {
		answer(id, { tools: SETS[set].map((tool) => ({ ...tool, inputSchema: { type: "object", properties: {} } })) });
	} else answer(id, {});
});
