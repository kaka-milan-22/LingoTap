import { providers, type Provider } from "./providers";
import { uiNames, browserUI, tr, type UI, type Message } from "./i18n";
export const languages = {
  "zh-CN": ["Simplified Chinese", "简体中文"],
  th: ["Thai", "泰语"],
  en: ["English", "英语"],
  ja: ["Japanese", "日语"],
  ko: ["Korean", "韩语"],
  es: ["Spanish", "西班牙语"],
  it: ["Italian", "意大利语"],
  fr: ["French", "法语"],
} as const;
export type Target = keyof typeof languages;
export function normalizeTargetOrder(value?: unknown): Target[] {
  const order = new Set<Target>();
  if (Array.isArray(value)) {
    for (const code of value)
      if (typeof code === "string" && Object.hasOwn(languages, code)) order.add(code as Target);
  }
  for (const code of Object.keys(languages)) order.add(code as Target);
  return [...order];
}
export type Prefs = {
  ui: UI;
  target: Target;
  theme: "dark" | "light";
  speech: "system" | "openai";
  destination: string;
  local?: boolean;
  rate?: number;
  voice?: string;
};
export type Config = Omit<Prefs, "destination"> & {
  provider: Provider;
  stream?: boolean;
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
  if (c.local) return "Chrome Local AI";
  if (c.provider === "claude") return "Anthropic";
  if (c.provider !== "custom" && c.provider !== "qwen") return providers[c.provider]?.label ?? "";
  try {
    return endpoint(c).origin;
  } catch {
    return "";
  }
}
export function prefs(c: Config): Prefs {
  const { ui, target, theme, speech } = c;
  return {
    ui,
    target,
    theme,
    speech: c.local ? "system" : speech,
    destination: destination(c),
    ...(c.local && { local: true }),
    rate: c.rate,
    voice: c.voice,
  };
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
  target?: Target | "zh-TW"; // Legacy backup metadata only.
  ipa?: string;
  senses?: Sense[];
  mastered?: boolean;
};
export function parseSenses(value: unknown, error: string): Sense[] {
  const string = (s: unknown) => typeof s === "string" && s.trim();
  if (!Array.isArray(value) || !value.length || value.length > 3) throw Error(error);
  return value.map((sense) => {
    if (
      !string(sense?.meaning) ||
      !Array.isArray(sense.examples) ||
      !sense.examples.length ||
      sense.examples.length > 3
    )
      throw Error(error);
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
  words: (Word & { ipa?: string; start?: number; end?: number })[];
};
export function isGeminiEndpoint(base: string) {
  try {
    return new URL(base).hostname.replace(/\.$/, "") === "generativelanguage.googleapis.com";
  } catch {
    return false;
  }
}
export function endpoint(c: Config, resource: string = "chat/completions") {
  let url: URL;
  if (c.local || !Object.hasOwn(providers, c.provider)) throw Error("destination");
  if (
    c.provider === "qwen" &&
    !/^https:\/\/[a-z0-9-]+\.(ap-southeast-1|cn-beijing)\.maas\.aliyuncs\.com\/compatible-mode\/v1\/?$/.test(
      c.base,
    )
  )
    throw Error("workspace");
  try {
    url = new URL(
      c.provider === "custom" || c.provider === "qwen" ? c.base : providers[c.provider].base,
    );
    if (c.provider === "qwen" && resource === "models") url.pathname = "/api/v1";
  } catch {
    throw Error("base");
  }
  if (c.provider === "custom" && isGeminiEndpoint(c.base)) throw Error("chooseGemini");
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
  if (
    Object.keys(c).some(
      (k) => !Object.hasOwn(defaults, k) && !["local", "rate", "voice", "stream"].includes(k),
    ) ||
    (c.local !== undefined && typeof c.local !== "boolean") ||
    (c.stream !== undefined && typeof c.stream !== "boolean") ||
    (c.voice !== undefined && (typeof c.voice !== "string" || c.voice.length > 512)) ||
    (c.rate !== undefined && (!Number.isFinite(c.rate) || c.rate < 0.5 || c.rate > 2)) ||
    !Object.keys(defaults).every((k) => typeof c[k as keyof Config] === "string") ||
    !Object.hasOwn(providers, c.provider) ||
    !Object.hasOwn(uiNames, c.ui) ||
    !Object.hasOwn(languages, c.target) ||
    !["light", "dark"].includes(c.theme) ||
    !["system", "openai"].includes(c.speech)
  )
    throw Error("format");
  if (!c.local) endpoint(c);
  return c;
}
export function requireModel(c: Config) {
  if (!c.local && !c.model?.trim()) throw Error("model");
}
export function check(c: Config) {
  requireModel(c);
  const url = endpoint(c);
  if (c.provider !== "custom" && !c.key.trim()) throw Error("key");
  return url;
}
const norm = (s: string) => s.normalize("NFC").trim().replace(/\s+/gu, " ");
export const wordKey = (term: string) => norm(term).toLowerCase();
export function identity(e: Pick<Example, "term" | "source">) {
  return JSON.stringify([wordKey(e.term), norm(e.source)]);
}
export async function rpc<T>(type: string, data: Record<string, unknown> = {}): Promise<T> {
  const res = await chrome.runtime.sendMessage({ type, ...data });
  if (!res?.ok) throw Error(res?.error || "unknown");
  return res.value;
}
const errors = new Set([
  "geminiBlocked",
  "workspace",
  "blocked",
  "unavailable",
  "unsupported",
  "download",
  "disk",
  "oldChrome",
  "detect",
  "tooLong",
  "sameLanguage",
  "speechKey",
  "speechLength",
  "base",
  "modelUnavailable",
  "modelList",
  "model",
  "key",
  "permission",
  "network",
  "timeout",
  "auth",
  "limit",
  "format",
  "backup",
  "unknown",
  "chooseGemini",
  "destination",
  "localVoice",
  "voice",
]);
export function publicError(err: unknown) {
  const code = err instanceof Error ? err.message : "";
  return errors.has(code) || /^HTTP \d{3}$/.test(code) ? code : "unknown";
}
export function explain(err: unknown, ui: Prefs["ui"]) {
  const code = err instanceof Error ? err.message : String(err);
  if (/^HTTP \d{3}$/.test(code)) return code + " · " + tr(ui, "httpHint");
  return tr(ui, errors.has(code) ? (`${code}Error` as Message) : "unknownError");
}
