import { expect, test, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { defaults, privacyURL, type Config } from "../lib/common";

async function openSettings(page: Page) {
  const origin = "http://settings.lingotap.test";
  const build = resolve(".output/chrome-mv3");
  const calls: string[] = [];
  await page.route(origin + "/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ path: resolve(build, "." + path) });
  });
  let saved: Config = { ...defaults, provider: "openai", model: "fixture", key: "test-only" };
  await page.exposeFunction("settingsRpc", ({ type, config }: { type: string; config?: Config }) => {
    calls.push(type);
    if (type === "settings") return { ok: true, value: { config: saved } };
    if (type === "save" && config) saved = config;
    if (type === "models") return {ok:true,value:{ids:["newest","older"],preferred:"newest"}};
    if (type === "test") return { ok: true, value: { translation: "Test response" } };
    if (type === "book") return {
      ok: true,
      value: [{ term: "queue", meaning: "队列", source: "Join the queue.", translation: "加入队列。" }],
    };
    return { ok: true };
  });
  await page.addInitScript(() => {
    const sendMessage = (window as unknown as { settingsRpc: (message: unknown) => Promise<unknown> }).settingsRpc;
    Object.assign(window.chrome ??= {} as typeof chrome, {
      i18n: { getUILanguage: () => "fr-CA" },
      permissions: { request: async () => true },
      storage: { local: { set: async (data: unknown) => Object.assign(window, { preferenceWrite: data }) }, onChanged: { addListener() {} } },
      runtime: { sendMessage, getManifest: () => ({ version: "9.8.7" }) },
    });
  });
  await page.goto(origin + "/options.html");
  return calls;
}

test("Settings and vocabulary use the saved theme, starting in dark mode", async ({ page }) => {
  const calls = await openSettings(page);
  const theme = page.locator("#theme");
  const save = page.locator("#save");
  await expect(theme).toHaveValue("dark");
  for (const [mode, bg, surface, selected, accent] of [
    ["dark", "rgb(21, 25, 27)", "rgb(32, 38, 39)", "rgb(27, 68, 63)", "rgb(119, 216, 195)"],
    ["light", "rgb(244, 247, 246)", "rgb(253, 254, 253)", "rgb(204, 243, 234)", "rgb(6, 121, 111)"],
  ]) {
    await theme.selectOption(mode);
    await expect(page.locator("body")).toHaveCSS("background-color", bg);
    await expect(page.locator("#ns")).toHaveCSS("background-color", selected);
    await expect(page.locator("#privacyPolicy")).toHaveCSS("color", accent);
    await expect(save).toHaveCSS("background-color", accent);
    const labelColor = await save.evaluate((el) => getComputedStyle(el).color);
    await save.focus();
    await page.keyboard.down("Space");
    await expect(save).toHaveCSS("color", labelColor);
    await page.keyboard.up("Space");
    await expect(page.locator("#status")).not.toBeEmpty();
    expect(calls.at(-1)).toBe("save");
    await page.locator("#nb").press("Enter");
    await expect(page.locator("article")).toHaveCSS("background-color", surface);
    await expect(page.locator("article h2")).toHaveCSS("color", accent);
    await expect(page.locator("#nb")).toHaveCSS("background-color", selected);
    await page.locator("#ns").press("Enter");
    await expect(theme).toHaveValue(mode);
    await page.reload();
    await expect(theme).toHaveValue(mode);
    await expect(page.locator("body")).toHaveCSS("background-color", bg);
  }
});

test("narrow model picker distinguishes invalid input, keyboard selection and hover in both themes", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openSettings(page);
  const model = page.locator("#model");
  const save = page.locator("#save");
  for (const mode of ["dark", "light"]) {
    await page.selectOption("#theme", mode);
    const accent = await page.locator("#privacyPolicy").evaluate(el => getComputedStyle(el).color);
    const selected = await page.locator("#ns").evaluate(el => getComputedStyle(el).backgroundColor);
    await model.fill("   ");
    await expect(save).toBeDisabled();
    await expect(save).not.toHaveCSS("background-color", accent);
    await expect(page.locator("#modelHint")).toHaveCSS("color", accent);
    await page.locator("#load").click();
    await expect(model).toHaveValue("newest");
    await model.press("ArrowUp");
    await expect(model).toHaveCSS("outline-color", accent);
    await expect(model).toHaveCSS("outline-style", "solid");
    const older = page.getByRole("option", { name: "older" });
    const newest = page.getByRole("option", { name: "newest" });
    await newest.hover();
    await expect(older).toHaveCSS("background-color", selected);
    await expect(newest).not.toHaveCSS("background-color", selected);
    await expect(newest).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await model.press("Enter");
    await expect(model).toHaveValue("older");
    await expect(save).toBeEnabled();
  }
});

test("Settings explains the destination and binds custom keys to their origin", async ({ page }) => {
  const calls = await openSettings(page);
  await expect(page.locator("#version")).toHaveText("v9.8.7");
  const privacy = page.getByRole("link", { name: "Privacy Policy" });
  await expect(privacy).toHaveAttribute("href", privacyURL);
  await expect(page.locator("#dataNotice")).toContainText("OpenAI");
  await expect(page.locator("#dataNotice")).toContainText("original context");

  const run = page.getByRole("button", { name: "Test Translation" });
  await expect(page.locator("#provider option")).toHaveCount(11);
  await expect(page.getByRole("checkbox",{name:"Streaming (SSE)"})).toBeVisible();
  await page.selectOption("#engine","local");
  await expect(page.locator("#key")).toBeHidden();
  await expect(page.locator("#model")).toBeHidden();
  await expect(run).toBeHidden();
  await page.selectOption("#engine","cloud");
  for(const id of ["gemini","grok","openrouter","deepseek","qwen","kimi","minimax","hunyuan"]){
    await page.selectOption("#provider",id);
    await expect(page.locator("#geminiTerms")).toBeVisible({visible:id==="gemini"});
    await expect(page.locator("#key")).toHaveValue("");
    await expect(page.locator("#getKey")).toHaveAttribute("href",/^https:\/\//);
    await expect(page.locator("#model")).not.toHaveValue("");
    await expect(page.locator("#base")).toBeVisible({visible:id==="qwen"});
    await expect(page.locator("#load")).toBeVisible({visible:id!=="minimax"});
  }
  await page.selectOption("#provider","openai");
  await expect(page.locator("#key")).toHaveValue("test-only");
  await run.click();
  await expect(page.getByText("Test response")).toBeVisible();
  expect(calls).toEqual(["settings", "test"]);
  for (const [ui, label] of Object.entries({
    ja: "設定", ko: "설정", th: "การตั้งค่า", fr: "Paramètres", es: "Ajustes",
    it: "Impostazioni", en: "Settings", zh: "设置",
  })) {
    await page.locator("#ui").selectOption(ui);
    await expect(page.locator("#settings h1")).toHaveText(label);
    await expect(page.locator("#target")).toHaveValue(defaults.target);
    await expect(page.locator("#key")).toHaveValue("test-only");
    await expect(page.locator("#dataNotice")).toContainText("OpenAI");
    await expect(page.locator("#dataNotice")).not.toContainText("{value}");
  }
  await expect(page.getByRole("link", { name: "隐私政策" })).toBeVisible();
  await page.locator("#provider").selectOption("custom");
  await expect(page.locator("#model")).toHaveAttribute("required", "");
  await expect(page.locator("#save")).toBeDisabled();
  await page.locator("#model").fill("   ");
  await expect(page.locator("#modelHint")).toBeVisible();
  await expect(page.locator("#test")).toBeDisabled();
  await expect(page.locator("#save")).toBeDisabled();
  await page.locator("#base").fill("https://gateway.example:8443/v1");
  await page.click("#load");
  await expect(page.locator("#model")).toHaveValue("newest");
  await expect(page.locator("#save")).toBeEnabled();
  await expect(page.locator("#test")).toBeEnabled();
  await page.locator("#model").fill("");
  await expect(page.locator("#save")).toBeDisabled();
  await page.locator("#model").fill("manual-id");
  await expect(page.locator("#save")).toBeEnabled();
  await expect(page.locator("#dataNotice")).toContainText("https://gateway.example:8443");
  await page.locator("#target").selectOption("ja");
  expect(await page.evaluate(() => Reflect.get(window, "preferenceWrite"))).toEqual({ defaultTarget: "ja" });
  await page.locator("#key").fill("fixture-only");
  await page.locator("#base").fill("https://gateway.example:8443/v2");
  await expect(page.locator("#key")).toHaveValue("fixture-only");
  await page.locator("#base").fill("https://gateway.example/v1");
  await expect(page.locator("#key")).toHaveValue("");
});
