import {
  check,
  defaults,
  destination,
  identity,
  isRetiredEndpoint,
  languages,
  prefs,
  type Config,
} from "../lib/common";
import { entries, merge, parseBackup, parseExample } from "../lib/book";
import { listModels, synthesize, translate, wordDetails } from "../lib/model";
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
    return {
      ...defaults,
      ...(await chrome.storage.local.get("config")).config,
    };
  }
  const title = (c: Config) => {
    const label = c.ui === "en" ? "Translate selection" : "翻译选中文字";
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
      const c = await config();
      const trusted =
        sender.url?.split("#")[0] === chrome.runtime.getURL("options.html");
      switch (m.type) {
        case "prefs":
          return prefs(c);
        case "translate": {
          if (
            typeof m.source !== "string" ||
            !m.source.trim() ||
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
              !Object.hasOwn(languages, m.target)) throw Error("format");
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
          const next = m.config as Config;
          if (!["openai", "claude", "custom"].includes(next.provider)) throw Error("format");
          if (next.provider === "custom" && isRetiredEndpoint(next.base)) throw Error("retiredProvider");
          // Preferences may be saved before credentials are configured.
          await chrome.storage.local.set({ config: next });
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
          return listModels(m.config);
        case "test":
          check(m.config);
          return translate(
            m.config,
            "The network connection is stable.",
            m.config.target,
          );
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
      (err) => reply({ ok: false, error: err.message }),
    );
    return true;
  });
});
