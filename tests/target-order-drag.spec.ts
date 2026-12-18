import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defaults, languages, normalizeTargetOrder, type Target } from "../lib/common";
import { uiNames } from "../lib/i18n";

const build = resolve(".output/chrome-mv3");
const source = "A resilient service can recover from failure.";
const translation = "回復力のあるサービスは障害から復旧できます。";
const factory = Object.keys(languages);
const values = (page: Page, id = "target") =>
  page.locator("#" + id + " option").evaluateAll(nodes => nodes.map(n => (n as HTMLOptionElement).value));

// Run the three built entrypoints in separate documents. Only Chrome's transport,
// storage and translation/speech providers are fixtures.
async function setup(page: Page, theme: "dark" | "light", initial?: unknown) {
  const context = page.context();
  const worker = await context.newPage();
  const settings = await context.newPage();
  const state = {
    config: { ...defaults, theme, key: "fixture-only", speechKey: "fixture-only" },
    targetOrder: initial,
  };
  const writes: unknown[] = [], pushes: unknown[] = [];
  const targets: Target[] = [];
  const write = async (data: Record<string, unknown>) => {
    writes.push(data);
    Object.assign(state, data);
    const changes = Object.fromEntries(Object.entries(data).map(([k, newValue]) => [k, { newValue }]));
    await Promise.all([worker, settings].map(p => p.evaluate(changes => {
      Reflect.get(window, "changed")(changes, "local");
    }, changes)));
  };
  await worker.exposeFunction("readFixture", () => state);
  await worker.exposeFunction("writeFixture", write);
  await worker.exposeFunction("pushFixture", async (message: unknown) => {
    pushes.push(message);
    await page.evaluate(m => Reflect.get(window, "receive")(m, { id: chrome.runtime.id }), message);
  });
  await worker.evaluate(() => {
    const noop = { addListener() {} };
    Object.assign(window.chrome ??= {} as typeof chrome, {
      action: { onClicked: noop },
      contextMenus: { onClicked: noop, update: async () => {} },
      tabs: {
        query: async () => [{ id: 1 }],
        sendMessage: (_id: number, m: unknown) => Reflect.get(window, "pushFixture")(m),
      },
      storage: {
        local: {
          setAccessLevel: async () => {}, remove: async () => {},
          get: Reflect.get(window, "readFixture"), set: Reflect.get(window, "writeFixture"),
        },
        onChanged: { addListener: (changed: unknown) => Object.assign(window, { changed }) },
      },
      runtime: {
        id: "fixture", getURL: () => "chrome-extension://fixture/options.html", onInstalled: noop,
        onMessage: { addListener: (handle: unknown) => Object.assign(window, { handle }) },
      },
    });
  });
  await worker.addScriptTag({ path: resolve(build, "background.js") });
  const rpc = (message: unknown, trusted = false) => worker.evaluate(({ message, trusted }) => {
    const origin = trusted ? "chrome-extension://fixture" : "https://fixture.test";
    const sender = { id: "fixture", origin, url: origin + (trusted ? "/options.html" : "/"), frameId: 0, tab: { id: 1 } };
    return new Promise(reply => Reflect.get(window, "handle")(message, sender, reply));
  }, { message, trusted });

  await page.setViewportSize({ width: 1000, height: 720 });
  await page.setContent(`<!doctype html><style>
    body { padding: 74px; min-height: 200vh; font: 20px/1.6 system-ui;
      background: ${theme === "dark" ? "#16181c" : "#f4f7f6"};
      color: ${theme === "dark" ? "#e4e4e2" : "#1a2523"}; }
    p { width: fit-content; }
    ::selection { color: #f1f6f5; background: #355a7b; }
    </style><p>${source}</p><p style="margin-top: 420px">The network is stable.</p>`);
  await page.exposeFunction("webRpc", (m: { type: string; target: Target }) => {
    if (m.type === "translate") {
      targets.push(m.target);
      return { ok: true, value: {
        target: m.target, translation, sourceLanguage: "en", saved: [],
        words: [{ term: "resilient", meaning: "回復力のある", ipa: "/rɪˈzɪliənt/" }],
      } };
    }
    if (m.type === "details")
      return { ok: true, value: [{ meaning: "回復力のある", examples: [{ text: source, translation }] }] };
    return rpc(m);
  });
  await page.evaluate(() => {
    Object.assign(window.chrome ??= {} as typeof chrome, { runtime: {
      id: "fixture", getManifest: () => ({ name: "LingoTap" }),
      onMessage: { addListener: (receive: unknown) => Object.assign(window, { receive }), removeListener() {} },
      sendMessage: Reflect.get(window, "webRpc"),
    } });
    const attach = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function(init) { return attach.call(this, { ...init, mode: "open" }); };
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class {} });
    Object.defineProperties(speechSynthesis, {
      getVoices: { value: () => [{ lang: "en-US", localService: true }] },
      speak: { value: (u: { onstart(): void }) => u.onstart() },
      cancel: { value: () => {} },
    });
  });
  await page.addScriptTag({ path: resolve(build, "content-scripts/content.js") });
  await settings.route("**/*", route => {
    const url = new URL(route.request().url());
    return url.host === "settings.test"
      ? route.fulfill({ path: resolve(build, "." + url.pathname) })
      : route.abort();
  });
  await settings.exposeFunction("optionsRpc", (message: unknown) => rpc(message, true));
  await settings.exposeFunction("writeFixture", write);
  await settings.addInitScript(manifest => {
    Object.assign(window.chrome ??= {} as typeof chrome, {
      permissions: { request: async () => true },
      runtime: { getManifest: () => manifest, sendMessage: Reflect.get(window, "optionsRpc") },
      storage: {
        local: { set: Reflect.get(window, "writeFixture") },
        onChanged: { addListener: (changed: unknown) => Object.assign(window, { changed }) },
      },
    });
  }, JSON.parse(readFileSync(resolve(build, "manifest.json"), "utf8")));
  await settings.goto("http://settings.test/options.html");
  await expect(settings.locator("#target")).toHaveValue(defaults.target);
  const select = async () => {
    await page.locator("body > p").first().click({ clickCount: 3 });
    await expect(page.locator(".split")).toBeVisible();
  };
  return { settings, state, writes, pushes, targets, select, rpc };
}

test("normalization fills missing targets in factory order, ignoring invalid values", () => {
  for (const value of [null, "fr", {}, [], undefined]) expect(normalizeTargetOrder(value)).toEqual(factory);
  expect(normalizeTargetOrder(["it", "constructor", null, "it", ["es"], "en", "__proto__"]))
    .toEqual(["it", "en", "zh-CN", "th", "ja", "ko", "es", "fr"]);
});

for (const theme of ["dark", "light"] as const) {
  test(`${theme} target order syncs to an open menu without disturbing a result`, async ({ page }, info) => {
    const { settings, state, writes, pushes, targets, select, rpc } = await setup(page, theme);
    await settings.setViewportSize({ width: 940, height: 860 });
    await settings.locator("#model").fill("unsaved-draft");
    await settings.locator("#targetOrderToggle").click();
    await select();
    await page.locator(".split button").last().click();
    await expect(page.locator(".drag-handle")).toHaveCount(0);
    const rows = settings.locator("#targetOrderList button");
    await rows.first().dragTo(rows.nth(3));
    const order = ["th", "en", "ja", "zh-CN", "ko", "es", "it", "fr"];
    await expect.poll(() => values(settings)).toEqual(order);
    await expect(rows.nth(3)).toHaveAttribute("aria-current", "true");
    await expect(settings.locator("#model")).toHaveValue("unsaved-draft");
    await expect(settings.locator("#target")).toHaveValue("zh-CN");
    const names = await settings.locator("#target option").allTextContents();
    await expect(page.locator(".menu button")).toHaveText(names);
    expect(writes).toEqual([{ targetOrder: order }]);
    expect(pushes).toEqual([{ type: "targetOrder", targetOrder: order }]);
    expect(await rpc({ type: "targetOrder", targetOrder: [] })).toEqual({ ok: false, error: "unknown" });
    expect(await rpc({ type: "prefs" })).toEqual({ ok: true, value: {
      targetOrder: order, theme, ui: "en", target: "zh-CN", destination: "OpenAI", speech: "system",
    } });
    await settings.screenshot({ path: info.outputPath("order.png") });
    await page.screenshot({ path: info.outputPath("menu.png") });
    await page.locator(".menu button").nth(2).click();
    await expect(page.locator(".result > p")).toHaveText(translation);
    expect(targets).toEqual(["ja"]);
    const box = page.locator(".box");
    const handle = page.locator(".drag-handle");
    await page.screenshot({ path: info.outputPath("before.png") });
    await handle.hover();
    await expect(handle).toHaveCSS("cursor", "grab");
    await page.mouse.down();
    await expect(handle).toHaveCSS("cursor", "grabbing");
    await page.mouse.move(740, 274, { steps: 8 });
    await page.mouse.up();
    await page.mouse.move(10, 10);
    await expect(handle).toHaveCSS("cursor", "grab");
    const moved = (await box.boundingBox())!;
    expect(moved.x).toBeGreaterThan(500);
    expect(moved.y).toBeGreaterThan(240);
    expect(await page.evaluate(() => getSelection()?.toString().trim())).toBe(source);
    await page.screenshot({ path: info.outputPath("after.png") });
    await page.locator(".word button").first().click();
    await expect(page.locator(".senses")).toBeVisible();
    const read = page.locator(".result > .read");
    await read.click();
    await expect(read).toHaveAttribute("data-playback", "playing");
    await settings.locator("#targetOrderReset").click();
    await expect.poll(() => pushes.length).toBe(2);
    await expect(page.locator(".senses")).toBeVisible();
    await expect(read).toHaveAttribute("data-playback", "playing");
    expect(await box.boundingBox()).toMatchObject({ x: moved.x, y: moved.y });
    expect(state.targetOrder).toEqual(factory);
    expect(state.config.model).toBe(defaults.model);
    await rows.last().press("ArrowUp");
    const reordered = [...factory.slice(0, 6), "fr", "it"];
    await expect.poll(() => state.targetOrder).toEqual(reordered);
    await settings.locator("#save").click();
    await expect(settings.locator("#status")).toHaveText("Settings saved.");
    await settings.reload();
    await expect.poll(() => values(settings)).toEqual(reordered);
    await select();
    await page.locator(".split button").last().click();
    await expect(page.locator(".menu button")).toHaveText(await settings.locator("#target option").allTextContents());
    await page.locator(".split button").first().click();
    await expect(page.locator(".result")).toBeVisible();
    expect(targets).toEqual(["ja", "zh-CN"]);
  });
}

test("each reordered menu button requests its own target after an external storage change", async ({ page }) => {
  const { select, settings, pushes, targets, writes } = await setup(page, "light");
  await settings.evaluate(() => chrome.storage.local.set({
    targetOrder: ["ko", "fr", "it", "ja", "es", "en", "th", "ko", { invalid: true }],
  }));
  const order = ["ko", "fr", "it", "ja", "es", "en", "th", "zh-CN"];
  await expect.poll(() => values(settings)).toEqual(order);
  await expect.poll(() => pushes).toEqual([{ type: "targetOrder", targetOrder: order }]);
  const names = await settings.locator("#target option").allTextContents();
  for (const [index, target] of order.entries()) {
    await select();
    await page.locator(".split button").last().click();
    await expect(page.locator(".menu button")).toHaveText(names);
    await page.locator(".menu button").nth(index).click();
    await expect(page.locator(".result > p")).toHaveAttribute("lang", target);
  }
  expect(targets).toEqual(order);
  expect(writes).toHaveLength(1);
  await expect(settings.locator("#target")).toHaveValue(defaults.target);
});

test("narrow localized editor preserves UI order, drafts and the last successful write", async ({ page }) => {
  const { settings, state, writes } = await setup(page, "dark", ["fr", "fr", null, "invalid"]);
  const initial = ["fr", ...factory.slice(0, 7)];
  await settings.setViewportSize({ width: 320, height: 640 });
  const toggle = settings.locator("#targetOrderToggle");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  for (const theme of ["light", "dark"]) {
    await settings.selectOption("#theme", theme);
    for (const ui of Object.keys(uiNames)) {
      await settings.selectOption("#ui", ui);
      expect(await values(settings, "ui")).toEqual(Object.keys(uiNames));
      expect(await values(settings)).toEqual(initial);
      await expect(toggle).toHaveAccessibleName(await toggle.getAttribute("title") as string);
      const bounds = await settings.locator(".target-field").evaluate(el => ({
        overflow: el.scrollWidth - el.clientWidth, right: el.getBoundingClientRect().right,
      }));
      expect(bounds.overflow, ui).toBe(0);
      expect(bounds.right).toBeLessThanOrEqual(320);
    }
  }
  expect(writes).toEqual([]);
  await settings.selectOption("#ui", "en");
  await settings.selectOption("#target", "ko");
  await expect(settings.locator('[aria-current="true"]')).toHaveAttribute("data-target", "ko");
  await settings.evaluate(() => {
    const set = chrome.storage.local.set;
    let calls = 0;
    Object.assign(chrome.storage.local, {
      async set(data: object) {
        calls++;
        if (calls === 1) await new Promise(done => Object.assign(window, { resumeWrite: done }));
        if (calls === 3) throw Error("fixture error");
        await set(data);
      },
    });
  });
  await settings.locator('[data-target="fr"]').focus();
  for (let i = 0; i < 4; i++) await settings.keyboard.press("ArrowDown");
  const reordered = ["zh-CN", "th", "en", "ja", "fr", "ko", "es", "it"];
  expect(await values(settings)).toEqual(reordered);
  await settings.evaluate(() => Reflect.get(window, "resumeWrite")());
  await expect.poll(() => state.targetOrder).toEqual(reordered);
  await settings.locator("#targetOrderReset").click();
  const error = settings.locator("#targetOrderStatus");
  await expect(error).toHaveText(/couldn.t save/i);
  expect(await values(settings)).toEqual(reordered);
  await settings.locator("#targetOrderReset").click();
  await expect(error).toBeEmpty();
  await expect.poll(() => state.targetOrder).toEqual(factory);
  await expect(settings.locator("#target")).toHaveValue("ko");
  await settings.reload();
  await expect(settings.locator("#target")).toHaveValue("ko");
  expect(await values(settings)).toEqual(factory);
});

test("drag survives async results, clamps on resize and resets on double-click and new selection", async ({ page }) => {
  const { select } = await setup(page, "dark");
  await page.evaluate(() => {
    const send = chrome.runtime.sendMessage;
    Object.assign(chrome.runtime, {
      async sendMessage(m: { type: string }) {
        if (m.type === "translate") {
          chrome.runtime.sendMessage = send;
          await new Promise(done => Object.assign(window, { resolveTranslation: done }));
        }
        return send(m);
      },
    });
  });
  await select();
  await page.locator(".split button").first().click();
  const box = page.locator(".box");
  const handle = page.locator(".drag-handle");
  await handle.hover();
  const initial = (await box.boundingBox())!;
  await page.mouse.down();
  await page.mouse.move(550, 230, { steps: 6 });
  const pending = (await box.boundingBox())!;
  expect(pending.x).toBeGreaterThan(initial.x);
  await page.evaluate(() => Reflect.get(window, "resolveTranslation")());
  await expect(page.locator(".word")).toBeVisible();
  await expect(handle).toHaveCSS("cursor", "grabbing");
  expect(await box.boundingBox()).toMatchObject({ x: pending.x, y: pending.y });
  await page.mouse.move(1, 1);
  expect(await box.boundingBox()).toMatchObject({ x: 8, y: 8 });
  await page.mouse.move(999, 719);
  await page.mouse.up();
  const corner = (await box.boundingBox())!;
  expect(corner.x + corner.width).toBe(992);
  expect(corner.y + corner.height).toBe(712);
  await page.evaluate(() => window.scrollTo(0, 300));
  expect(await box.boundingBox()).toEqual(corner);
  await page.setViewportSize({ width: 530, height: 340 });
  await expect.poll(async () => {
    const b = (await box.boundingBox())!;
    return [b.x + b.width, b.y + b.height];
  }).toEqual([522, 332]);
  await page.locator(".word button").first().click();
  await expect(page.locator(".senses")).toBeVisible();
  const expanded = (await box.boundingBox())!;
  expect(expanded.y + expanded.height).toBe(332);
  await page.setViewportSize({ width: 530, height: 170 });
  await expect.poll(async () => (await box.boundingBox())!.y).toBe(8);
  await box.evaluate(el => el.scrollTop = el.scrollHeight);
  expect(await box.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  await expect(handle).toBeInViewport({ ratio: 1 });
  await handle.hover();
  await page.mouse.down();
  await page.mouse.move(5, 60);
  await page.mouse.up();
  expect((await box.boundingBox())!.x).toBe(8);
  await page.setViewportSize({ width: 1000, height: 720 });
  await page.evaluate(() => window.scrollTo(0, 0));
  await handle.dblclick();
  expect(await box.boundingBox()).toMatchObject({ x: initial.x, y: initial.y });
  await handle.hover();
  await page.mouse.down();
  await page.mouse.move(750, 230);
  const cancelled = await box.boundingBox();
  await handle.dispatchEvent("pointercancel", { pointerId: 1 });
  await expect(handle).toHaveCSS("cursor", "grab");
  await page.mouse.move(500, 400);
  expect(await box.boundingBox()).toEqual(cancelled);
  await page.mouse.up();
  await select();
  await page.locator(".split button").first().click();
  await expect(page.locator(".word")).toBeVisible();
  expect(await box.boundingBox()).toMatchObject({ x: initial.x, y: initial.y });
  await page.mouse.click(12, 12);
  await expect(box).toHaveCount(0);
});

test("cancelled drops and arrow keys at the ends leave storage and the draft alone", async ({ page }) => {
  const { settings, writes, pushes } = await setup(page, "light");
  await settings.setViewportSize({ width: 940, height: 930 });
  const toggle = settings.locator("#targetOrderToggle");
  const rows = settings.locator("#targetOrderList button");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(settings.locator("#targetOrderList")).toBeHidden();
  await settings.locator("#model").fill("draft-only");
  await toggle.click();
  await rows.first().press("ArrowUp");
  await rows.last().press("ArrowDown");
  for (const [from, to, side] of [[7, 0, "before"], [0, 7, "after"]] as const) {
    await rows.nth(from).hover();
    const end = (await rows.nth(to).boundingBox())!;
    await settings.mouse.down();
    await settings.mouse.move(end.x + 15, end.y + end.height / 2, { steps: 5 });
    await expect(rows.nth(from)).toHaveCSS("cursor", "grabbing");
    const drop = settings.locator("#targetOrderList li").nth(to);
    await expect(drop).toHaveAttribute("data-drop", side);
    await expect(drop).not.toHaveCSS("box-shadow", "none");
    await settings.keyboard.press("Escape");
    await settings.mouse.up();
    await expect(settings.locator("#targetOrderList [data-drop], #targetOrderList .dragging")).toHaveCount(0);
  }
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(settings.locator("#model")).toHaveValue("draft-only");
  expect(await values(settings)).toEqual(factory);
  expect(writes).toEqual([]);
  expect(pushes).toEqual([]);
});

test("all eight rows drag independently of UI Language and keep the default tick on its code", async ({ page }) => {
  const { settings, writes } = await setup(page, "dark");
  await settings.setViewportSize({ width: 940, height: 950 });
  await expect(settings.locator("label:has(#ui) button")).toHaveCount(0);
  await expect(settings.locator("select#target")).toHaveCount(1);
  await settings.locator("#targetOrderToggle").click();
  const rows = settings.locator("#targetOrderList button");
  const order = ["zh-CN", "th", "en", "ja", "ko", "es", "it", "fr"];
  const titles = new Set<string>();
  const locales = ["en", "zh", "th", "ja", "ko", "es", "it", "fr"];
  for (const [index, ui] of locales.entries()) {
    await settings.selectOption("#ui", ui);
    expect(await values(settings, "ui")).toEqual(locales);
    titles.add(await settings.locator("#targetOrderToggle").getAttribute("title") ?? "");
    expect(await values(settings)).toEqual(order);
    await rows.last().dragTo(rows.first());
    order.unshift(order.pop()!);
    await expect.poll(() => values(settings)).toEqual(order);
    const names = await settings.locator("#target option").allTextContents();
    await expect(rows).toHaveText(names.map((name, i) => name + (order[i] === "zh-CN" ? "✓" : "")));
    await expect(settings.locator("#target")).toHaveValue("zh-CN");
    await expect.poll(() => writes.length).toBe(index + 1);
    expect(writes.at(-1)).toEqual({ targetOrder: order });
  }
  expect(titles.size).toBe(8);
  expect(titles.has("")).toBe(false);
});

test("a failed first reorder never reaches the open menu and a keyboard retry persists", async ({ page }) => {
  const { settings, select, pushes, writes } = await setup(page, "dark", ["fr", "en"]);
  await select();
  await page.locator(".split button").last().click();
  const menu = page.locator(".menu button");
  const initial = await settings.locator("#target option").allTextContents();
  await expect(menu).toHaveText(initial);
  await settings.locator("#targetOrderToggle").click();
  await settings.evaluate(() => {
    const set = chrome.storage.local.set;
    Object.assign(chrome.storage.local, { async set() {
      chrome.storage.local.set = set;
      throw Error("fixture write rejected");
    } });
  });
  const row = settings.locator('button[data-target="fr"]');
  await row.press("ArrowDown");
  await expect(settings.locator("#targetOrderStatus")).toHaveText(/couldn.t save/i);
  await expect(row).toBeFocused();
  await expect(settings.locator("#target option")).toHaveText(initial);
  await expect(menu).toHaveText(initial);
  expect(writes).toEqual([]);
  expect(pushes).toEqual([]);
  await settings.keyboard.press("ArrowDown");
  await expect(settings.locator("#targetOrderStatus")).toBeEmpty();
  await expect(menu).toHaveText([initial[1], initial[0], ...initial.slice(2)]);
  expect(writes).toEqual([{ targetOrder: ["en", "fr", "zh-CN", "th", "ja", "ko", "es", "it"] }]);
  await settings.reload();
  await expect(settings.locator("#target option")).toHaveText(await menu.allTextContents());
});

// Deliver the actual storage broadcast before releasing a previously captured RPC reply.
async function holdReplyUntilOrderChange(page: Page, type: "prefs" | "translate") {
  await page.evaluate(type => {
    const receive = Reflect.get(window, "receive");
    const send = chrome.runtime.sendMessage;
    Object.assign(window, {
      receive(m: { type: string }, sender: unknown) {
        receive(m, sender);
        if (m.type === "targetOrder") Reflect.get(window, "releaseReply")();
      },
    });
    Object.assign(chrome.runtime, {
      async sendMessage(m: { type: string }) {
        const response = await send(m);
        if (m.type === type) {
          chrome.runtime.sendMessage = send;
          await new Promise(done => Object.assign(window, { releaseReply: done }));
        }
        return response;
      },
    });
  }, type);
}

test("a newer order wins over delayed prefs and ignores messages from tabs and other extensions", async ({ page }) => {
  const { settings, targets } = await setup(page, "light");
  await holdReplyUntilOrderChange(page, "prefs");
  await page.locator("body > p").first().dblclick();
  await page.waitForFunction(() => typeof Reflect.get(window, "releaseReply") === "function");
  await settings.locator("#targetOrderToggle").click();
  await settings.locator('button[data-target="th"]').press("ArrowUp");
  await expect.poll(() => values(settings)).toEqual(["th", "zh-CN", "en", "ja", "ko", "es", "it", "fr"]);
  await page.locator(".split button").last().click();
  const names = await settings.locator("#target option").allTextContents();
  await expect(page.locator(".menu button")).toHaveText(names);
  await page.evaluate(() => {
    for (const sender of [{ id: "other" }, { id: chrome.runtime.id, tab: { id: 2 } }])
      Reflect.get(window, "receive")({ type: "targetOrder", targetOrder: ["fr"] }, sender);
  });
  await expect(page.locator(".menu button")).toHaveText(names);
  await page.locator(".menu button").first().click();
  await expect(page.locator(".result > p")).toHaveAttribute("lang", "th");
  expect(targets).toEqual(["th"]);
});

test("reordering during a pending translation preserves the request, selection and manual position", async ({ page }) => {
  const { settings, select, targets } = await setup(page, "light");
  await holdReplyUntilOrderChange(page, "translate");
  await select();
  await page.locator(".split button").first().click();
  await page.waitForFunction(() => typeof Reflect.get(window, "releaseReply") === "function");
  await expect(page.locator(".result > p")).toHaveCount(0);
  const box = page.locator(".box");
  const anchor = (await box.boundingBox())!;
  await page.locator(".drag-handle").hover();
  await page.evaluate(() => {
    const events: string[] = [];
    Object.assign(window, { events });
    for (const type of ["pointerdown", "pointermove", "pointerup", "click"])
      document.addEventListener(type, () => events.push(type));
  });
  await page.mouse.down();
  await page.mouse.move(705, 250, { steps: 6 });
  await page.mouse.up();
  const moved = (await box.boundingBox())!;
  expect(moved.x).toBeGreaterThan(anchor.x + 200);
  expect(await page.evaluate(() => Reflect.get(window, "events"))).toEqual([]);
  await settings.locator("#targetOrderToggle").click();
  await settings.locator('button[data-target="zh-CN"]').press("ArrowDown");
  await expect(page.locator(".result > p")).toHaveText(translation);
  expect(await box.boundingBox()).toMatchObject({ x: moved.x, y: moved.y });
  expect(await page.evaluate(() => getSelection()?.toString().trim())).toBe(source);
  expect(targets).toEqual(["zh-CN"]);
});

for (const theme of ["light", "dark"] as const) {
  test(`${theme} handle rejects secondary drag and cleans up lost capture and blur`, async ({ page }) => {
    const { select } = await setup(page, theme);
    await select();
    const handle = page.locator(".drag-handle");
    await expect(handle).toHaveCount(0);
    await page.locator(".split button").first().click();
    await expect(page.locator(".word")).toBeVisible();
    const box = page.locator(".box");
    const initial = await box.boundingBox();
    const bar = () => handle.evaluate(el => {
      const style = getComputedStyle(el, "::before");
      return { width: style.width, height: style.height, fill: style.backgroundColor };
    });
    await page.mouse.move(10, 10);
    const idle = await bar();
    expect(idle).toMatchObject({ width: "36px", height: "4px" });
    await expect(handle).toHaveCSS("height", "24px");
    await handle.hover();
    expect((await bar()).fill).not.toBe(idle.fill);
    await page.mouse.down({ button: "right" });
    await page.mouse.move(735, 350);
    await page.mouse.up({ button: "right" });
    expect(await box.boundingBox()).toEqual(initial);
    const shadow = await box.evaluate(el => getComputedStyle(el).boxShadow);
    await handle.evaluate(el => el.addEventListener("gotpointercapture", event => {
      Object.assign(window, { captured: (event as PointerEvent).pointerId });
    }));
    for (const [x, y, reason] of [[650, 260, "lost"], [480, 160, "blur"]] as const) {
      await handle.hover();
      await page.mouse.down();
      await page.mouse.move(x, y, { steps: 4 });
      await expect(box).not.toHaveCSS("box-shadow", shadow);
      const moved = (await box.boundingBox())!;
      expect(moved.x + moved.width / 2).toBeCloseTo(x, 0);
      const captured = () => handle.evaluate(el => el.hasPointerCapture(Reflect.get(window, "captured")));
      expect(await captured()).toBe(true);
      if (reason === "lost")
        await handle.evaluate(el => el.releasePointerCapture(Reflect.get(window, "captured")));
      else await page.evaluate(() => window.dispatchEvent(new Event("blur")));
      await page.mouse.move(x + 30, y);
      await expect(handle).toHaveCSS("cursor", "grab");
      await expect(box).toHaveCSS("box-shadow", shadow);
      expect(await captured()).toBe(false);
      expect(await box.boundingBox()).toEqual(moved);
      await page.mouse.up();
    }
    await handle.dblclick();
    expect(await box.boundingBox()).toEqual(initial);
  });
}

test("after a move and live reorder, the translation stays selectable and collects the temporary target", async ({ page }) => {
  const { select, settings, writes, targets } = await setup(page, "dark", ["ja"]);
  await select();
  await page.locator(".split button").last().click();
  await page.locator(".menu button").first().click();
  const text = page.locator(".result > p");
  await expect(text).toHaveAttribute("lang", "ja");
  const box = page.locator(".box");
  const initial = (await box.boundingBox())!;
  await page.locator(".drag-handle").hover();
  await page.mouse.down();
  await page.mouse.move(670, 200, { steps: 5 });
  await page.mouse.up();
  const moved = (await box.boundingBox())!;
  expect(moved.x).toBeGreaterThan(initial.x + 200);
  expect(await page.evaluate(() => getSelection()?.toString().trim())).toBe(source);
  await settings.locator("#targetOrderToggle").click();
  await settings.locator("#targetOrderReset").click();
  await expect.poll(() => writes).toEqual([{ targetOrder: factory }]);
  const { start, end } = await text.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const lines = range.getClientRects();
    const first = lines[0], last = lines[lines.length - 1];
    return {
      start: { x: first.left, y: first.top + first.height / 2 },
      end: { x: last.right, y: last.top + last.height / 2 },
    };
  });
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 12 });
  await page.mouse.up();
  expect(await page.evaluate(() => getSelection()?.toString())).toBe(translation);
  expect(await box.boundingBox()).toEqual(moved);
  await page.keyboard.press("ControlOrMeta+c");
  await page.evaluate(() => document.body.append(document.createElement("textarea")));
  await page.locator("textarea").focus();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(page.locator("textarea")).toHaveValue(translation);
  await page.getByRole("button", { name: "Save resilient" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeDisabled();
  expect(writes[1]).toMatchObject({ entries: [{ source, translation, term: "resilient", target: "ja" }] });
  const details = page.locator(".word > button").first();
  await expect(page.locator(".senses")).toBeVisible();
  await details.click();
  await expect(page.locator(".senses")).toBeHidden();
  expect(await box.boundingBox()).toEqual(moved);
  await page.mouse.click(10, 10);
  await expect(box).toHaveCount(0);
  await select();
  await page.locator(".split button").first().click();
  await expect(text).toHaveAttribute("lang", "zh-CN");
  expect(targets).toEqual(["ja", "zh-CN"]);
  expect(await box.boundingBox()).toEqual(initial);
});
