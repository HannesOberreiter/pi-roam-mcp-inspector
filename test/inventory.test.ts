import assert from "node:assert/strict";
import { it } from "node:test";
import type { ThingId } from "@earendil-works/pi-roam/v1";
import { inspect, type ListedServer, namePart, needsAttention, search } from "../inventory.ts";

const tool = (name: string, description = "Does it.") => ({ name, title: "", description });
const server = (name: string, tools: ListedServer["tools"], alias = ""): ListedServer => ({
	id: name as ThingId,
	name,
	alias,
	tools,
});

it("writes a server's name part as Pi Roam does", () => {
	assert.equal(namePart("My  GitHub (work)"), "My_GitHub_work");
	assert.equal(namePart("---"), "server");
	assert.equal(namePart(`${"a".repeat(29)} bcd`), "a".repeat(29));
});

it("gives the call name, from the alias when there is one", () => {
	const [first] = inspect([server("GitHub", [tool("list-issues")])]);
	assert.equal(first?.callName, "mcp__GitHub__list_issues");
	const [aliased] = inspect([server("GitHub", [tool("list")], "gh")]);
	assert.equal(aliased?.callName, "mcp__gh__list");
});

it("claims no call name where Pi Roam adds a hash", () => {
	// The nearest of two servers with one name part, the last, keeps it.
	const sameServers = inspect([server("a b", [tool("x"), tool("y")]), server("a-b", [tool("y")])]);
	assert.deepEqual(
		sameServers.map(({ name, serverName, callName }) => [name, serverName, callName]),
		[
			["x", "a b", undefined],
			["y", "a b", undefined],
			["y", "a-b", "mcp__a_b__y"],
		],
	);
	const sameTools = inspect([server("s", [tool("a-b"), tool("a_b"), tool("c")])]);
	assert.deepEqual(
		sameTools.map(({ callName }) => callName),
		[undefined, undefined, "mcp__s__c"],
	);
	// `mcp__s__` is 8 characters: 56 more are the longest that fit.
	const long = inspect([server("s", [tool("x".repeat(56)), tool("y".repeat(57))])]);
	assert.deepEqual(
		long.map(({ callName }) => callName?.length),
		[64, undefined],
	);
});

it("finds duplicates across servers and missing descriptions", () => {
	const tools = inspect([
		server("one", [tool("search"), tool("bare", " ")]),
		server("two", [tool("search"), tool("ok")]),
	]);
	assert.deepEqual(
		tools.map((found) => [found.name, found.serverName, found.alsoOn, found.undescribed, needsAttention(found)]),
		[
			["bare", "one", [], true, true],
			["ok", "two", [], false, false],
			["search", "one", ["two"], false, true],
			["search", "two", ["one"], false, true],
		],
	);
});

it("searches every word in any field, names first", () => {
	const tools = inspect([
		server("GitHub", [tool("create_issue"), tool("a_note", "Attach a note to an issue")]),
		server("Linear", [tool("find", "Look up an ISSUE")]),
	]);
	const names = (query: string) => search(tools, query).map(({ name }) => name);
	assert.deepEqual(names("issue"), ["create_issue", "a_note", "find"]);
	assert.deepEqual(names("linear issue"), ["find"]);
	assert.deepEqual(names("mcp__github__create"), ["create_issue"]);
	assert.deepEqual(names("nothing"), []);
	assert.equal(names("  ").length, 3);
});
