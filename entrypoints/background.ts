import { tr } from "../lib/i18n";
import {
  check,
  defaults,
  destination,
  identity,
  isRetiredEndpoint,
  endpoint,
  parseConfig,
  publicError,
  languages,
  prefs,
  type Config,
} from "../lib/common";
import { entries, merge, parseBackup, parseExample } from "../lib/book";
import { listModels, synthesize, translate, wordDetails } from "../lib/model";
const messageFields: Record<string, readonly string[]> = {
  prefs: [], translate: ["source", "target", "destination"],
  details: ["source", "term", "meaning", "target", "destination"],
  speak: ["source"], collect: ["entry"], settings: [], save: ["config"],
  models: ["config"], test: ["config"], book: [], import: ["backup"],
};

export default defineBackground(() => {
  const storageReady = chrome.storage.local.setAccessLevel({
    accessLevel: "TRUSTED_CONTEXTS",
  }).then(async () => {
    const { config: old } = await chrome.storage.local.get("config");
    if (old?.provider === "gemini" || (old?.provider === "custom" && isRetiredEndpoint(old.base))) {
      // Reset translation credentials before serving any request from an upgraded profile.
      await chrome.storage.local.set({ config: {
        ...old, provider: defaults.provider, model: defaults.model, key: "", base: "",
      } });
    }
    await chrome.storage.local.remove(["geminiDataNoticeV1", "geminiDataNoticeV2"]);
  });
  async function config(): Promise<Config> {
    await storageReady;
    const stored = await chrome.storage.local.get(["config", "defaultTarget"]);
    const current = { ...defaults, ...stored.config };
    if (typeof stored.defaultTarget === "string" && Object.hasOwn(languages, stored.defaultTarget))
      current.target = stored.defaultTarget;
    return current;
  }
  const title = (c: Config) => {
    const label = tr(c.ui, "selection");
    const to = destination(c);
    return to ? label + " → " + to : label;
  };
  chrome.runtime.onInstalled.addListener(async () => {
    await chrome.contextMenus.removeAll();
    chrome.contextMenus.create({
      id: "translate",
      title: title(await config()),
      contexts: ["selection"],
      documentUrlPatterns: ["http://*/*", "https://*/*"],
    });
  });
  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (
      info.menuItemId === "translate" &&
      tab?.id != null &&
      info.selectionText
    )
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
      const trusted = sender.url?.split("#")[0] === options &&
        sender.origin === `chrome-extension://${chrome.runtime.id}` && sender.frameId === 0;
      if (!trusted) {
        if (sender.tab?.id == null || !sender.url) throw Error("unknown");
        const url = new URL(sender.url);
        if (!["http:", "https:"].includes(url.protocol) || sender.origin !== url.origin)
          throw Error("unknown");
      }
      if (!m || typeof m !== "object" || Array.isArray(m) || typeof m.type !== "string")
        throw Error("format");
      if (!Object.hasOwn(messageFields, m.type)) throw Error("unknown");
      if (Object.keys(m).some(key => key !== "type" && !messageFields[m.type].includes(key)))
        throw Error("format");
      const c = await config();
      switch (m.type) {
        case "prefs":
          return prefs(c);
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
          const keys = new Set((await entries()).filter(e => e.senses?.length).map(identity));
          const saved = result.words
            .filter(({ term }) =>
              keys.has(identity({ term, source: m.source })),
            )
            .map(({ term }) => term);
          return { ...result, saved, target: m.target ?? c.target };
        }
        case "details":
          if (![m.term, m.source, m.meaning].every(s => typeof s === "string" && s.trim()) ||
              typeof m.target !== "string" || !Object.hasOwn(languages, m.target)) throw Error("format");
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
          return { config: c };
        case "save": {
          const next = parseConfig(m.config);
          if (next.provider === "custom" &&
              !(await chrome.permissions.contains({ origins: [endpoint(next).origin + "/*"] })))
            throw Error("permission");
          // Preferences may be saved before credentials are configured.
          await chrome.storage.local.set({ config: next, defaultTarget: next.target });
          await chrome.contextMenus.update("translate", { title: title(next) });
          const nextPrefs = prefs(next);
          for (const tab of await chrome.tabs.query({}))
            if (tab.id != null)
              void chrome.tabs
                .sendMessage(tab.id, { type: "updated", prefs: nextPrefs })
                .catch(() => {});
          return;
        }
        case "models":
          return listModels(parseConfig(m.config));
        case "test": {
          const draft = parseConfig(m.config);
          check(draft);
          return translate(
            draft,
            "The network connection is stable.",
            draft.target,
          );
        }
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
