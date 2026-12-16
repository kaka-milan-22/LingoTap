import { expect, test } from "@playwright/test";
import { resolve } from "node:path";
import { defaults, privacyURL } from "../lib/common";

test("Settings explains the destination and binds custom keys to their origin", async ({ page }) => {
  const origin = "http://settings.lingotap.test";
  const build = resolve(".output/chrome-mv3");
  const calls: string[] = [];
  await page.route(origin + "/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ path: resolve(build, "." + path) });
  });
  await page.exposeFunction("settingsRpc", ({ type }: { type: string }) => {
    calls.push(type);
    if (type === "settings") return {
      ok: true,
      value: { config: { ...defaults, provider: "openai", model: "fixture", key: "test-only" } },
    };
    if (type === "models") return {ok:true,value:{ids:["newest","older"],preferred:"newest"}};
    if (type === "test") return { ok: true, value: { translation: "Test response" } };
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
