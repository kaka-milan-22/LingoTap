import { uiNames, browserUI, tr, type UI, type Message } from "./i18n";
export const languages = {
  "zh-CN": ["Simplified Chinese", "简体中文"],
  "zh-TW": ["Traditional Chinese (Taiwan)", "繁體中文（台灣）"],
  en: ["English", "英语"],
  ja: ["Japanese", "日语"],
  ko: ["Korean", "韩语"],
  es: ["Spanish", "西班牙语"],
  it: ["Italian", "意大利语"],
  fr: ["French", "法语"],
} as const;
export type Target = keyof typeof languages;
export type Prefs = {
  ui: UI;
  target: Target;
  theme: "dark" | "light";
  speech: "system" | "openai";
  destination: string;
};
export type Config = Omit<Prefs, "destination"> & {
  provider: "openai" | "claude" | "custom";
  base: string;
  model: string;
  key: string;
  speechKey: string;
};
const ui = browserUI();
export const defaults: Config = {
  ui,
  target: ui === "en" || ui === "zh" ? "zh-CN" : ui,
  theme: "dark",
  speech: "system",
  speechKey: "",
  provider: "openai",
  base: "",
  model: "gpt-4o-mini",
  key: "",
};
export function destination(c: Config) {
  if (c.provider === "openai") return "OpenAI";
  if (c.provider === "claude") return "Anthropic";
  try {
    return endpoint(c).origin;
  } catch {
    return "";
  }
}
export function prefs(c: Config): Prefs {
  const { ui, target, theme, speech } = c;
  return { ui, target, theme, speech, destination: destination(c) };
}
export const privacyURL = "https://github.com/kaka-milan-22/LingoTap/blob/code/PRIVACY.md";
export function lang(target: Target, ui: Prefs["ui"]) {
  return new Intl.DisplayNames([ui], { type: "language" }).of(target) ?? languages[target][0];
}
export type Word = { term: string; meaning: string };
export type Sense = {
  meaning: string;
  examples: { text: string; translation: string }[];
};
export type Example = Word & {
  source: string;
  translation: string;
  sourceLanguage?: string;
  ipa?: string;
  senses?: Sense[];
};
export function parseSenses(value: unknown, error: string): Sense[] {
  const string = (s: unknown) => typeof s === "string" && s.trim();
  if (!Array.isArray(value) || !value.length || value.length > 3) throw Error(error);
  return value.map((sense) => {
    if (!string(sense?.meaning) || !Array.isArray(sense.examples) ||
        !sense.examples.length || sense.examples.length > 3) throw Error(error);
    return {
      meaning: sense.meaning,
      examples: sense.examples.map((e: Sense["examples"][number]) => {
        if (!string(e?.text) || !string(e.translation)) throw Error(error);
        return { text: e.text, translation: e.translation };
      }),
    };
  });
}
export type Result = {
  translation: string;
  sourceLanguage: string;
  words: (Word & { ipa?: string })[];
};
const providerBase = {
  openai: "https://api.openai.com/v1",
  claude: "https://api.anthropic.com/v1",
};
export function isRetiredEndpoint(base: string) {
  try {
    return new URL(base).hostname.replace(/\.$/, "") === "generativelanguage.googleapis.com";
  } catch {
    return false;
  }
}
export function endpoint(c: Config, resource: string = "chat/completions") {
  let url: URL;
  try {
    url = new URL(c.provider === "custom" ? c.base : providerBase[c.provider]);
  } catch {
    throw Error("base");
  }
  if (c.provider === "custom" && isRetiredEndpoint(c.base)) throw Error("retiredProvider");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    !(url.protocol === "https:" || (local && url.protocol === "http:")) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw Error("base");
  url.pathname = url.pathname.replace(/\/+$/, "") + "/" + resource;
  return url;
}
export function parseConfig(value: unknown): Config {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("format");
  const c = value as Config;
  if (Object.keys(c).some(k => !Object.hasOwn(defaults, k)) ||
      !Object.keys(defaults).every(k => typeof c[k as keyof Config] === "string") ||
      !["openai", "claude", "custom"].includes(c.provider) ||
      !Object.hasOwn(uiNames, c.ui) || !Object.hasOwn(languages, c.target) ||
      !["light", "dark"].includes(c.theme) || !["system", "openai"].includes(c.speech))
    throw Error("format");
  endpoint(c);
  return c;
}
export function check(c: Config) {
  const url = endpoint(c);
  if (!c.model.trim()) throw Error("model");
  if (c.provider !== "custom" && !c.key.trim()) throw Error("key");
  return url;
}
export function identity(e: Pick<Example, "term" | "source">) {
  const norm = (s: string) => s.normalize("NFC").trim().replace(/\s+/gu, " ");
  return JSON.stringify([norm(e.term).toLowerCase(), norm(e.source)]);
}
export async function rpc<T>(
  type: string,
  data: Record<string, unknown> = {},
): Promise<T> {
  const res = await chrome.runtime.sendMessage({ type, ...data });
  if (!res?.ok) throw Error(res?.error || "unknown");
  return res.value;
}
const errors = new Set(["speechKey", "speechLength", "base", "modelList", "model", "key", "permission", "network", "timeout", "auth", "limit", "format", "backup", "unknown", "retiredProvider", "destination", "localVoice", "voice"]);
export function publicError(err: unknown) {
  const code = err instanceof Error ? err.message : "";
  return errors.has(code) || /^HTTP \d{3}$/.test(code) ? code : "unknown";
}
export function explain(err: unknown, ui: Prefs["ui"]) {
  const code = err instanceof Error ? err.message : String(err);
  if (/^HTTP \d{3}$/.test(code)) return code + " · " + tr(ui, "httpHint");
  return tr(ui, errors.has(code) ? `${code}Error` as Message : "unknownError");
}
