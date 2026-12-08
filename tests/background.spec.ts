import { expect, test } from "@playwright/test";
import { resolve } from "node:path";
import { defaults } from "../lib/common";

test("background clears retired provider credentials before serving an upgraded profile", async ({ page }) => {
  const config = { ...defaults, provider: "gemini", key: "test-only", model: "gemini-test" };
  await page.evaluate((config) => {
    const storage: Record<string, unknown> = { config, geminiDataNoticeV2: true };
    Object.assign(window, { fixtureStorage: storage });
    const requests: string[] = [];
    const event = { addListener() {} };
    const optionsURL = "chrome-extension://lingotap-test/options.html";
    Object.assign(window, {
      requests,
      fetch: async (url: URL) => {
        requests.push(url.origin);
        throw Error("unexpected network request");
      },
    });
    Object.assign(window.chrome ??= {} as typeof chrome, {
      action: { onClicked: event },
      contextMenus: { onClicked: event },
      permissions: { contains: async () => true },
      storage: { local: {
        remove: async (keys: string[]) => keys.forEach(key => delete storage[key]),
        setAccessLevel: async () => {},
        get: async (key: string) => ({ [key]: storage[key] }),
        set: async (data: Record<string, unknown>) => { Object.assign(storage, data); },
      } },
      runtime: {
        getURL: () => optionsURL,
        onInstalled: event,
        onMessage: {
          addListener(handler: (message: unknown, sender: { url: string }, reply: (value: unknown) => void) => void) {
            Object.assign(window, {
              sendToBackground(message: unknown, trusted: boolean) {
                return new Promise((reply) => handler(message, { url: trusted ? optionsURL : "https://fixture.example/" }, reply));
              },
            });
          },
        },
      },
    });
  }, config);
  await page.addScriptTag({ path: resolve(".output/chrome-mv3/background.js") });
  const send = (message: Record<string, unknown>, trusted = false) =>
    page.evaluate(({ message, trusted }) =>
      (window as unknown as { sendToBackground: (message: unknown, trusted: boolean) => Promise<unknown> })
        .sendToBackground(message, trusted), { message, trusted });
  const requests = () => page.evaluate(() => (window as unknown as { requests: string[] }).requests);

  await expect(send({ type: "settings" }, true)).resolves.toMatchObject({
    ok: true, value: { config: { provider: "openai", key: "", model: defaults.model } },
  });
  const stored = await page.evaluate(() => (window as unknown as { fixtureStorage: Record<string, unknown> }).fixtureStorage);
  expect(stored).not.toHaveProperty("geminiDataNoticeV2");
  expect(stored.config).toMatchObject({ provider: "openai", key: "" });
  const message = { type: "translate", source: "Example text" };
  await expect(send({ ...message, destination: "Google Gemini" })).resolves.toMatchObject({ ok: false, error: "destination" });
  await expect(send({ ...message, destination: "OpenAI" })).resolves.toMatchObject({ ok: false, error: "key" });
  const custom = { ...config, provider: "custom", base: "https://generativelanguage.googleapis.com/v1beta/openai" };
  for (const type of ["models", "test", "save"])
    await expect(send({ type, config: custom }, true)).resolves.toMatchObject({ ok: false, error: "retiredProvider" });
  expect(await requests()).toEqual([]);
});
