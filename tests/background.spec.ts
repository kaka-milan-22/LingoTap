import { expect, test, type Page } from "@playwright/test";
import { resolve } from "node:path";
import { defaults } from "../lib/common";

const optionsURL = "chrome-extension://lingotap-test/options.html";
const webSender = { id: "lingotap-test", url: "https://fixture.example/",
  origin: "https://fixture.example", tab: { id: 1 }, frameId: 0 };
const optionsSender = { ...webSender, url: optionsURL, origin: "chrome-extension://lingotap-test" };

async function start(page: Page, config: Record<string, unknown>, permission = true) {
  await page.evaluate(({ config, permission, optionsURL }) => {
    const storage: Record<string, unknown> = { config, entries: [{ term: "เดิม" }], geminiDataNoticeV2: true };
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
        onInstalled: {addListener(callback: () => Promise<void>) {
          Object.assign(window,{installMenu:callback});
        }},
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

test("legacy Gemini credentials stay dormant until the user explicitly switches to cloud", async ({ page }) => {
  const config = { ...defaults, provider: "gemini", key: "test-only", model: "gemini-test" };
  const send = await start(page, config);
  const requests = () => page.evaluate(() => (window as unknown as { requests: string[] }).requests);

  await expect(send({ type: "settings" }, optionsSender)).resolves.toMatchObject({
    ok: true, value: { config: { ...config, local:true } },
  });
  const stored = await page.evaluate(() => (window as unknown as { fixtureStorage: Record<string, unknown> }).fixtureStorage);
  expect(stored).not.toHaveProperty("geminiDataNoticeV2");
  expect(stored.level).toBe("TRUSTED_CONTEXTS");
  expect(stored.config).toMatchObject({ ...config, local:true });
  const message = { type: "translate", source: "Example text" };
  await expect(send({ ...message, destination: "Google Gemini" })).resolves.toMatchObject({ ok: false, error: "destination" });
  await expect(send({ ...message, destination: "OpenAI" })).resolves.toMatchObject({ ok: false, error: "destination" });
  const custom = { ...config, provider: "custom", base: "https://generativelanguage.googleapis.com/v1beta/openai" };
  for (const type of ["models", "test", "save"])
    await expect(send({ type, config: custom }, optionsSender)).resolves.toMatchObject({ ok: false, error: "chooseGemini" });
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
  for (const [override, language] of [[undefined, "Japanese"], ["fr", "French"], ["th", "Thai"], [undefined, "Japanese"]]) {
    await expect(send({ ...message, target: override })).resolves.toMatchObject({
      ok: true, value: { translation: expect.stringContaining("into " + language + ".") },
    });
  }
});

test("upgrade migrates legacy UI and target without changing keys or vocabulary", async ({ page }) => {
  const old = { ...defaults, ui: "zh-TW", target: "zh-TW", theme: "light", key: "fixture", speechKey: "speech" };
  const send = await start(page, old);
  const config = { ...old, ui: "zh", target: "zh-CN" };
  await expect(send({ type: "settings" }, optionsSender)).resolves.toMatchObject({ ok: true, value: { config } });
  expect(await page.evaluate(() => Reflect.get(window, "fixtureStorage"))).toMatchObject({
    config, entries: [{ term: "เดิม" }],
  });
});

for (const provider of ["openai", "claude", "custom"]) {
  test(provider + " accepts Thai translation and sends Thai text intact to speech", async ({ page }) => {
    const send = await start(page, {
      ...defaults, provider, base: "https://example.org/v1", target: "th", ui: "th",
      key: "fixture", speechKey: "fixture-speech", speech: "openai",
    });
    await page.evaluate(() => {
      window.fetch = async (url, init) => {
        const body = JSON.parse(String(init?.body));
        if (String(url).endsWith("/audio/speech")) {
          Object.assign(window, { speechInput: body.input });
          return new Response(new Uint8Array([1, 2]));
        }
        const prompt = body.system ?? body.messages[0].content;
        if (!prompt.includes("into Thai.")) throw Error("unexpected language");
        const text = JSON.stringify({ translation: "สวัสดี", sourceLanguage: "en", words: [] });
        return Response.json(body.system ? { content: [{ type: "text", text }] } : { choices: [{ message: { content: text } }] });
      };
    });
    const destination = provider === "claude" ? "Anthropic" : provider === "custom" ? "https://example.org" : "OpenAI";
    await expect(send({ type: "translate", source: "Hello", destination }))
      .resolves.toMatchObject({ ok: true, value: { translation: "สวัสดี", target: "th" } });
    await expect(send({ type: "speak", source: "สวัสดี" })).resolves.toMatchObject({ ok: true, value: "AQI=" });
    expect(await page.evaluate(() => Reflect.get(window, "speechInput"))).toBe("สวัสดี");
  });
}

test("enriching an existing saved word preserves the user's translation", async ({page})=>{
  const send=await start(page,{...defaults,local:true});
  const entry={term:"term",source:"A term.",meaning:"my meaning",translation:"my translation",target:"th"};
  await page.evaluate(entry=>chrome.storage.local.set({entries:[entry]}),entry);
  const senses=[{meaning:"new",examples:[{text:"A term.",translation:"translation"}]}];
  await expect(send({type:"collect",entry:{...entry,meaning:"new",translation:"different",senses}})).resolves.toMatchObject({ok:true});
  await expect(send({type:"book"},optionsSender)).resolves.toMatchObject({value:[{...entry,senses}]});
});

test("blank cloud models cannot be saved, tested or used by legacy profiles", async ({page}) => {
  const config = {...defaults, model:"  ", key:"fixture"};
  const send = await start(page,config);
  const failure = {ok:false,error:"model"};
  for(const type of ["save","test"])
    await expect(send({type,config},optionsSender)).resolves.toMatchObject(failure);
  await expect(send({type:"translate",source:"Hello",destination:"OpenAI"})).resolves.toMatchObject(failure);
  await expect(send({type:"save",config:{...config,local:true}},optionsSender)).resolves.toMatchObject({ok:true});
  expect(await page.evaluate(()=>Reflect.get(window,"requests"))).toEqual([]);
});

test("overlapping installs and settings saves create only one selection menu", async ({ page }) => {
  const send = await start(page, { ...defaults, local:true });
  await page.evaluate(async () => {
    let exists = false;
    const state = { created:0, title:"" };
    Object.assign(window,{menuState:state});
    Object.assign(chrome.contextMenus,{
      async update(id:string, props:chrome.contextMenus.CreateProperties) {
        if(id!=="translate" || !exists) throw Error("Cannot find menu item");
        state.title = props.title!;
      },
      create(props:chrome.contextMenus.CreateProperties, callback:()=>void) {
        state.created++;
        setTimeout(()=>{ exists=true; state.title=props.title!; callback(); },10);
        return props.id;
      },
    });
    const install = Reflect.get(window,"installMenu");
    await Promise.all([install(), install(), install()]);
  });
  await expect(send({type:"save",config:{...defaults,provider:"claude"}},optionsSender))
    .resolves.toMatchObject({ok:true});
  expect(await page.evaluate(()=>Reflect.get(window,"menuState"))).toEqual({
    created:1,title:expect.stringContaining("Anthropic"),
  });
});

test("Chrome restoring a menu during create consumes lastError and updates it",async({page})=>{
  await start(page,{...defaults,local:true});
  const result=await page.evaluate(async()=>{
    let updates=0, checked=false;
    Object.assign(chrome.contextMenus,{
      async update(){
        if(++updates===1)throw Error("Cannot find menu item");
      },
      create(_props:unknown,callback:()=>void){
        Object.defineProperty(chrome.runtime,"lastError",{configurable:true,get(){
          checked=true;
          return {message:"Cannot create item with duplicate id translate"};
        }});
        callback();
        Reflect.deleteProperty(chrome.runtime,"lastError");
        return "translate";
      },
    });
    await Reflect.get(window,"installMenu")();
    return {updates,checked};
  });
  expect(result).toEqual({updates:2,checked:true});
});

test("only options can delete a word with all its examples", async ({ page }) => {
  const send = await start(page, { ...defaults, local: true });
  const keep = { term: "company car", source: "Third" };
  const entries = [{ term: "Company", source: "First", mastered: true },
    { term: "company", source: "Second" }, keep];
  await page.evaluate(entries => chrome.storage.local.set({ entries }), entries);
  const request = { type: "removeWord", term: "company" };
  await expect(send(request)).resolves.toMatchObject({ ok: false });
  await expect(send({ type: "book" }, optionsSender)).resolves.toMatchObject({ value: entries });
  await expect(send(request, optionsSender)).resolves.toMatchObject({ ok: true });
  await expect(send({ type: "book" }, optionsSender)).resolves.toMatchObject({ value: [keep] });
});

test("stored order is read separately and never expands the public RPC surface", async ({ page }) => {
  const config = { ...defaults, key: "fixture", speechKey: "fixture-speech" };
  const send = await start(page, config);
  const stored = ["es", "ja", null, "es", "toString", ["th"], { key: "fixture" }, "fr"];
  await page.evaluate(targetOrder => chrome.storage.local.set({
    defaultTarget: "ja", targetOrder,
  }), stored);
  const order = ["es", "ja", "fr", "zh-CN", "th", "en", "ko", "it"];
  await expect(send({ type: "prefs" })).resolves.toEqual({ ok: true, value: {
    ui: "en", target: "ja", speech: "system", theme: "dark", destination: "OpenAI", targetOrder: order,
  } });
  await expect(send({ type: "settings" }, optionsSender)).resolves.toEqual({ ok: true, value: {
    config: { ...config, target: "ja" }, targetOrder: order,
  } });
  for (const type of ["prefs", "translate", "save"])
    await expect(send({ type, targetOrder: [] })).resolves.toEqual({ ok: false, error: "format" });
  for (const type of ["settings", "targetOrder"])
    await expect(send({ type })).resolves.toEqual({ ok: false, error: "unknown" });
  expect(await page.evaluate(() => Reflect.get(window, "fixtureStorage"))).toMatchObject({
    level: "TRUSTED_CONTEXTS", config, defaultTarget: "ja", targetOrder: stored,
  });
});
