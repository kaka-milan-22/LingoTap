import { tr } from "../lib/i18n";
import {
  check,
  requireModel,
  defaults,
  destination,
  identity,
  isGeminiEndpoint,
  endpoint,
  parseConfig,
  publicError,
  languages,
  normalizeTargetOrder,
  prefs,
  type Config,
  type Prefs,
  type Target,
} from "../lib/common";
import {
  markMastered,
  studyKey,
  removeWord,
  entries,
  merge,
  parseBackup,
  parseExample,
} from "../lib/book";
import { listModels, synthesize, translate, wordDetails } from "../lib/model";
const messageFields: Record<string, readonly string[]> = {
  prefs: [],
  master: ["term", "language", "mastered"],
  saved: ["source", "terms", "language"],
  options: [],
  removeWord: ["term"],
  translate: ["source", "target", "destination"],
  details: ["source", "term", "meaning", "target", "destination"],
  speak: ["source"],
  collect: ["entry"],
  settings: [],
  save: ["config"],
  models: ["config"],
  test: ["config"],
  book: [],
  import: ["backup"],
};

export default defineBackground(() => {
  const storageReady = chrome.storage.local
    .setAccessLevel({
      accessLevel: "TRUSTED_CONTEXTS",
    })
    .then(async () => {
      const { config: old, defaultTarget } = await chrome.storage.local.get(["config", "defaultTarget"]);
      // Legacy Gemini profiles require an intentional Cloud AI selection.
      const legacyGemini =
        old?.local === undefined &&
        (old?.provider === "gemini" || (old?.provider === "custom" && isGeminiEndpoint(old.base)));
      const patch = {
        ...(old?.ui === "zh-TW" && { ui: "zh" }),
        ...(old?.target === "zh-TW" && { target: "zh-CN" }),
        ...(legacyGemini && { local: true }),
      };
      if (Object.keys(patch).length || defaultTarget === "zh-TW") {
        await chrome.storage.local.set({
          ...(Object.keys(patch).length && { config: { ...old, ...patch } }),
          ...(defaultTarget === "zh-TW" && { defaultTarget: "zh-CN" }),
        });
      }
      await chrome.storage.local.remove(["geminiDataNoticeV1", "geminiDataNoticeV2"]);
    });
  async function settings(): Promise<{ config: Config; targetOrder?: Target[] }> {
    await storageReady;
    const stored = await chrome.storage.local.get(["config", "defaultTarget", "targetOrder"]);
    // A missing engine on an existing profile means legacy BYOK.
    const current = { ...defaults, ...(stored.config ?? { local: true }) };
    if (stored.config && typeof stored.config.model !== "string") current.model = "";
    if (typeof stored.defaultTarget === "string" && Object.hasOwn(languages, stored.defaultTarget))
      current.target = stored.defaultTarget;
    return {
      config: current,
      ...(stored.targetOrder !== undefined && { targetOrder: normalizeTargetOrder(stored.targetOrder) }),
    };
  }
  async function broadcast(
    message: { type: "updated"; prefs: Prefs } | { type: "targetOrder"; targetOrder: Target[] },
  ) {
    for (const tab of await chrome.tabs.query({}))
      if (tab.id != null) void chrome.tabs.sendMessage(tab.id, message).catch(() => {});
  }
  // Keep ordering independent of settings updates, which stop active playback.
  let orderUpdates = Promise.resolve();
  chrome.storage.onChanged?.addListener((changes, area) => {
    if (area !== "local" || !changes.targetOrder) return;
    const targetOrder = normalizeTargetOrder(changes.targetOrder.newValue);
    orderUpdates = orderUpdates
      .then(() => broadcast({ type: "targetOrder", targetOrder }))
      .catch(() => {});
  });
  const title = (c: Config) => {
    const label = tr(c.ui, "selection");
    const to = destination(c);
    return to ? label + " → " + to : label;
  };
  const menuId = "translate";
  let menuQueue = Promise.resolve();
  function syncMenu() {
    // Install, reload and settings writes may overlap. Read the latest title
    // inside the queue and keep an existing menu in place.
    const task = menuQueue.then(async () => {
      const props: chrome.contextMenus.CreateProperties = {
        title: title((await settings()).config),
        contexts: ["selection"],
        documentUrlPatterns: ["http://*/*", "https://*/*"],
      };
      const update = () => chrome.contextMenus.update(menuId, props);
      try {
        await update();
      } catch {
        // create() returns an ID synchronously. Only its callback reports success.
        await new Promise<void>((resolve, reject) => {
          chrome.contextMenus.create({ ...props, id: menuId }, () => {
            const error = chrome.runtime.lastError;
            if (!error) resolve();
            else if (/duplicate id/i.test(error.message ?? "")) update().then(resolve, reject);
            else reject(new Error("Context menu creation failed"));
          });
        });
      }
    });
    menuQueue = task.catch(() => {
      console.warn("LingoTap could not register the translation menu.");
    });
    return menuQueue;
  }
  chrome.runtime.onInstalled.addListener(syncMenu);
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === menuId && tab?.id != null && info.selectionText)
      void chrome.tabs
        .sendMessage(
          tab.id,
          { type: "context", source: info.selectionText },
          { frameId: info.frameId ?? 0 },
        )
        .catch(() => {});
  });
  chrome.action.onClicked.addListener(() => {
    void chrome.tabs.create({
      url: chrome.runtime.getURL("options.html#book"),
    });
  });
  chrome.runtime.onMessage.addListener((m, sender, reply) => {
    async function handle() {
      if (!sender.id || sender.id !== chrome.runtime.id) throw Error("unknown");
      const options = chrome.runtime.getURL("options.html");
      const trusted =
        sender.url?.split("#")[0] === options &&
        sender.origin === `chrome-extension://${chrome.runtime.id}` &&
        sender.frameId === 0;
      if (!trusted) {
        if (sender.tab?.id == null || !sender.url) throw Error("unknown");
        const url = new URL(sender.url);
        if (!["http:", "https:"].includes(url.protocol) || sender.origin !== url.origin)
          throw Error("unknown");
      }
      if (!m || typeof m !== "object" || Array.isArray(m) || typeof m.type !== "string")
        throw Error("format");
      if (!Object.hasOwn(messageFields, m.type)) throw Error("unknown");
      if (Object.keys(m).some((key) => key !== "type" && !messageFields[m.type].includes(key)))
        throw Error("format");
      const { config: c, targetOrder } = await settings();
      switch (m.type) {
        case "prefs":
          return { ...prefs(c), ...(targetOrder && { targetOrder }) };
        case "options":
          await chrome.runtime.openOptionsPage();
          return;
        case "saved": {
          if (
            !c.local ||
            typeof m.source !== "string" ||
            !Array.isArray(m.terms) ||
            m.terms.length > 10 ||
            m.terms.some((s: unknown) => typeof s !== "string")
          )
            throw Error("format");
          if (typeof m.language !== "string") throw Error("format");
          const rows = await entries();
          const keys = new Set(rows.map(identity));
          const known = new Set(
            rows.filter((row) => row.mastered).map((row) => studyKey(row.term, row.sourceLanguage)),
          );
          return {
            saved: m.terms.filter((term: string) => keys.has(identity({ term, source: m.source }))),
            mastered: m.terms.filter((term: string) => known.has(studyKey(term, m.language))),
          };
        }
        case "translate": {
          if (
            typeof m.source !== "string" ||
            !m.source.trim() ||
            typeof (m.target ?? c.target) !== "string" ||
            !Object.hasOwn(languages, m.target ?? c.target)
          )
            throw Error("format");
          if (m.destination !== destination(c)) throw Error("destination");
          const result = await translate(c, m.source, m.target ?? c.target);
          const keys = new Set((await entries()).filter((e) => e.senses?.length).map(identity));
          const saved = result.words
            .filter(({ term }) => keys.has(identity({ term, source: m.source })))
            .map(({ term }) => term);
          return { ...result, saved, target: m.target ?? c.target };
        }
        case "details":
          if (
            ![m.term, m.source, m.meaning].every((s) => typeof s === "string" && s.trim()) ||
            typeof m.target !== "string" ||
            !Object.hasOwn(languages, m.target)
          )
            throw Error("format");
          if (m.destination !== destination(c)) throw Error("destination");
          return wordDetails(c, m.source, m.term, m.target, m.meaning);
        case "speak":
          return synthesize(c, m.source);
        case "collect":
          return merge([parseExample(m.entry)]);
      }
      if (!trusted) throw Error("unknown");
      switch (m.type) {
        case "settings":
          return { config: c, targetOrder };
        case "save": {
          const next = parseConfig(m.config);
          requireModel(next);
          if (
            !next.local &&
            (next.provider === "custom" || next.provider === "qwen") &&
            !(await chrome.permissions.contains({ origins: [endpoint(next).origin + "/*"] }))
          )
            throw Error("permission");
          // Preferences may be saved before credentials are configured.
          await chrome.storage.local.set({
            config: next.provider === "gemini" ? { ...next, local: !!next.local } : next,
            defaultTarget: next.target,
          });
          await syncMenu();
          await broadcast({ type: "updated", prefs: prefs(next) });
          return;
        }
        case "models":
          return listModels(parseConfig(m.config));
        case "test": {
          const draft = parseConfig(m.config);
          check(draft);
          return translate(draft, "The network connection is stable.", draft.target);
        }
        case "master":
          if (
            typeof m.term !== "string" ||
            typeof m.mastered !== "boolean" ||
            (m.language !== undefined && typeof m.language !== "string")
          )
            throw Error("format");
          return markMastered(m.term, m.language, m.mastered);
        case "removeWord":
          if (typeof m.term !== "string" || !m.term.trim()) throw Error("format");
          return removeWord(m.term);
        case "book":
          return entries();
        case "import":
          return merge(parseBackup(m.backup));
        default:
          throw Error("unknown");
      }
    }
    handle().then(
      (value) => reply({ ok: true, value }),
      (err) => reply({ ok: false, error: publicError(err) }),
    );
    return true;
  });
});
