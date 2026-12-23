// A release names its version in five files: one left behind fails here, before the merge.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { it } from "node:test";

const read = (file: string) => readFile(new URL(`../${file}`, import.meta.url), "utf8");
const { version } = JSON.parse(await read("package.json"));

it("has package.json's version in plugin.json and package-lock.json", async () => {
	const lock = JSON.parse(await read("package-lock.json"));
	assert.equal(JSON.parse(await read("plugin.json")).version, version, "plugin.json");
	assert.equal(lock.version, version, "package-lock.json");
	assert.equal(lock.packages[""].version, version, 'package-lock.json, packages[""]');
});

it("has it as the changelog's newest entry", async () => {
	assert.equal(/^## \[(.+?)\]/m.exec(await read("CHANGELOG.md"))?.[1], version, "CHANGELOG.md");
});

it("has it in the README's install command", async () => {
	const named = [...(await read("README.md")).matchAll(/pi-roam-mcp-inspector@v([\w.-]+)/g)].map((match) => match[1]);
	assert.deepEqual(named, [version], "README.md");
});
