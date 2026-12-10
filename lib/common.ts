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
  ui: "en" | "zh";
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
export const defaults: Config = {
  ui: "en",
  target: "zh-CN",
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
  return languages[target][ui === "en" ? 0 : 1];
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
      !["en", "zh"].includes(c.ui) || !Object.hasOwn(languages, c.target) ||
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
const messages: Record<string, [string, string]> = {
  speechKey: [
    "Enter an OpenAI API key for read-aloud in Settings.",
    "请在设置中填写用于朗读的 OpenAI API Key。",
  ],
  speechLength: [
    "Select up to 4,096 characters for AI read-aloud.",
    "AI 朗读每次最多支持 4096 个字符，请缩短选区。",
  ],
  base: [
    "Enter an HTTPS API base URL, or HTTP on localhost. Include the API path, such as /v1.",
    "请输入 HTTPS API Base URL，本机可使用 HTTP。请包含 /v1 等 API 路径。",
  ],
  modelList: [
    "The service did not return a usable model list.",
    "服务未返回可用的模型列表。",
  ],
  model: [
    "Enter the model ID used by your service.",
    "请输入服务支持的 Model ID。",
  ],
  key: [
    "Enter the API key for the selected provider in Settings.",
    "请在设置中填写当前服务商的 API Key。",
  ],
  permission: [
    "Allow access to this API host in Settings, then save.",
    "请在设置中允许访问该 API 地址并保存。",
  ],
  network: [
    "Connection failed. Check the base URL, network and local service.",
    "连接失败。请检查服务地址、网络和本地服务状态。",
  ],
  timeout: [
    "Request timed out. Retry or select a faster model.",
    "请求超时。请重试或更换模型。",
  ],
  auth: [
    "Authentication failed. Check your API key and model access.",
    "鉴权失败。请检查 API Key 和模型权限。",
  ],
  limit: [
    "Rate or quota limit reached. Check your quota or retry later.",
    "已触及速率或额度限制。请检查额度或稍后重试。",
  ],
  format: [
    "Invalid model response. Try a model that can return JSON.",
    "模型返回格式错误。请更换支持 JSON 输出的模型。",
  ],
  backup: [
    "Invalid backup. Choose a version 1 LingoTap vocabulary JSON file.",
    "备份无效。请选择版本为 1 的 LingoTap 生词本 JSON 文件。",
  ],
  unknown: [
    "Operation failed. Reload the page and retry.",
    "操作失败。请刷新后重试。",
  ],
  retiredProvider: ["Choose a supported API endpoint in Settings.", "请在设置中选择受支持的 API 地址。"],
  destination: [
    "The translation destination changed or is missing. Check Settings and select the text again.",
    "翻译发送目标已更改或尚未配置。请检查设置并重新划词。",
  ],
  localVoice: [
    "No local system voice matches this language. Install a local voice and try again.",
    "没有匹配此语言的本地系统语音。请安装本地语音后重试。",
  ],
  voice: [
    "Speech unavailable. Check the installed system voices.",
    "朗读不可用。请检查系统语音。",
  ],
};
export function publicError(err: unknown) {
  const code = err instanceof Error ? err.message : "";
  return Object.hasOwn(messages, code) || /^HTTP \d{3}$/.test(code) ? code : "unknown";
}
export function explain(err: unknown, ui: Prefs["ui"]) {
  const code = err instanceof Error ? err.message : String(err);
  return /^HTTP \d{3}$/.test(code)
    ? code +
        (ui === "en"
          ? " · Check the API path and model ID."
          : " · 请检查 API 路径和模型 ID。")
    : (messages[code] || messages.unknown)[ui === "en" ? 0 : 1];
}
