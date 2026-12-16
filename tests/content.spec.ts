import { expect, test, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { defaults, lang, prefs, type Config, type Example, type Sense } from "../lib/common";

const fixtureUrl = "http://lingotap.test/";
const script = resolve(".output/chrome-mv3/content-scripts/content.js");
const first = "First selection.";
const second = "A resilient service.";
const translateLabel = "Translate · " + lang(defaults.target, defaults.ui) + " → ";
const translation = "一个有韧性的服务。";
const word = { term: "resilient", meaning: "有韧性的", ipa: "/rɪˈzɪliənt/" };
const senses: Sense[] = [{
  meaning: word.meaning,
  examples: [{ text: second, translation }],
}];

type RpcMessage = { type: string; source?: string; destination?: string; entry?: Example };

async function setup(page: Page, holdFirstPrefs = false, config: Config = defaults) {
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
        return { ok: true, value: prefs(config) };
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
  const { messages } = await setup(page, false, { ...defaults, target: "ja" });
  await select(page, "#first");
  await expect(page.getByRole("button", { name: "Translate · Japanese → OpenAI" })).toBeVisible();
  await select(page, "#second");
  await page.getByRole("button", { name: "Translate · Japanese → OpenAI" }).click();
  await expect(page.getByText(translation, { exact: true })).toBeVisible();
  expect(messages.map(({ type }) => type)).toEqual(["prefs", "prefs", "translate"]);
  expect(messages.at(-1)).toMatchObject({ source: second, target: "ja" });
});

test("two extension copies cannot leave a Translate button over the result", async ({ page }) => {
  const { messages } = await setup(page);
  await page.evaluate(() => Object.assign(chrome.runtime, { id: "second-lingotap-copy" }));
  await page.addScriptTag({ path: script });
  await select(page, "#second");
  await expect.poll(() => messages.filter(m => m.type === "prefs").length).toBe(2);
  const button = page.getByRole("button", { name: translateLabel + "OpenAI" });
  await button.click();
  await expect(page.getByText(translation, { exact: true })).toBeVisible();
  await expect(button).toHaveCount(0);
  expect(messages.filter(m => m.type === "translate")).toHaveLength(1);
});

test("dragging across the translation selects it for copying", async ({ page }) => {
  await setup(page);
  await select(page, "#second");
  await page.getByRole("button", { name: translateLabel + "OpenAI" }).click();
  const result = page.getByText(translation, { exact: true });
  const { left, right, y } = await result.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    const rect = range.getBoundingClientRect();
    return { left: rect.left, right: rect.right, y: rect.top + rect.height / 2 };
  });
  await page.mouse.move(left, y);
  await page.mouse.down();
  await page.mouse.move(right, y, { steps: 12 });
  await page.mouse.up();
  await expect(result).toBeVisible();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(translation);
  await page.keyboard.press("ControlOrMeta+c");
  const input = page.locator("textarea");
  await page.evaluate(() => document.body.append(document.createElement("textarea")));
  await input.focus();
  await page.keyboard.press("ControlOrMeta+v");
  await expect(input).toHaveValue(translation);
});

test("a delayed prefs failure leaves the newer popup usable", async ({ page }) => {
  const { messages, rejectOldPrefs } = await setup(page, true);
  await select(page, "#first");
  await expect.poll(() => messages.length).toBe(1);
  await select(page, "#second");
  const translate = page.getByRole("button", { name: translateLabel + "OpenAI" });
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
  await page.getByRole("button", { name: translateLabel + "OpenAI" }).click();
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
  const translate = page.getByRole("button", { name: translateLabel + "OpenAI" });
  await expect(translate).toBeVisible();
  await page.getByText("Outside the popup", { exact: true }).click();
  await expect(translate).toHaveCount(0);
});

test("collect saves the word with its original context, senses and examples", async ({ page }) => {
  const { messages } = await setup(page);
  await select(page, "#second");
  await page.getByRole("button", { name: translateLabel + "OpenAI" }).click();
  await page.getByRole("button", { name: "Save resilient" }).click();
  await expect(page.getByRole("button", { name: "Saved" })).toBeDisabled();
  expect(messages.slice(-2)).toEqual([
    { type: "details", destination: "OpenAI", term: word.term, meaning: word.meaning, source: second, target: "zh-CN" },
    { type: "collect", entry: { ...word, target: "zh-CN", sourceLanguage: "en", source: second, translation, senses } },
  ]);
});

test("selection shows the custom origin and sends no text until Translate", async ({ page }) => {
  const { messages } = await setup(page, false, {
    ...defaults, provider: "custom", base: "http://localhost:8080/v1", key: "not-a-real-key",
  });
  await select(page, "#second");
  const button = page.getByRole("button", { name: translateLabel + "http://localhost:8080" });
  await expect(button).toBeVisible();
  expect(messages).toEqual([{ type: "prefs" }]);
  await button.click();
  await expect(page.getByText(translation, { exact: true })).toBeVisible();
  expect(messages[1]).toMatchObject({ source: second, destination: "http://localhost:8080" });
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
    await page.getByRole("button", { name: translateLabel + "OpenAI" }).click();
    await expect(page.getByRole("button", { name: "Read original aloud" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Read translation aloud" })).toHaveCount(0);
    await page.getByRole("button", { name: "Read original aloud" }).click();
    if (!localAvailable) await expect(page.getByText(/No local system voice/)).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { spoken: string[] }).spoken))
      .toEqual(localAvailable ? ["Local"] : []);
  });
}

test("Thai translation wraps inside the popup and Thai originals use th-TH speech", async ({ page }) => {
  const { messages } = await setup(page, false, { ...defaults, ui: "th", target: "th" });
  await page.setViewportSize({ width: 360, height: 600 });
  await page.evaluate(() => {
    const mock = Reflect.get(window, "mockLingoTapRpc");
    chrome.runtime.sendMessage = (async (msg: RpcMessage) => {
      const result = await mock(msg);
      if (msg.type === "translate") result.value = {
        translation: "บริการที่กลับมาทำงานได้หลังเกิดปัญหา".repeat(18),
        sourceLanguage: msg.source === "สวัสดี" ? "th" : "en", target: "th", words: [], saved: [],
      };
      return result;
    }) as typeof chrome.runtime.sendMessage;
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class {
      constructor(public text: string) {}
    } });
    Object.defineProperties(window.speechSynthesis, {
      getVoices: { value: () => [{ name: "Thai", lang: "th-TH", localService: true }] },
      speak: { value: (u: SpeechSynthesisUtterance) => Object.assign(window, { spokenThai: [u.text, u.lang] }) },
    });
  });
  await select(page, "#second");
  await page.getByRole("button", { name: /^แปล ·/ }).click();
  await expect(page.getByText(/^บริการที่/)).toBeVisible();
  expect(messages[1]).toMatchObject({ target: "th", source: second });
  expect(await page.locator(".box").evaluate(e => e.scrollWidth <= e.clientWidth && e.getBoundingClientRect().right <= innerWidth)).toBe(true);
  await page.locator("#first").evaluate(e => e.textContent = "สวัสดี");
  await select(page, "#first");
  await page.getByRole("button", { name: /^แปล ·/ }).click();
  await page.getByRole("button", { name: "อ่านต้นฉบับออกเสียง" }).click();
  expect(await page.evaluate(() => Reflect.get(window, "spokenThai"))).toEqual(["สวัสดี", "th-TH"]);
});
