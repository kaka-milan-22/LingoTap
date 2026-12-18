import { chromium } from "playwright";
import { mkdtemp, rm, readFile, mkdir, cp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { browserArgs, button } from "./browser-helpers.mjs";
import { prepare } from "./warm-models.mjs";

const root = await mkdtemp(join(tmpdir(), "lingotap-mv3-"));
const ext = join(root, "extension"),
  profile = join(root, "profile");
// Store captures are pinned by SHA-256 in capture.mjs. Release checks use the current build.
const version = process.env.LINGOTAP_SCREEN_ZIP && process.argv.includes("--screens")
  ? "1.1.0"
  : JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")).version;
const archive = process.env.LINGOTAP_SCREEN_ZIP || `.output/lingotap-${version}-chrome.zip`;
const install = async (zip) => {
  await rm(ext, { recursive: true, force: true });
  await mkdir(ext);
  execFileSync("unzip", ["-q", zip, "-d", ext]);
};
async function checkBookAudio(page) {
  const card = page.locator("#book article").first();
  await card.waitFor();
  assert.equal(await card.locator(":scope > p .read").count(), 1);
  assert.equal(await card.locator("blockquote .read").count(), 1);
  assert.ok((await card.locator("blockquote p").nth(1).innerText()).trim());
}
const fixture = "https://reading.example/";
const sentence = "The engineers rely on resilient systems to prevent unexpected outages.";
const html =
  '<!doctype html><meta charset="utf-8"><style>body{background:#181b20;color:#e4e4e2;margin:6% 12%;font:23px/1.7 Georgia}header{color:#abc9b4;font:600 15px system-ui;letter-spacing:.12em}h1{font:44px Georgia;margin:38px 0 18px}::selection{background:#44624e}</style><header>ENGINEERING JOURNAL / FIELD NOTES</header><h1>Keeping services online</h1><p>' +
  sentence +
  '</p><div id="shadow"></div>';
const args = await browserArgs();
let ctx;
async function open(data, paths = ext) {
  ctx = await chromium.launchPersistentContext(data, {
    ...args,
    channel: "chromium",
    viewport: { width: 1280, height: 800 },
    args: ["--load-extension=" + paths],
  });
  ctx.setDefaultTimeout(8000);
  const match = (w) => w.url().endsWith("/background.js");
  const sw =
    ctx.serviceWorkers().find(match) ??
    (await ctx.waitForEvent("serviceworker", { predicate: match }));
  await ctx.route(fixture + "**", (route) =>
    route.fulfill({ contentType: "text/html", body: html }),
  );
  const page = await ctx.newPage();
  await page.goto(new URL("options.html", sw.url()).href);
  await page.waitForSelector("#engine option, #provider option", {
    state: "attached",
  });
  return page;
}
const snap = async (page, client, pattern, timeout = 6000) => {
  const until = Date.now() + timeout;
  let text;
  do {
    const { nodes } = await client.send("Accessibility.getFullAXTree");
    text = nodes.map((n) => n.name?.value).join("|");
    if (pattern.test(text)) return text;
    await page.waitForTimeout(50);
  } while (Date.now() < until);
  throw Error("Missing " + pattern + " on synthetic page " + text.slice(-450));
};
try {
  await install(archive);
  const manifest = JSON.parse(await readFile(join(ext, "manifest.json")));
  assert.equal(manifest.version, version);
  assert.deepEqual(manifest.permissions, ["storage", "contextMenus"]);
  if (process.argv.includes("--menu")) {
    // A command-line unpacked extension can be disabled after a hot reload
    // in Chrome for Testing. Reopen the same disposable profile each cycle.
    for (let i = 0; i <= 5; i++) {
      const options = await open(profile);
      await options.waitForFunction(async () => {
        try {
          await chrome.contextMenus.update("translate", { enabled: true });
          return true;
        } catch {
          return false;
        }
      });
      if (i) assert.equal(await options.inputValue("#ui"), i % 2 ? "th" : "en");
      const manager = await ctx.newPage();
      await manager.goto("chrome://extensions/");
      const item = manager.locator("extensions-item").filter({ hasText: "LingoTap" });
      await item.waitFor({ state: "attached" });
      assert.equal(await item.locator("#errorsButton").isVisible(), false);
      if (i < 5) {
        const ui = i % 2 ? "en" : "th";
        await options.selectOption("#ui", ui);
        await options.click("#save");
        await options.waitForFunction(
          async (ui) => (await chrome.storage.local.get("config")).config?.ui === ui,
          ui,
        );
        await item.locator("#dev-reload-button").click();
        await manager.waitForTimeout(500);
      }
      await ctx.close();
    }
    console.log("PASS menu present across 5 extension reloads with profile restarts");
  } else if (process.argv.includes("--upgrade")) {
    const old = ".output/lingotap-1.0.8-chrome.zip";
    await install(old);
    const original = await open(profile);
    assert.equal(await original.evaluate(() => chrome.runtime.getManifest().version), "1.0.8");
    const seed = {
      config: {
        provider: "claude",
        base: "",
        ui: "zh-TW",
        target: "fr",
        theme: "light",
        key: "fixture-only",
        model: "fixture",
        speech: "system",
        speechKey: "",
      },
      defaultTarget: "zh-TW",
      entries: [
        {
          term: "cat",
          target: "zh-TW",
          meaning: "貓",
          source: "A cat.",
          translation: "一隻貓。",
        },
      ],
    };
    await original.evaluate((seed) => chrome.storage.local.set(seed), seed);
    await install(archive);
    // An unpacked upgrade needs an explicit reload to invalidate the cached worker.
    const control = await ctx.newPage();
    await original.evaluate(() => chrome.runtime.reload()).catch(() => {});
    await control.waitForTimeout(500);
    await ctx.close();
    for (let pass = 0; pass < 2; pass++) {
      const page = await open(profile);
      assert.equal(await page.evaluate(() => chrome.runtime.getManifest().version), version);
      assert.equal(await page.inputValue("#engine"), "cloud");
      assert.equal(await page.inputValue("#target"), "zh-CN");
      assert.deepEqual(
        await page.evaluate(() => chrome.storage.local.get(["config", "defaultTarget", "entries"])),
        { ...seed, defaultTarget: "zh-CN", config: { ...seed.config, ui: "zh" } },
      );
      await page.click("#nb");
      await checkBookAudio(page);
      await ctx.close();
    }
    console.log(
      `PASS 1.0.8 → ${version} · two restarts, provider, key, model, target override, vocabulary`,
    );
  } else if (process.argv.includes("--gemini")) {
    const options = await open(profile);
    const origin = "https://generativelanguage.googleapis.com/*";
    const permitted = () =>
      options.evaluate((origin) => chrome.permissions.contains({ origins: [origin] }), origin);
    const worker = ctx.serviceWorkers().find((w) => w.url().endsWith("/background.js"));
    // Exercise the installed extension with native host permissions. Intercept
    // only the worker transport, before entering a synthetic key.
    await worker.evaluate(() => {
      globalThis.testCalls = [];
      globalThis.fetch = async (url, init) => {
        const target = new URL(url);
        if (
          target.hostname !== "generativelanguage.googleapis.com" ||
          target.searchParams.has("key") ||
          new Headers(init.headers).get("x-goog-api-key") !== "test-only"
        )
          throw Error("wrong destination");
        globalThis.testCalls.push(target.pathname + target.search);
        if (init.method === "GET")
          return Response.json({
            models: [
              {
                name: "models/gemini-3.5-flash-lite",
                supportedGenerationMethods: ["generateContent"],
              },
              {
                name: "models/gemini-4.0-flash",
                supportedGenerationMethods: ["generateContent"],
              },
              {
                name: "models/gemini-5.0-tts",
                supportedGenerationMethods: ["generateContent"],
              },
            ],
          });
        const payload = {
          candidates: [
            {
              finishReason: "STOP",
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      translation: "测试成功",
                      sourceLanguage: "en",
                      words: [],
                    }),
                  },
                ],
              },
            },
          ],
        };
        return target.searchParams.get("alt") === "sse"
          ? new Response("data: " + JSON.stringify(payload) + "\n\n", {
              headers: { "content-type": "text/event-stream" },
            })
          : Response.json(payload);
      };
    });
    await ctx.setOffline(true);
    assert.equal(await options.inputValue("#engine"), "local");
    assert.equal(await options.locator("#provider option").count(), 11);
    assert.equal(await permitted(), false);
    await options.selectOption("#engine", "cloud");
    await options.selectOption("#provider", "gemini");
    assert.equal(await options.inputValue("#key"), "");
    assert.equal(
      await options.locator("#getKey").getAttribute("href"),
      "https://aistudio.google.com/apikey",
    );
    assert.equal(await options.inputValue("#model"), "gemini-3.5-flash-lite");
    for (const ui of ["zh", "th", "ja", "ko", "es", "it", "fr", "en"]) {
      await options.selectOption("#ui", ui);
      assert.match(await options.innerText("#geminiTerms"), /Google AI Studio/);
      assert.match(await options.innerText(".stream"), /SSE/);
    }
    assert.equal(await permitted(), false);
    await options.click("#test");
    assert.match(await options.innerText("#status"), /key/i);
    assert.deepEqual(await worker.evaluate(() => globalThis.testCalls), []);
    console.log("PASS explicit Gemini selection, 11 choices, 8 notices, missing key, no pregrant");
    const denied = await options.evaluate(async () => {
      const {
        value: { config },
      } = await chrome.runtime.sendMessage({ type: "settings" });
      return chrome.runtime.sendMessage({
        type: "test",
        config: {
          ...config,
          provider: "gemini",
          local: false,
          key: "test-only",
          model: "gemini-3.5-flash-lite",
        },
      });
    });
    assert.equal(denied.error, "permission");
    assert.deepEqual(await worker.evaluate(() => globalThis.testCalls), []);
    console.log("PASS native host denial");
    // The native permission prompt is browser chrome, inaccessible in headless mode.
    // Exercise the rest of the UI offline and restrict the double to one exact origin.
    if (!process.argv.includes("--native-prompt")) {
      await options.evaluate((origin) => {
        chrome.permissions.request = async ({ origins }) =>
          origins.length === 1 && origins[0] === origin;
      }, origin);
      await worker.evaluate((origin) => {
        chrome.permissions.contains = async ({ origins }) =>
          origins.length === 1 && origins[0] === origin;
      }, origin);
    }
    await options.fill("#key", "test-only");
    await options.check("#stream");
    await options.click("#test");
    await options.waitForFunction(() => !document.querySelector("#test").disabled);
    console.log("permission", await permitted(), "status", await options.innerText("#status"));
    assert.equal(await permitted(), process.argv.includes("--native-prompt"));
    assert.equal(await options.innerText("#status"), "测试成功");
    await options.click("#load");
    await options.waitForFunction(() => !document.querySelector("#load").disabled);
    assert.equal(await options.inputValue("#model"), "gemini-4.0-flash");
    await options.click("#modelToggle");
    assert.deepEqual(await options.locator("#modelList [role=option]").allTextContents(), [
      "gemini-5.0-tts",
      "gemini-4.0-flash",
      "gemini-3.5-flash-lite",
    ]);
    await options.press("#model", "Escape");
    assert.equal(
      await options.evaluate(
        async () => (await chrome.storage.local.get("config")).config?.provider,
      ),
      undefined,
    );
    await options.click("#test");
    await options.waitForFunction(() => !document.querySelector("#test").disabled);
    assert.equal(await options.innerText("#status"), "测试成功");
    await options.fill("#model", "models/my-model");
    await options.uncheck("#stream");
    await options.click("#test");
    await options.waitForFunction(() => !document.querySelector("#test").disabled);
    assert.equal(await options.innerText("#status"), "测试成功");
    const calls = await worker.evaluate(() => globalThis.testCalls);
    assert.deepEqual(calls, [
      "/v1beta/models/gemini-3.5-flash-lite:streamGenerateContent?alt=sse",
      "/v1beta/models",
      "/v1beta/models/gemini-4.0-flash:streamGenerateContent?alt=sse",
      "/v1beta/models/my-model:generateContent",
    ]);
    await options.click("#save");
    await options.waitForFunction(
      async () => (await chrome.storage.local.get("config")).config?.provider === "gemini",
    );
    await options.reload();
    await options.waitForSelector("#key");
    assert.equal(await options.inputValue("#provider"), "gemini");
    await options.selectOption("#engine", "local");
    await options.click("#save");
    await options.waitForFunction(
      async () => (await chrome.storage.local.get("config")).config.local,
    );
    assert.deepEqual(await worker.evaluate(() => globalThis.testCalls), calls);
    console.log(
      "PASS scoped host permission fixture, mock SSE, list, custom model, JSON, save, local switch",
    );
  } else if (process.argv.includes("--double")) {
    const second = join(root, "second");
    await cp(ext, second, { recursive: true });
    await open(profile, ext + "," + second);
    const page = await ctx.newPage();
    await page.goto(fixture);
    await page.locator("p").click({ clickCount: 3 });
    await page.waitForSelector("[data-lingotap-popup]", { state: "attached" });
    await page.waitForTimeout(350);
    assert.equal(ctx.serviceWorkers().filter((w) => w.url().endsWith("/background.js")).length, 2);
    assert.equal(await page.locator("[data-lingotap-popup]").count(), 1);
    console.log("PASS two installed copies, one popup");
  } else {
    const screenTargets = {
      en: "zh-CN", zh: "zh-CN", th: "th", ja: "ja", ko: "ko", es: "es", it: "it", fr: "fr",
    };
    const screens = Object.entries(screenTargets).filter(
      ([ui]) => !process.env.LINGOTAP_SCREEN_UI || process.env.LINGOTAP_SCREEN_UI === ui,
    );
    if (process.argv.includes("--prepare")) {
      const languages = screens.map(([, target]) => target === "zh-CN" ? "zh-Hans" : target);
      await prepare(profile, process.argv.includes("--screens")
        ? [...new Set(languages)] : ["th", "zh-Hans", "ja"]);
    }
    const options = await open(profile);
    const checkVersion = async () => {
      assert.equal(await options.locator("#version").innerText(), "v" + manifest.version);
      assert.equal(await options.locator("#version").isVisible(), true);
    };
    await checkVersion();
    assert.equal(await options.inputValue("#engine"), "local");
    assert.equal(await options.locator("#key").isVisible(), false);
    assert.equal(await options.locator("#ui option").count(), 8);
    assert.equal(await options.locator("#target option").count(), 8);
    const remote = [];
    ctx.on("request", (r) => {
      if (/^https?:/.test(r.url()) && !r.url().startsWith(fixture))
        remote.push(new URL(r.url()).hostname);
    });
    const site = await ctx.newPage(),
      client = await ctx.newCDPSession(site);
    await client.send("Performance.enable");
    await site.goto(fixture);
    const metrics = async () =>
      Object.fromEntries(
        (await client.send("Performance.getMetrics")).metrics
          .filter((m) => ["TaskDuration", "JSHeapUsedSize"].includes(m.name))
          .map((m) => [m.name, m.value]),
      );
    console.log("before", await metrics());
    const choose = async (target) => {
      await options.selectOption("#target", target);
      await options.waitForFunction(
        async (target) =>
          (await chrome.storage.local.get("defaultTarget")).defaultTarget === target,
        target,
      );
    };
    const translate = async (pattern, selector = "p") => {
      await site.bringToFront();
      await site.locator(selector).first().click({ clickCount: 3 });
      await button(site, client, /Chrome Local AI/);
      const at = performance.now();
      const result = await snap(
        site,
        client,
        /Save |บันทึกคำว่า|保存 |收藏|Save$|Guardar |Enregistrer |Salva |저장|保存|に保存/,
        25000,
      );
      assert.match(result, pattern);
      return Math.round(performance.now() - at);
    };
    if (process.argv.includes("--screens")) {
      for (const [ui, target] of screens) {
        const path = join(process.env.LINGOTAP_SCREEN_DIR || "docs/store/screenshots", ui);
        await mkdir(path, { recursive: true });
        await options.selectOption("#ui", ui);
        await checkVersion();
        await choose(target);
        await options.click("#save");
        await options.waitForFunction(
          async (ui) => (await chrome.storage.local.get("config")).config?.ui === ui,
          ui,
        );
        await options.evaluate(() => scrollTo(0, 0));
        await options.waitForTimeout(300);
        await options.screenshot({ path: path + "/02-settings.png" });
        await site.goto(fixture);
        await translate(/rely on/);
        await site.waitForTimeout(250);
        await site.screenshot({ path: path + "/01-local.png" });
        await button(site, client, /^(Save |บันทึกคำว่า|收藏|Guardar |Enregistrer |Salva |저장|保存)/);
        await options.waitForFunction(
          async () => (await chrome.storage.local.get("entries")).entries?.length,
        );
        await options.click("#nb");
        await checkBookAudio(options);
        await options.screenshot({ path: path + "/03-book.png" });
        await options.click("#ns");
        await options.selectOption("#engine", "cloud");
        await options.selectOption("#provider", "deepseek");
        assert.equal(await options.inputValue("#key"), "");
        await options.evaluate(() => scrollTo(0, 0));
        await options.screenshot({ path: path + "/04-byok.png" });
        await options.selectOption("#provider", "gemini");
        assert.equal(await options.inputValue("#key"), "");
        await options.locator("#geminiTerms").scrollIntoViewIfNeeded();
        await options.screenshot({ path: path + "/05-gemini.png" });
        await options.selectOption("#engine", "local");
        await options.evaluate(() => chrome.storage.local.remove("entries"));
        assert.deepEqual(remote, []);
        console.log("screens", ui);
      }
    } else {
      if (process.argv.includes("--pairs") || process.argv.includes("--prepare")) {
        console.log("fresh default ms", await translate(/\p{Script=Han}/u));
        await site.mouse.click(5, 5);
      }
      await choose("th");
      console.log("first ms", await translate(/[ก-๙]/));
      if (process.argv.includes("--extended")) {
        assert.doesNotMatch(
          await snap(site, client, /Read original aloud/),
          /Read translation aloud/,
        );
        await button(site, client, /^Read original aloud$/);
        await button(site, client, /^Pause$/);
        await button(site, client, /^Resume$/);
        await button(site, client, /^Stop reading$/);
        console.log("PASS real speech pause resume stop");
        const other = await ctx.newPage(),
          otherClient = await ctx.newCDPSession(other);
        await other.goto(fixture + "separate");
        await other
          .locator("p")
          .evaluate((p) => (p.textContent = "The wind swept across the empty field."));
        await other.locator("p").click({ clickCount: 3 });
        await button(other, otherClient, /Chrome Local AI/);
        const separate = await snap(other, otherClient, /Save /, 20000);
        assert.doesNotMatch(separate, /Pronounce rely on/);
        await snap(site, client, /Pronounce rely on/);
        await other.goto(fixture + "next");
        assert.equal(await other.locator("[data-lingotap-popup]").count(), 0);
        await other.close();
        console.log("PASS tab isolation and navigation");
        await site.bringToFront();
      }
      await button(site, client, /^Save /);
      await snap(site, client, /Saved/);
      await options.click("#nb");
      await checkBookAudio(options);
      await checkVersion();
      await options.getByText("Mark as mastered").click();
      await options.getByText("Review again").waitFor();
      const download = options.waitForEvent("download");
      await options.click("#export");
      const file = await (await download).path();
      const backup = JSON.parse(await readFile(file, "utf8"));
      assert.equal(backup.entries[0].mastered, true);
      assert.equal(backup.entries[0].source, sentence);
      assert.equal(backup.entries[0].target, "th");
      assert(!("key" in backup));
      await options.fill("#search", "xyz-no-match");
      await options.getByText("No matches").waitFor();
      await options.fill("#search", "");
      const extra = { ...backup.entries[0], source: "Hidden context", term: backup.entries[0].term.toUpperCase() };
      await options.setInputFiles("#file", {
        name: "more.json", mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify({ version: 1, entries: [extra] })),
      });
      await options.locator("#book blockquote").nth(1).waitFor();
      const remove = options.getByRole("button", { name: "Delete word" });
      assert.equal(await remove.count(), 1);
      await options.fill("#search", "Hidden context");
      await options.locator("#book blockquote").nth(1).waitFor({ state: "detached" });
      options.once("dialog", (d) => d.dismiss());
      await remove.click();
      await remove.waitFor();
      options.once("dialog", (d) => d.accept());
      await remove.click();
      await options.getByText("No matches").waitFor();
      await options.fill("#search", "");
      await options.getByText("No matches").waitFor({ state: "detached" });
      await options.waitForSelector("#book article", { state: "detached" });
      await options.setInputFiles("#file", file);
      await checkBookAudio(options);
      await options.getByText("Review again").waitFor();
      await site.mouse.click(5, 5);
      await translate(/[ก-๙]/);
      assert.doesNotMatch(await snap(site, client, /Save /), /Pronounce rely on/);
      await options.getByText("Review again").click();
      await options.getByText("Mark as mastered").waitFor();
      await options.click("#ns");
      console.log("PASS mastery, search, export, delete, restore");
      await ctx.setOffline(true);
      await site.evaluate(() => {
        history.pushState({}, "", "/article");
        document.querySelector("p").textContent =
          "The new system reduces the risk of a network failure.";
      });
      console.log("offline SPA ms", await translate(/[ก-๙]/));
      await site.evaluate(() => {
        const root = document.querySelector("#shadow").attachShadow({ mode: "open" });
        root.innerHTML = "<span>Strong winds forced the team to call off the expedition.</span>";
      });
      await site.mouse.click(5, 5);
      console.log("shadow ms", await translate(/[ก-๙]/, "#shadow span"));
      console.log("after", await metrics());
      if (process.argv.includes("--measure"))
        await (await import("./measure.mjs")).measure(site, client);
      assert.deepEqual(remote, []);
      console.log("PASS no off-origin requests observed in test context");
      await ctx.setOffline(false);
      if (process.argv.includes("--extended")) {
        await client.send("ServiceWorker.enable");
        await client.send("ServiceWorker.stopAllWorkers");
        await site.waitForTimeout(600);
        await site.mouse.click(5, 5);
        await site.evaluate(() => (document.querySelector("p").textContent = "resilience"));
        console.log("after worker stop, one word", await translate(/Save resilience/));
        await site.mouse.click(5, 5);
        await site.evaluate(
          () =>
            (document.querySelector("p").textContent =
              "The resilient team protected the coastal habitat. ".repeat(80)),
        );
        await site.locator("p").click({ clickCount: 3, position: { x: 22, y: 12 } });
        await button(site, client, /Chrome Local AI/);
        await site.mouse.click(5, 5);
        await site.evaluate(
          () =>
            (document.querySelector("p").textContent =
              "The board decided to put off the final vote."),
        );
        console.log("rapid replacement", await translate(/Save put off/));
        assert.doesNotMatch(await snap(site, client, /Save put off/), /habitat/);
        await site.mouse.click(5, 5);
        await site.evaluate(() => {
          const f = document.createElement("iframe");
          f.src = "/frame";
          f.width = "700";
          f.height = "400";
          document.body.prepend(f);
        });
        await site.frameLocator("iframe").locator("p").click({ clickCount: 3 });
        await site
          .frameLocator("iframe")
          .locator("[data-lingotap-popup]")
          .waitFor({ state: "attached" });
        console.log("PASS iframe selection");
        assert.deepEqual(remote, []);
        await site.goto(fixture);
      }

      if (process.argv.includes("--prepare") || process.argv.includes("--pairs")) {
        for (const [id, re] of [
          ["zh-CN", /\p{Script=Han}/u],
          ["ja", /[ぁ-ん]/],
        ]) {
          await choose(id);
          console.log(id, "ms", await translate(re));
        }
      }
    }
  }
} finally {
  await ctx?.close();
  await rm(root, { recursive: true, force: true });
}
