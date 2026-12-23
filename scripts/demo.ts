// Records docs/inspector.gif for the README: `npm run demo`, with CHROMIUM_BIN set and ffmpeg installed.
// It runs on the browser test's throwaway Pi with example servers, so nothing of yours is in the picture. Each frame is
// a screenshot shown for a set time, so the GIF doesn't depend on how fast the machine is.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir, userInfo } from "node:os";
import { join } from "node:path";
import { it } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { openCommandMenu, withExamplePi } from "../test/fixtures/example-pi.ts";

const OUT = fileURLToPath(new URL("../docs/inspector.gif", import.meta.url));
const TOOL = '[data-inspector-tool="search_issues"]';

it("records the demo", async () => {
	const folder = await mkdtemp(join(tmpdir(), "mcp-inspector-demo-"));
	const frames: string[] = [];
	try {
		await withExamplePi({ width: 900, height: 860 }, async ({ browser, ...page }) => {
			/** A frame of the page as it is, shown for `seconds`. */
			const shoot = async (seconds: number) => {
				// The test Pi's owner has this machine's account name: it must not end up in the README.
				const text = await browser.evaluate<string>("document.body.innerText.toLowerCase()");
				assert.ok(!text.includes(userInfo().username.toLowerCase()), "the page shows this machine's account name");
				const file = join(folder, `${frames.length}.png`);
				await browser.screenshot(file);
				frames.push(`file '${file}'\nduration ${seconds}`);
			};
			const typeSlowly = async (field: string, text: string) => {
				for (const letter of text) {
					await browser.type(field, letter);
					await shoot(0.09);
				}
			};
			/** Lets animations end: the frames should show the page at rest. */
			const rest = () => browser.wait(`document.getAnimations().every((a) => a.playState !== "running")`);

			await browser.wait(`document.querySelector("[data-home-app]").textContent.includes("Coding")`);
			await rest();
			await shoot(1);
			await openCommandMenu({ browser, ...page });
			await rest();
			await shoot(0.6);
			await typeSlowly("[data-command-menu] input", "inspect");
			await shoot(0.8);
			await browser.enter();

			await browser.wait(`document.querySelectorAll("[data-inspector-tool]").length === 7`);
			await browser.wait(
				`document.querySelector('[data-inspector-server="Internal docs"]').textContent.includes("Failed")`,
			);
			await rest();
			await shoot(2);
			await typeSlowly('input[placeholder="Search tools"]', "issue");
			await shoot(1.5);
			await browser.evaluate(`document.querySelector('${TOOL}').style.background = "rgb(0 0 0 / 8%)"`);
			await shoot(0.5);
			await browser.click(TOOL);
			await browser.wait(`document.querySelector("[data-inspector-sheet]")`);
			await rest();
			await shoot(3);
		});
		const list = join(folder, "frames.txt");
		// ffmpeg ignores the last frame's duration unless the frame is named again.
		await writeFile(list, `${frames.join("\n")}\n${frames.at(-1)?.split("\n")[0]}\n`);
		const palette = "split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none:diff_mode=rectangle";
		await promisify(execFile)("ffmpeg", [
			...["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list],
			...["-vf", palette, "-fps_mode", "vfr", "-loop", "0", OUT],
		]);
	} finally {
		await rm(folder, { recursive: true, force: true });
	}
});
