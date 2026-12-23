// A tiny MCP server over stdio for the browser test: it lists the tools of the set its argument names.
import { createInterface } from "node:readline";

const SETS = {
	code: [
		{ name: "create_issue", description: "Opens an issue in a repository." },
		{ name: "list_pull_requests", description: "Lists a repository's pull requests." },
		{ name: "merge" },
		{ name: "search", description: "Searches code, commits and repositories." },
	],
	tracker: [
		{ name: "search", description: "Searches projects and teams." },
		{
			name: "search_issues",
			description: "Finds issues by text, state or assignee.\nReturns at most 50 issues, the newest first.",
		},
		{ name: "update_issue", description: "Changes an issue's title, state or assignee." },
	],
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
