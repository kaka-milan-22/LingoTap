import { expect, test } from "@playwright/test";
import { resolve } from "node:path";
import { defaults } from "../lib/common";

test("background blocks text before Gemini confirmation and after a destination change", async ({ page }) => {
  const config = { ...defaults, provider: "gemini", key: "test-only", model: "gemini-test" };
  await page.evaluate((config) => {
    const storage: Record<string, unknown> = { config };
    const requests: string[] = [];
    const event = { addListener() {} };
    const optionsURL = "chrome-extension://lingotap-test/options.html";
    Object.assign(window, {
      requests,
      fetch: async (url: URL) => {
        requests.push(url.origin);
        return Response.json({ candidates: [{ content: { parts: [{
          text: JSON.stringify({ translation: "Mock translation", sourceLanguage: "en", words: [] }),
        }] } }] });
      },
    });
    Object.assign(window.chrome ??= {} as typeof chrome, {
      action: { onClicked: event },
      contextMenus: { onClicked: event },
      permissions: { contains: async () => true },
      storage: { local: {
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

  const translation = { type: "translate", source: "Example text", destination: "Google Gemini" };
  await expect(send(translation)).resolves.toMatchObject({ ok: false, error: "geminiConsent" });
  await expect(send({
    ...translation, type: "details", target: "zh-CN", term: "Example", meaning: "例子",
  })).resolves.toMatchObject({ ok: false, error: "geminiConsent" });
  await expect(send({ type: "test", config }, true)).resolves.toMatchObject({ ok: false, error: "geminiConsent" });
  expect(await requests()).toEqual([]);
  await expect(send({ type: "acceptGemini" })).resolves.toMatchObject({ ok: true });
  await expect(send({ ...translation, destination: "OpenAI" })).resolves.toMatchObject({ ok: false, error: "destination" });
  expect(await requests()).toEqual([]);
  await expect(send(translation)).resolves.toMatchObject({ ok: true, value: { translation: "Mock translation" } });
  expect(await requests()).toEqual(["https://generativelanguage.googleapis.com"]);
});
