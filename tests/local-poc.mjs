import { chromium } from "playwright";
import { browserArgs } from "./browser-helpers.mjs";
import { prepare } from "./warm-models.mjs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
const dir = resolve("tests/fixtures/local-ai");
const profile = await mkdtemp(resolve(tmpdir(), "lt-probe-"));
let ctx;
try {
  if (process.argv.includes("--prepare")) await prepare(profile);
  ctx = await chromium.launchPersistentContext(profile, {
    ...(await browserArgs()),
    channel: "chromium",
    args: ["--load-extension=" + dir],
  });
  const page = await ctx.newPage();
  console.log(await page.evaluate(() => navigator.userAgent));
  const match = (w) => w.url().endsWith("/worker.js");
  const sw =
    ctx.serviceWorkers().find(match) ??
    (await ctx.waitForEvent("serviceworker", {
      predicate: match,
      timeout: 6000,
    }));
  console.log(
    "worker",
    await sw.evaluate(async () => [
      typeof Translator,
      typeof LanguageDetector,
      await globalThis.LanguageDetector?.availability(),
      await globalThis.Translator?.availability({
        sourceLanguage: "en",
        targetLanguage: "th",
      }),
    ]),
  );
  console.log(
    "worker create without gesture",
    await sw.evaluate(async () => {
      try {
        const d = await LanguageDetector.create({
          signal: AbortSignal.timeout(4000),
        });
        d.destroy();
        const t = await Translator.create({
          sourceLanguage: "en",
          targetLanguage: "th",
          signal: AbortSignal.timeout(4000),
        });
        t.destroy();
        return "created";
      } catch (e) {
        return e.name;
      }
    }),
  );
  const url = new URL("probe.html", sw.url()).href;
  const read = (frame) =>
    frame.evaluate(() => JSON.parse(document.body.dataset.probe || "{}"));
  await page.goto(url);
  await page.waitForSelector("button");
  console.log("extension", await read(page));
  await page.evaluate(() => chrome.runtime.sendMessage("offscreen"));
  await page.waitForTimeout(8500);
  console.log(
    "offscreen",
    await page.evaluate(() => chrome.runtime.sendMessage("offscreen-status")),
  );
  const site = await ctx.newPage();
  await ctx.route(/^https:\/\/(lingotap|frame)\.test\//, (r) =>
    r.fulfill({
      contentType: "text/html",
      body: r.request().url().includes("frame.test")
        ? "<body>frame</body>"
        : '<body><iframe src="https://frame.test/"></iframe></body>',
    }),
  );
  await site.goto("https://lingotap.test/");
  await site.waitForSelector("button");
  for (const f of site.frames()) console.log("content", await read(f));
  for (const p of [site, page]) {
    await p.bringToFront();
    await p.locator("button").click();
    await p.waitForFunction(
      () => {
        let m = JSON.parse(document.body.dataset.probe);
        return m.error || m.stage === "done";
      },
      null,
      { timeout: 96000 },
    );
    const m = await read(p);
    console.log(
      p === site ? "content click" : "extension click",
      JSON.stringify({
        ...m,
        progress: [m.progress?.length, m.progress?.at(-1)],
      }),
    );
    if (m.thai && p === page) {
      await ctx.setOffline(true);
      console.log("offline", await p.evaluate(() => globalThis.offlineCheck()));
    }
  }
} finally {
  await ctx?.close();
  await rm(profile, { recursive: true, force: true });
}
