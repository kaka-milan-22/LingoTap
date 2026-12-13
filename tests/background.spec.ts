import { expect, test, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { defaults } from "../lib/common";

const optionsURL = "chrome-extension://lingotap-test/options.html";
const webSender = { id: "lingotap-test", url: "https://fixture.example/",
  origin: "https://fixture.example", tab: { id: 1 }, frameId: 0 };
const optionsSender = { ...webSender, url: optionsURL, origin: "chrome-extension://lingotap-test" };

async function start(page: Page, config: Record<string, unknown>, permission = true) {
  await page.evaluate(({ config, permission, optionsURL }) => {
    const storage: Record<string, unknown> = { config, geminiDataNoticeV2: true };
    Object.assign(window, { fixtureStorage: storage });
    const requests: string[] = [];
    const event = { addListener() {} };
    Object.assign(window, {
      requests,
      fetch: async (url: URL) => {
        requests.push(url.origin);
        throw Error("unexpected network request");
      },
    });
    Object.assign(window.chrome ??= {} as typeof chrome, {
      action: { onClicked: event },
      contextMenus: { onClicked: event, update: async () => {} },
      tabs: { query: async () => [] },
      permissions: { contains: async () => permission },
      storage: { local: {
        remove: async (keys: string[]) => keys.forEach(key => delete storage[key]),
        setAccessLevel: async (level: { accessLevel: string }) => { storage.level = level.accessLevel; },
        get: async (keys: string | string[]) => Object.fromEntries(
          [keys].flat().map(key => [key, storage[key]]),
        ),
        set: async (data: Record<string, unknown>) => { Object.assign(storage, data); },
      } },
      runtime: {
        id: "lingotap-test",
        getURL: () => optionsURL,
        onInstalled: event,
        onMessage: {
          addListener(handler: (message: unknown, sender: chrome.runtime.MessageSender, reply: (value: unknown) => void) => void) {
            Object.assign(window, {
              sendToBackground(message: unknown, sender: chrome.runtime.MessageSender) {
                return new Promise((reply) => handler(message, sender, reply));
              },
            });
          },
        },
      },
    });
  }, { config, permission, optionsURL });
  await page.addScriptTag({ path: resolve(".output/chrome-mv3/background.js") });
  return (message: unknown, sender: object = webSender) =>
    page.evaluate(({ message, sender }) =>
      (window as unknown as { sendToBackground: (message: unknown, sender: object) => Promise<unknown> })
        .sendToBackground(message, sender), { message, sender });
}

test("background clears retired provider credentials before serving an upgraded profile", async ({ page }) => {
  const config = { ...defaults, provider: "gemini", key: "test-only", model: "gemini-test" };
  const send = await start(page, config);
  const requests = () => page.evaluate(() => (window as unknown as { requests: string[] }).requests);

  await expect(send({ type: "settings" }, optionsSender)).resolves.toMatchObject({
    ok: true, value: { config: { provider: "openai", key: "", model: defaults.model } },
  });
  const stored = await page.evaluate(() => (window as unknown as { fixtureStorage: Record<string, unknown> }).fixtureStorage);
  expect(stored).not.toHaveProperty("geminiDataNoticeV2");
  expect(stored.level).toBe("TRUSTED_CONTEXTS");
  expect(stored.config).toMatchObject({ provider: "openai", key: "" });
  const message = { type: "translate", source: "Example text" };
  await expect(send({ ...message, destination: "Google Gemini" })).resolves.toMatchObject({ ok: false, error: "destination" });
  await expect(send({ ...message, destination: "OpenAI" })).resolves.toMatchObject({ ok: false, error: "key" });
  const custom = { ...config, provider: "custom", base: "https://generativelanguage.googleapis.com/v1beta/openai" };
  for (const type of ["models", "test", "save"])
    await expect(send({ type, config: custom }, optionsSender)).resolves.toMatchObject({ ok: false, error: "retiredProvider" });
  expect(await requests()).toEqual([]);
});


test("background enforces sender, payload and host permissions before using credentials", async ({ page }) => {
  const config = { ...defaults, key: "fixture-key", speechKey: "fixture-speech" };
  const send = await start(page, config, false);
  const denied = { ok: false, error: "unknown" };
  for (const sender of [
    { ...optionsSender, id: "other" }, { ...optionsSender, frameId: 1 },
    { ...optionsSender, origin: "null" }, { ...optionsSender, origin: "chrome-extension://other" },
    { ...webSender, origin: "null" }, { ...webSender, tab: undefined },
    { ...webSender, url: "file:///fixture" },
  ]) await expect(send({ type: "settings" }, sender)).resolves.toEqual(denied);
  for (const type of ["settings", "models", "test", "save", "book", "import", "unknown"])
    await expect(send({ type })).resolves.toEqual(denied);
  for (const sender of [{ ...webSender, id: "other" }, { ...webSender, origin: "null" }])
    await expect(send({ type: "prefs" }, sender)).resolves.toEqual(denied);
  await expect(send({ type: "prefs" })).resolves.toEqual({ ok: true, value: {
    ui: defaults.ui, target: defaults.target, theme: defaults.theme,
    speech: defaults.speech, destination: "OpenAI",
  } });
  const translate = { type: "translate", source: "text", destination: "OpenAI" };
  for (const data of [null, { ...translate, target: ["en"] }, { ...translate, url: "https://fixture.example/" }])
    await expect(send(data)).resolves.toEqual({ ok: false, error: "format" });
  await expect(send(translate)).resolves.toEqual({ ok: false, error: "permission" });
  const custom = { ...config, provider: "custom", base: "https://gateway.example/v1" };
  for (const type of ["save", "test", "models"]) {
    await expect(send({ type, config: custom }, optionsSender)).resolves.toEqual({ ok: false, error: "permission" });
    await expect(send({ type, config: { ...custom, speech: {} } }, optionsSender)).resolves.toEqual({ ok: false, error: "format" });
  }
  await page.evaluate(() => { chrome.permissions.contains = async () => { throw Error("fixture-secret"); }; });
  await expect(send(translate)).resolves.toEqual(denied);
  expect(await page.evaluate(() => (window as unknown as { requests: string[] }).requests)).toEqual([]);
});

test("default translation uses the independently saved target and permits a one-time override", async ({ page }) => {
  const send = await start(page, { ...defaults, target: "zh-CN", key: "fixture" });
  await page.evaluate(async () => {
    await chrome.storage.local.set({ defaultTarget: "ja" });
    window.fetch = async (_url, init) => {
      const instruction = JSON.parse(String(init?.body)).messages[0].content;
      return Response.json({ choices: [{ message: { content: JSON.stringify({
        translation: instruction, sourceLanguage: "en", words: [],
      }) } }] });
    };
  });
  const message = { type: "translate", source: "Hello", destination: "OpenAI" };
  await expect(send(message)).resolves.toMatchObject({ value: { target: "ja" } });
  await page.evaluate(() => chrome.storage.local.set({ defaultTarget: "zh-CN" }));
  await expect(send({ type: "save", config: { ...defaults, target: "ja", key: "fixture" } }, optionsSender))
    .resolves.toMatchObject({ ok: true });
  await expect(send({ type: "prefs" })).resolves.toMatchObject({ value: { target: "ja" } });
  for (const [override, language] of [[undefined, "Japanese"], ["fr", "French"], [undefined, "Japanese"]]) {
    await expect(send({ ...message, target: override })).resolves.toMatchObject({
      ok: true, value: { translation: expect.stringContaining("into " + language + ".") },
    });
  }
});
