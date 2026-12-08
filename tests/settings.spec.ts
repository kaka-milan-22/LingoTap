import { expect, test } from "@playwright/test";
import { resolve } from "node:path";
import { defaults, privacyURL } from "../lib/common";

test("Settings explains the destination and gates the first Gemini Test Translation", async ({ page }) => {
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
      value: { config: { ...defaults, provider: "gemini", model: "gemini-test", key: "test-only" }, geminiAccepted: false },
    };
    if (type === "test") return { ok: true, value: { translation: "Test response" } };
    return { ok: true };
  });
  await page.addInitScript(() => {
    const sendMessage = (window as unknown as { settingsRpc: (message: unknown) => Promise<unknown> }).settingsRpc;
    Object.assign(window.chrome ??= {} as typeof chrome, {
      permissions: { request: async () => true },
      storage: { onChanged: { addListener() {} } },
      runtime: { sendMessage },
    });
  });
  await page.goto(origin + "/options.html");
  const privacy = page.getByRole("link", { name: "Privacy Policy" });
  await expect(privacy).toHaveAttribute("href", privacyURL);
  await expect(page.locator("#dataNotice")).toContainText("Google Gemini");
  await expect(page.locator("#dataNotice")).toContainText("original context");

  const run = page.getByRole("button", { name: "Test Translation" });
  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("cannot verify billing");
    await dialog.dismiss();
  });
  await run.click();
  expect(calls).toEqual(["settings"]);
  page.once("dialog", (dialog) => dialog.accept());
  await run.click();
  await expect(page.getByText("Test response")).toBeVisible();
  await run.click();
  await expect.poll(() => calls).toEqual(["settings", "acceptGemini", "test", "test"]);

  await page.locator("#ui").selectOption("zh");
  await expect(page.getByRole("link", { name: "隐私政策" })).toBeVisible();
  await page.locator("#provider").selectOption("custom");
  await page.locator("#base").fill("https://gateway.example:8443/v1");
  await expect(page.locator("#dataNotice")).toContainText("https://gateway.example:8443");
  await page.locator("#key").fill("fixture-only");
  await page.locator("#base").fill("https://gateway.example:8443/v2");
  await expect(page.locator("#key")).toHaveValue("fixture-only");
  await page.locator("#base").fill("https://gateway.example/v1");
  await expect(page.locator("#key")).toHaveValue("");
});
