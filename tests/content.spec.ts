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

for (const [theme, surface, text, selected, accent] of [
  ["dark", "rgb(32, 38, 39)", "rgb(230, 233, 229)", "rgb(27, 68, 63)", "rgb(119, 216, 195)"],
  ["light", "rgb(253, 254, 253)", "rgb(26, 37, 35)", "rgb(204, 243, 234)", "rgb(6, 121, 111)"],
] as const) {
  test(`the ${theme} theme covers the selection menu and translation result`, async ({ page }) => {
    await setup(page, false, { ...defaults, theme });
    await select(page, "#second");
    await expect(page.locator(".box")).toHaveCSS("background-color", surface);
    await page.getByRole("button", { name: translateLabel + "OpenAI" }).click();
    await expect(page.getByText(translation, { exact: true })).toHaveCSS("color", text);
    await expect(page.locator(".word-read")).toHaveCSS("background-color", selected);
    await expect(page.getByRole("button", { name: "Save resilient" })).toHaveCSS("color", accent);
  });
}

test("live theme changes stay inside the shadow popup on a narrow page", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 600 });
  const { messages } = await setup(page);
  await page.addStyleTag({ content: `
    :root { --surface: hotpink; --text: red; }
    ::selection { background-color: rgb(41, 76, 129); }
    .box, button { color: red !important; }
  ` });
  await select(page, "#second");
  await page.getByRole("button", { name: translateLabel + "OpenAI" }).click();
  const result = page.getByText(translation, { exact: true });
  await expect(result).toBeVisible();
  for (const theme of ["light", "dark"] as const) {
    await page.evaluate(value => {
      Reflect.get(window, "lingoMessage")({ type: "updated", prefs: value }, { id: chrome.runtime.id });
    }, prefs({ ...defaults, theme }));
    await expect(result).toHaveCSS("color", theme === "light" ? "rgb(26, 37, 35)" : "rgb(230, 233, 229)");
    await expect(page.locator(".box")).toHaveCSS("color-scheme", theme);
    await expect(page.locator(".box")).toBeInViewport({ ratio: 1 });
    expect(await page.locator(".box").evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await page.locator("#second").evaluate(el => getComputedStyle(el, "::selection").backgroundColor))
      .toBe("rgb(41, 76, 129)");
    expect(await page.evaluate(() => window.getSelection()?.toString())).toBe(second);
  }
  expect(messages.map(m => m.type)).toEqual(["prefs", "translate"]);
});

test("dark results use a solid surface for reduced transparency or forced colors", async ({ page }) => {
  await setup(page);
  const client = await page.context().newCDPSession(page);
  const media = (transparency: string, colors: string) => client.send("Emulation.setEmulatedMedia", {
    features: [
      { name: "prefers-reduced-transparency", value: transparency },
      { name: "forced-colors", value: colors },
    ],
  });
  await media("no-preference", "none");
  await select(page, "#second");
  await page.getByRole("button", { name: translateLabel + "OpenAI" }).click();
  const box = page.locator(".box");
  await expect(box).toHaveCSS("backdrop-filter", /blur\(/);
  await media("reduce", "none");
  await expect(box).toHaveCSS("backdrop-filter", "none");
  await expect(box).toHaveCSS("background-color", "rgb(32, 38, 39)");
  await media("no-preference", "active");
  expect(await page.evaluate(() => matchMedia("(forced-colors: active)").matches)).toBe(true);
  await expect(box).toHaveCSS("backdrop-filter", "none");
  await expect(box).toHaveCSS("background-color", /^rgb\(/);
  await expect(page.getByText(translation, { exact: true })).toBeVisible();
});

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

async function mockSpeech(page: Page, localAvailable: boolean) {
  await page.evaluate((available) => {
    const spoken: string[] = [];
    Object.assign(window, { spoken });
    Object.defineProperties(window.speechSynthesis, {
      getVoices: { value: () => [
        { name: "Remote Neural", voiceURI: "remote", lang: "en-US", localService: false, default: true },
        ...(available ? [{ name: "Local", voiceURI: "local", lang: "en-GB", localService: true }] : []),
      ] },
      cancel: { value: () => {} },
      speak: { value: (u: { voice?: SpeechSynthesisVoice; onstart: () => void }) => {
        spoken.push(u.voice?.name ?? "default");
        u.onstart();
      } },
    });
    // Use a writable voice field so the fixture can represent browser voices.
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class {} });
  }, localAvailable);
}

function stopContrast(button: Element) {
  function luminance(rgb: string) {
    const [r, g, b] = rgb.match(/\d+/g)!.map(n => {
      const v = Number(n) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const icon = luminance(getComputedStyle(button.querySelector("svg rect")!).fill);
  const bg = luminance(getComputedStyle(button).backgroundColor);
  return (Math.max(icon, bg) + 0.05) / (Math.min(icon, bg) + 0.05);
}

for (const theme of ["dark", "light"] as const) {
  test(`${theme} popup stop icons stay legible on hover and press during speech`, async ({ page }) => {
    await setup(page, false, { ...defaults, theme });
    await mockSpeech(page, true);
    await select(page, "#second");
    await page.getByRole("button", { name: translateLabel + "OpenAI" }).click();
    const contrast: Record<string, number> = {};
    for (const selector of [".result > .read", ".word-read"]) {
      const read = page.locator(selector);
      await read.hover();
      const idleHover = await read.evaluate(el => getComputedStyle(el).backgroundColor);
      await read.click();
      await expect(read).toHaveAttribute("data-playback", "playing");
      await expect(read.locator("svg rect")).toBeVisible();
      await read.hover();
      await expect(read).not.toHaveCSS("background-color", idleHover);
      contrast[selector + ":hover"] = await read.evaluate(stopContrast);
      await page.mouse.down();
      contrast[selector + ":active"] = await read.evaluate(stopContrast);
      await page.mouse.up();
      await expect(read.locator("svg rect")).toBeHidden();
      await expect(read.locator("svg path").first()).toBeVisible();
      await expect(read).toHaveCSS("background-color", idleHover);
    }
    expect(Math.min(...Object.values(contrast)), JSON.stringify(contrast)).toBeGreaterThanOrEqual(4.5);
  });
}

for (const localAvailable of [true, false]) {
  test(`system speech uses a matching local voice (available: ${localAvailable})`, async ({ page }) => {
    await setup(page);
    await mockSpeech(page, localAvailable);
    await select(page, "#second");
    await page.getByRole("button", { name: translateLabel + "OpenAI" }).click();
    await expect(page.getByRole("button", { name: "Read original aloud" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Read translation aloud" })).toHaveCount(0);
    const read = page.locator(".result > .read");
    const idle = await read.evaluate(el => getComputedStyle(el).backgroundColor);
    await page.getByRole("button", { name: "Read original aloud" }).click();
    await page.mouse.move(0, 0);
    if (localAvailable) {
      await expect(read).toHaveAttribute("data-playback", "playing");
      await expect(read).not.toHaveCSS("background-color", idle);
      await read.press("Enter");
      await expect(read).toHaveCSS("outline-style", "solid");
      await page.keyboard.press("Tab");
    } else {
      await expect(page.getByText(/No local system voice/)).toBeVisible();
    }
    await expect(read).toHaveAccessibleName("Read original aloud");
    await expect(read).toHaveCSS("background-color", idle);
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
