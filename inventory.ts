// What the inspector says of the servers a place has: pure functions over what the page read, so tests need no page.
//
// The call names repeat the naming of Pi Roam's mcp plugin (`plugins/mcp/worker.ts`, `code-mode-tools.ts`), which it
// doesn't export. Where that adds a hash (two servers or tools of one name, a name over 64 characters), the inspector
// says the name is changed instead of guessing it.

import type { ThingId } from "@earendil-works/pi-roam/v1";

/** A tool as its server lists it (`""`: no title, no description). */
export type ListedTool = { readonly name: string; readonly title: string; readonly description: string };

/** A server whose tools the page could read. */
export type ListedServer = {
	readonly id: ThingId;
	readonly name: string;
	/** `""` follows the server's name. */
	readonly alias: string;
	readonly tools: readonly ListedTool[];
};

/** One tool of one server, with what the inspector found out about it. */
export type InspectedTool = ListedTool & {
	/** Unique among the tools of a place. */
	readonly key: string;
	readonly server: ThingId;
	readonly serverName: string;
	/** The name agents call it by; `undefined`: Pi Roam adds a hash to it. */
	readonly callName: string | undefined;
	/** The other servers listing a tool of this name. */
	readonly alsoOn: readonly string[];
	readonly undescribed: boolean;
};

/** The longest server part of a call name, and the longest call name, in Pi Roam. */
const MAX_PART = 30;
const MAX_CALL_NAME = 64;

/** A server's part of its tools' call names, as Pi Roam writes it. */
export function namePart(name: string): string {
	const part = name
		.replace(/[^A-Za-z0-9]+/g, "_")
		.replace(/^_|_$/g, "")
		.slice(0, MAX_PART)
		.replace(/_$/, "");
	return part === "" ? "server" : part;
}

/** Every tool of `servers` (nearest last, as Pi Roam lists them), by name and then server. */
export function inspect(servers: readonly ListedServer[]): readonly InspectedTool[] {
	const parts = servers.map((server) => namePart(server.alias || server.name));
	// Of servers with one part, the nearest (the last) keeps it; Pi Roam hashes the others'.
	const keepsPart = new Map(parts.map((part, at) => [part, at] as const));
	const plainNames = servers.map((server, at) =>
		server.tools.map((tool) => plainCallName(parts[at] ?? "", tool.name)),
	);
	const nameUses = tally(plainNames.filter((_, at) => keepsPart.get(parts[at] ?? "") === at).flat());
	const serversByTool = new Map<string, ListedServer[]>();
	for (const server of servers) {
		for (const name of new Set(server.tools.map((tool) => tool.name))) {
			const listing = serversByTool.get(name);
			if (listing === undefined) serversByTool.set(name, [server]);
			else listing.push(server);
		}
	}
	return servers
		.flatMap((server, at) =>
			server.tools.map((tool, index): InspectedTool => {
				const plain = plainNames[at]?.[index] ?? "";
				const exact =
					keepsPart.get(parts[at] ?? "") === at && nameUses.get(plain) === 1 && plain.length <= MAX_CALL_NAME;
				return {
					...tool,
					key: `${server.id}/${index}/${tool.name}`,
					server: server.id,
					serverName: server.name,
					callName: exact ? plain : undefined,
					alsoOn: (serversByTool.get(tool.name) ?? [])
						.filter((other) => other !== server)
						.map((other) => other.name),
					undescribed: tool.description.trim() === "",
				};
			}),
		)
		.sort((a, b) => a.name.localeCompare(b.name) || a.serverName.localeCompare(b.serverName));
}

/** Whether the tool has something its server's owner may want to fix. */
export function needsAttention(tool: InspectedTool): boolean {
	return tool.undescribed || tool.alsoOn.length > 0 || tool.callName === undefined;
}

/**
 * The tools holding every word of `query` anywhere in their name, title, description, server or call name; those with
 * every word in the name or title first, else in the order given.
 */
export function search(tools: readonly InspectedTool[], query: string): readonly InspectedTool[] {
	const words = query.toLowerCase().split(/\s+/).filter(Boolean);
	if (words.length === 0) return tools;
	const holds = (text: string) => {
		const lower = text.toLowerCase();
		return words.every((word) => lower.includes(word));
	};
	const named: InspectedTool[] = [];
	const others: InspectedTool[] = [];
	for (const tool of tools) {
		if (holds(`${tool.name} ${tool.title}`)) named.push(tool);
		else if (holds([tool.name, tool.title, tool.description, tool.serverName, tool.callName ?? ""].join(" "))) {
			others.push(tool);
		}
	}
	return [...named, ...others];
}

function plainCallName(part: string, tool: string): string {
	return `mcp__${part}__${tool}`.replace(/[^A-Za-z0-9_]/g, "_");
}

function tally(values: readonly string[]): ReadonlyMap<string, number> {
	const counts = new Map<string, number>();
	for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
	return counts;
}
