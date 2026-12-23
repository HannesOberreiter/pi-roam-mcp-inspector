// The app on page stand-ins, with only Read on its servers: what a person has.
import assert from "node:assert/strict";
import { afterEach, it } from "node:test";
import { BACKGROUND_CONTEXT as context, type KindName } from "@earendil-works/pi-roam/v1";
import { McpServerKind, type McpStatus } from "@earendil-works/pi-roam/v1/mcp";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { type PageStandIns, pageStandIns, standIn, standInValue } from "@earendil-works/pi-roam/v1/testing/page";
import { PageView, usePageView } from "@earendil-works/pi-roam/v1/web";
import { waitFor } from "@testing-library/dom";
import { InspectorApp } from "../contract.ts";
import { messages } from "../messages.ts";
import web from "../web.tsx";

const pi = ids.workspace("pi");
const github = ids.thing("s1", McpServerKind);
const project = ids.workspace("project");
const own = ids.thing("s3", McpServerKind);
const linear = ids.thing("s2", McpServerKind);
const TOOLS = {
	[github]: [
		{ name: "create_issue", title: "Create issue", description: "Opens an issue.\nNeeds a repository." },
		{ name: "search", title: "", description: "" },
	],
	[own]: [{ name: "deploy", title: "", description: "Deploys." }],
	[linear]: [{ name: "search", title: "", description: "Searches Linear." }],
};

function Page() {
	return <PageView current page={usePageView()} />;
}

/** The first server's state, as a test sets it. */
let status: ReturnType<typeof standInValue<McpStatus>>;
let page: PageStandIns;
/** Opens the page at `address`. */
async function open(
	address = `/?app=${InspectorApp}`,
	{ empty = false, hidden = false, makes = [McpServerKind.name] as KindName[] } = {},
) {
	status = standInValue<McpStatus>({ kind: "connected" });
	page = await pageStandIns(
		{
			tree: {
				workspace: pi,
				kind: ids.kind("pi.things.pi"),
				name: "Root",
				makes,
				things: empty
					? []
					: [
							{ thing: github, kind: McpServerKind.name, name: "GitHub", ticks: ["read"] },
							{ thing: linear, kind: McpServerKind.name, name: "Linear", ticks: ["read"], hidden },
						],
				children: [
					{
						workspace: project,
						kind: ids.kind("acme.project"),
						name: "Website",
						things: [{ thing: own, kind: McpServerKind.name, name: "Own", ticks: ["read"] }],
					},
				],
			},
			serve: [
				standIn(McpServerKind, ({ thing, self }) => {
					const refuse = async (): Promise<never> => {
						throw new Error("the inspector must not call this");
					};
					return {
						transport: () => standInValue(null).watch(self),
						status: () =>
							(thing === github ? status : standInValue<McpStatus>({ kind: "connected" })).watch(self),
						tools: () => standInValue(TOOLS[thing] ?? []).watch(self),
						inputSchemas: () => standInValue({}).watch(self),
						outputSchemas: () => standInValue({}).watch(self),
						instructions: () => standInValue("").watch(self),
						signedIn: () => standInValue(false).watch(self),
						source: () => standInValue(null).watch(self),
						alias: () => standInValue(thing === linear ? "lin" : "").watch(self),
						setTransport: refuse,
						setAlias: refuse,
						reconnect: refuse,
						call: refuse,
						startSignIn: refuse,
						signIn: refuse,
						signOut: refuse,
					};
				}),
			],
			builtIns: ["things", "transcript", "mentions", "preferences"],
			facets: [{ name: "hannesoberreiter.mcp-inspector", facet: web }],
			address,
		},
		context,
	);
	page.render(<Page />);
}
afterEach(() => page.close(context));

const shown = () =>
	[...document.querySelectorAll("[data-inspector-tool]")].map((row) => row.getAttribute("data-inspector-tool"));

it("lists every server's tools and searches them", async () => {
	await open();
	await waitFor(() => assert.deepEqual(shown(), ["create_issue", "search", "search"]));
	assert.equal(document.querySelectorAll("[data-inspector-server]").length, 2);
	await page.user.type(page.screen.getByPlaceholderText("Search tools"), "linear");
	await waitFor(() => assert.deepEqual(shown(), ["search"]));
	assert.deepEqual(page.errors, []);
});

it("filters to findings and opens a tool with its call name", async () => {
	await open();
	await waitFor(() => assert.equal(shown().length, 3));
	await page.user.click(page.screen.getByRole("switch"));
	await waitFor(() => assert.deepEqual(shown(), ["search", "search"]));
	await page.user.click(page.screen.getByText("Searches Linear."));
	await page.screen.findByText("mcp__lin__search");
	await page.screen.findByText("Also listed by GitHub");
	assert.deepEqual(page.errors, []);
});

it("shows a place's own servers with those from above", async () => {
	await open(`/w/${pi}/${project}?app=${InspectorApp}`);
	await waitFor(() => assert.deepEqual(shown(), ["create_issue", "deploy", "search", "search"]));
	await page.screen.findByText("MCP servers and tools at Website");
	assert.deepEqual(page.errors, []);
});

/** A problem whose words the page has: any of the plugin's own messages. */
const PROBLEM = { message: messages.message("noTools"), details: "refused" };

it("follows a server's state and keeps showing its last tools", async () => {
	await open();
	await waitFor(() => assert.equal(shown().length, 3));
	const row = () => document.querySelector('[data-inspector-server="GitHub"]')?.textContent ?? "";
	assert.match(row(), /Connected · 2 tools/);
	status.set({ kind: "connecting", problem: null });
	await waitFor(() => assert.match(row(), /Connecting · 2 tools/));
	status.set({ kind: "signIn", problem: PROBLEM });
	await waitFor(() => assert.match(row(), /Needs sign-in · 2 tools\. No tools listed\./));
	status.set({ kind: "failed", problem: PROBLEM });
	await waitFor(() => assert.match(row(), /Failed · 2 tools\. No tools listed\./));
	assert.equal(shown().length, 3);
	assert.deepEqual(page.errors, []);
});

it("drops a server's tools when the reader loses access to it", async () => {
	await open();
	await waitFor(() => assert.equal(shown().length, 3));
	page.behavior.setTicks(github, []);
	await waitFor(() => assert.deepEqual(shown(), ["search"]));
	assert.deepEqual(page.errors, []);
});

it("leaves out hidden servers and says so", async () => {
	await open(undefined, { hidden: true });
	await waitFor(() => assert.deepEqual(shown(), ["create_issue", "search"]));
	await page.screen.findByText("1 hidden server not shown");
	assert.deepEqual(page.errors, []);
});

it("says where servers are added when there are none", async () => {
	await open(undefined, { empty: true });
	await page.screen.findByText(/^No MCP servers here/);
	assert.ok(page.screen.queryByPlaceholderText("Search tools") === null, "no search");
	assert.deepEqual(page.errors, []);
});

it("says when nothing matches", async () => {
	await open();
	await waitFor(() => assert.equal(shown().length, 3));
	await page.user.type(page.screen.getByPlaceholderText("Search tools"), "zebra");
	await page.screen.findByText("No matching tools.");
	assert.deepEqual(page.errors, []);
});

it("offers to add a server only where the reader may", async () => {
	await open();
	await page.screen.findByText("Add MCP server");
	page.behavior.setMakes(pi, []);
	await waitFor(() => assert.ok(page.screen.queryByText("Add MCP server") === null, "gone"));
	assert.deepEqual(page.errors, []);
});
