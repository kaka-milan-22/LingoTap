import { expect, test, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { defaults, prefs, type Config, type Example, type Sense } from "../lib/common";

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

type RpcMessage = { type: string; source?: string; destination?: string; entry?: Example };

async function setup(page: Page, holdFirstPrefs = false, config: Config = defaults) {
  const messages: RpcMessage[] = [];
  let geminiAccepted = false;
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
        return { ok: true, value: prefs(config, geminiAccepted) };
      case "acceptGemini":
        geminiAccepted = true;
        return { ok: true };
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
        onMessage: { addListener(listener: unknown) { Object.assign(window, { lingoMessage: listener }); }, removeListener() {} },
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
  await expect(page.getByRole("button", { name: "Translate → OpenAI" })).toBeVisible();
  await select(page, "#second");
  await page.getByRole("button", { name: "Translate → OpenAI" }).click();
  await expect(page.getByText(translation, { exact: true })).toBeVisible();
  expect(messages.map(({ type }) => type)).toEqual(["prefs", "prefs", "translate"]);
  expect(messages.at(-1)?.source).toBe(second);
});

test("a delayed prefs failure leaves the newer popup usable", async ({ page }) => {
  const { messages, rejectOldPrefs } = await setup(page, true);
  await select(page, "#first");
  await expect.poll(() => messages.length).toBe(1);
  await select(page, "#second");
  const translate = page.getByRole("button", { name: "Translate → OpenAI" });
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
  await page.getByRole("button", { name: "Translate → OpenAI" }).click();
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
  const translate = page.getByRole("button", { name: "Translate → OpenAI" });
  await expect(translate).toBeVisible();
  await page.getByText("Outside the popup", { exact: true }).click();
  await expect(translate).toHaveCount(0);
});

test("collect saves the word with its original context, senses and examples", async ({ page }) => {
  const { messages } = await setup(page);
  await select(page, "#second");
  await page.getByRole("button", { name: "Translate → OpenAI" }).click();
  await page.getByRole("button", { name: "Save resilient" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeDisabled();
  expect(messages.slice(-2)).toEqual([
    { type: "details", destination: "OpenAI", term: word.term, meaning: word.meaning, source: second, target: "zh-CN" },
    { type: "collect", entry: { ...word, sourceLanguage: "en", source: second, translation, senses } },
  ]);
});

test("selection shows the custom origin and sends no text until Translate", async ({ page }) => {
  const { messages } = await setup(page, false, {
    ...defaults, provider: "custom", base: "http://localhost:8080/v1", key: "not-a-real-key",
  });
  await select(page, "#second");
  const button = page.getByRole("button", { name: "Translate → http://localhost:8080" });
  await expect(button).toBeVisible();
  expect(messages).toEqual([{ type: "prefs" }]);
  await button.click();
  await expect(page.getByText(translation, { exact: true })).toBeVisible();
  expect(messages[1]).toMatchObject({ source: second, destination: "http://localhost:8080" });
});

test("context menu Gemini notice can be canceled and is skipped after acceptance", async ({ page }) => {
  const { messages } = await setup(page, false, { ...defaults, provider: "gemini", ui: "zh" });
  const contextTranslate = () => page.evaluate((source) => {
    (window as unknown as { lingoMessage: (message: unknown) => void })
      .lingoMessage({ type: "context", source });
  }, second);
  await contextTranslate();
  const accept = page.getByRole("button", { name: "继续使用 Google Gemini" });
  await expect(accept).toBeVisible();
  await expect(page.getByText(/无法核实/)).toBeVisible();
  await page.getByRole("button", { name: "取消" }).click();
  await expect(accept).toHaveCount(0);
  expect(messages.map(({ type }) => type)).toEqual(["prefs"]);
  await contextTranslate();
  await accept.click();
  await expect(page.getByText(translation, { exact: true })).toBeVisible();
  expect(messages.map(({ type }) => type)).toEqual(["prefs", "prefs", "acceptGemini", "translate"]);
  await contextTranslate();
  await expect.poll(() => messages.filter(({ type }) => type === "translate").length).toBe(2);
  await expect(accept).toHaveCount(0);
});

for (const localAvailable of [true, false]) {
  test(`system speech uses a matching local voice (available: ${localAvailable})`, async ({ page }) => {
    await setup(page);
    await page.evaluate((available) => {
      const spoken: string[] = [];
      Object.assign(window, { spoken });
      Object.defineProperties(window.speechSynthesis, {
        getVoices: { value: () => [
          { name: "Remote Neural", voiceURI: "remote", lang: "en-US", localService: false, default: true },
          ...(available ? [{ name: "Local", voiceURI: "local", lang: "en-GB", localService: true }] : []),
        ] },
        cancel: { value: () => {} },
        speak: { value: (u: SpeechSynthesisUtterance) => spoken.push(u.voice?.name ?? "default") },
      });
      // Use a writable voice field so the fixture can represent browser voices.
      Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class {} });
    }, localAvailable);
    await select(page, "#second");
    await page.getByRole("button", { name: "Translate → OpenAI" }).click();
    await page.getByRole("button", { name: "Read original aloud" }).click();
    if (!localAvailable) await expect(page.getByText(/No local system voice/)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken))
      .toEqual(localAvailable ? ["Local"] : []);
  });
}
