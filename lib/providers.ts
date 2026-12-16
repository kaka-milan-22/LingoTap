// Each ID is a separate credential boundary.
function api(
  label: string,
  base: string,
  model: string,
  keys: string,
  catalog: "models" | "manual" | "workspace" = "models",
  protocol: "chat" | "messages" | "gemini" = "chat",
) {
  return { label, base, model, keys, catalog, protocol, streaming: true };
}
export const providers = {
  openai: api(
    "OpenAI",
    "https://api.openai.com/v1",
    "gpt-4o-mini",
    "https://platform.openai.com/api-keys",
  ),
  claude: api(
    "Claude (Anthropic)",
    "https://api.anthropic.com/v1",
    "claude-sonnet-4-6",
    "https://platform.claude.com/keys/api-keys",
    "models",
    "messages",
  ),
  gemini: api(
    "Google Gemini",
    "https://generativelanguage.googleapis.com/v1beta",
    "gemini-3.5-flash-lite",
    "https://aistudio.google.com/apikey",
    "models",
    "gemini",
  ),
  grok: api(
    "Grok (xAI)",
    "https://api.x.ai/v1",
    "grok-4.7",
    "https://console.x.ai/team/default/api-keys",
  ),
  openrouter: api(
    "OpenRouter",
    "https://openrouter.ai/api/v1",
    "openai/gpt-4o-mini",
    "https://openrouter.ai/settings/keys",
  ),
  deepseek: api(
    "DeepSeek",
    "https://api.deepseek.com",
    "deepseek-flash",
    "https://platform.deepseek.com/api_keys",
  ),
  qwen: api(
    "Qwen (Alibaba Cloud)",
    "https://{workspace}.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1",
    "qwen3.8-flash",
    "https://www.alibabacloud.com/help/en/model-studio/get-api-key",
    "workspace",
  ),
  kimi: api(
    "Kimi (Moonshot AI)",
    "https://api.moonshot.ai/v1",
    "kimi-k3.1-pro",
    "https://platform.kimi.ai/docs/get-your-api-key",
  ),
  minimax: api(
    "MiniMax",
    "https://api.minimax.io/v1",
    "MiniMax-M3.1-Flash",
    "https://platform.minimax.io/user-center/basic-information/interface-key",
    "manual",
  ),
  hunyuan: api(
    "Hunyuan (TokenHub)",
    "https://tokenhub.tencentmaas.com/v1",
    "hy4",
    "https://cloud.tencent.com/document/product/1823/130090",
  ),
  custom: api("Custom", "", "", ""),
};
export type Provider = keyof typeof providers;
export function chatOptions(provider: Provider, model: string) {
  if (provider === "openrouter") return { provider: { data_collection: "deny" } };
  if (provider === "deepseek" && model === "deepseek-flash")
    return { thinking: { type: "disabled" } };
  if (provider === "minimax" && /^MiniMax-M(3\.1|4)/.test(model))
    return { reasoning_effort: "low" };
  return {};
}
