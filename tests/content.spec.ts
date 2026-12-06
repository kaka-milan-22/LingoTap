import { expect, test, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { defaults, prefs, type Example, type Sense } from "../lib/common";

const fixtureUrl = "http://lingotap.test/";
const script = resolve(".output/chrome-mv3/content-scripts/content.js");
const first = "First selection.";
const second = "A resilient service.";
const translation = "一个有韧性的服务。";
const word = { term: "resilient", meaning: "有韧性的", ipa: "/rɪˈzɪliənt/" };
const senses: Sense[] = [{
  meaning: word.meaning,
  examples: [{ text: second, translation }],
}];

type RpcMessage = { type: string; source?: string; entry?: Example };

async function setup(page: Page, holdFirstPrefs = false) {
  const messages: RpcMessage[] = [];
  let failFirstPrefs: (() => void) | undefined;
  await page.route("**/*", (route) =>
    route.request().url() === fixtureUrl
      ? route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><body style="min-height: 300vh">
            <p id="first">${first}</p><p id="second">${second}</p>
            <p style="margin-top: 160px">Outside the popup</p>
          </body>`,
        })
      : route.abort(),
  );
  await page.exposeFunction("mockLingoTapRpc", async (message: RpcMessage) => {
    messages.push(message);
    switch (message.type) {
      case "prefs":
        if (holdFirstPrefs && messages.length === 1)
          return new Promise((done) => {
            failFirstPrefs = () => done({ ok: false, error: "network" });
          });
        return { ok: true, value: prefs(defaults) };
      case "translate":
        return {
          ok: true,
          value: {
            translation, sourceLanguage: "en", words: [word], saved: [], target: "zh-CN",
          },
        };
      case "details":
        return { ok: true, value: senses };
      case "collect":
        return { ok: true };
      default:
        throw Error(`Unexpected RPC: ${message.type}`);
    }
  });
  await page.goto(fixtureUrl);
  await page.evaluate(() => {
    const mock = window as unknown as Window & {
      mockLingoTapRpc: (message: RpcMessage) => Promise<unknown>;
      releaseFirstPrefs?: () => Promise<void>;
    };
    let firstPrefs: Promise<unknown> | undefined;
    Object.assign(window.chrome ??= {} as typeof chrome, {
      runtime: {
        id: "lingotap-test",
        getManifest: () => ({ name: "LingoTap" }),
        onMessage: { addListener() {}, removeListener() {} },
        sendMessage(message: RpcMessage) {
          const response = mock.mockLingoTapRpc(message);
          if (message.type === "prefs" && !firstPrefs) {
            firstPrefs = response;
            // Preserve the response while exposing a browser-side completion barrier.
            mock.releaseFirstPrefs = async () => {
              await response;
              await new Promise((done) => setTimeout(done, 0));
            };
          }
          return response;
        },
      },
    });
    // Open the popup shadow root for Playwright locators. Clicks still retarget to the host.
    const attachShadow = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (init) {
      return attachShadow.call(this, { ...init, mode: "open" });
    };
  });
  await page.addScriptTag({ path: script });
  return {
    messages,
    async rejectOldPrefs() {
      expect(failFirstPrefs).toBeDefined();
      failFirstPrefs!();
      await page.evaluate(() => {
        const mock = window as unknown as Window & { releaseFirstPrefs: () => Promise<void> };
        return mock.releaseFirstPrefs();
      });
    },
  };
}

async function select(page: Page, id: string) {
  await page.locator(id).evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const selection = window.getSelection()!;
    selection.removeAllRanges();
    selection.addRange(range);
    element.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
  });
}

test("consecutive selections translate the latest text", async ({ page }) => {
  const { messages } = await setup(page);
  await select(page, "#first");
  await expect(page.getByRole("button", { name: "Translate" })).toBeVisible();
  await select(page, "#second");
  await page.getByRole("button", { name: "Translate" }).click();
  await expect(page.getByText(translation, { exact: true })).toBeVisible();
  expect(messages.map(({ type }) => type)).toEqual(["prefs", "prefs", "translate"]);
  expect(messages.at(-1)?.source).toBe(second);
});

test("a delayed prefs failure leaves the newer popup usable", async ({ page }) => {
  const { messages, rejectOldPrefs } = await setup(page, true);
  await select(page, "#first");
  await expect.poll(() => messages.length).toBe(1);
  await select(page, "#second");
  const translate = page.getByRole("button", { name: "Translate" });
  await expect(translate).toBeVisible();
  await rejectOldPrefs();
  await expect(translate).toBeVisible({ timeout: 1000 });
  await translate.click();
  await expect(page.getByText(translation, { exact: true })).toBeVisible();
  expect(messages.at(-1)?.source).toBe(second);
});

test("the translation popup stays visible at the same viewport position when scrolling", async ({ page }) => {
  await setup(page);
  await select(page, "#second");
  await page.getByRole("button", { name: "Translate" }).click();
  const result = page.getByText(translation, { exact: true });
  await expect(result).toBeVisible();
  const before = await result.boundingBox();
  await page.evaluate(async () => {
    const scrolled = new Promise<void>((done) =>
      window.addEventListener("scroll", () => done(), { once: true }),
    );
    window.scrollTo(0, 500);
    await scrolled;
  });
  expect(await page.evaluate(() => window.scrollY)).toBe(500);
  await expect(result).toBeInViewport();
  expect(await result.boundingBox()).toEqual(before);
});

test("clicking outside closes the popup", async ({ page }) => {
  await setup(page);
  await select(page, "#second");
  const translate = page.getByRole("button", { name: "Translate" });
  await expect(translate).toBeVisible();
  await page.getByText("Outside the popup", { exact: true }).click();
  await expect(translate).toHaveCount(0);
});

test("collect saves the word with its original context, senses and examples", async ({ page }) => {
  const { messages } = await setup(page);
  await select(page, "#second");
  await page.getByRole("button", { name: "Translate" }).click();
  await page.getByRole("button", { name: "Save resilient" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeDisabled();
  expect(messages.slice(-2)).toEqual([
    { type: "details", term: word.term, meaning: word.meaning, source: second, target: "zh-CN" },
    { type: "collect", entry: { ...word, sourceLanguage: "en", source: second, translation, senses } },
  ]);
});
