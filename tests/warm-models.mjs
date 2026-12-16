import { chromium } from "playwright";
import { browserArgs } from "./browser-helpers.mjs";

// Chrome for Testing can lack component delivery. Only use official browser
// APIs in a newly-created, disposable test profile. No model files are copied.
export async function prepare(profile, languages = ["th"]) {
  const ctx = await chromium.launchPersistentContext(profile, {
    ...(await browserArgs()),
    channel: "chrome",
  });
  try {
    const page = await ctx.newPage();
    await page.route("https://lingotap.test/", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: "<body><button>Start</button></body>",
      }),
    );
    await page.goto("https://lingotap.test/");
    await page.evaluate(() => {
      document.querySelector("button").onclick = async () => {
        const next = document.body.dataset.next;
        const targetLanguage = next === "cancel" ? "th" : next;
        const controller = new AbortController();
        const start = performance.now(),
          progress = [];
        const monitor = (m) =>
          m.addEventListener("downloadprogress", (e) => {
            progress.push(e.loaded);
            if (next === "cancel" && e.loaded < 1) controller.abort();
          });
        try {
          const model =
            targetLanguage === "detect"
              ? await LanguageDetector.create({ monitor })
              : await Translator.create({
                  sourceLanguage: "en",
                  targetLanguage,
                  monitor,
                  signal: controller.signal,
                });
          const loadMs = Math.round(performance.now() - start);
          const source = "The trail winds through the forest.";
          const sample =
            targetLanguage === "detect"
              ? (await model.detect(source))[0].detectedLanguage
              : await model.translate(source);
          model.destroy();
          document.body.dataset.result = JSON.stringify({
            targetLanguage,
            loadMs,
            events: progress.length,
            last: progress.at(-1),
            sample,
          });
        } catch (e) {
          document.body.dataset.result = JSON.stringify({
            error: e.name,
            events: progress.length,
            last: progress.at(-1),
          });
        }
      };
    });
    for (const id of [
      "detect",
      ...(process.argv.includes("--cancel") ? ["cancel"] : []),
      ...languages,
    ]) {
      await page.evaluate((id) => {
        document.body.dataset.next = id;
        delete document.body.dataset.result;
      }, id);
      await page.click("button");
      await page.waitForFunction(() => document.body.dataset.result, null, {
        timeout: 120000,
      });
      const metrics = await page.evaluate(() =>
        JSON.parse(document.body.dataset.result),
      );
      console.log("Stable", metrics);
      if (id === "cancel" && metrics.error === "AbortError") continue;
      if (metrics.error) throw Error(metrics.error);
    }
  } finally {
    await ctx.close();
  }
}
