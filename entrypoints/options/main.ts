import "./style.css";
import { createReader } from "../../lib/reader";
import { renderSenses } from "../../lib/senses";
import {
  defaults,
  destination,
  geminiNotice,
  geminiConsentKey,
  geminiTermsURL,
  privacyURL,
  endpoint,
  check,
  explain,
  languages,
  lang,
  rpc,
  type Config,
  type Target,
  type Example,
  type Result,
} from "../../lib/common";
const el = <T extends HTMLElement = HTMLElement>(s: string) =>
  document.querySelector<T>(s)!;
const field = (id: string) =>
  el<HTMLInputElement | HTMLSelectElement>("#" + id);
let saved: Config = { ...defaults },
  draft = { ...saved };
const t = (en: string, zh: string) => (draft.ui === "en" ? en : zh);
function options(id: string, values: string[][]) {
  const select = el<HTMLSelectElement>("#" + id);
  select.replaceChildren(
    ...values.map(([value, label]) => new Option(label, value)),
  );
  select.value = String(draft[id as keyof Config]);
}
function label(id: string, en: string, zh: string) {
  field(id).closest("label")!.firstElementChild!.textContent = t(en, zh);
}
function renderPrivacy() {
  const to = destination(draft) || t("configured API", "配置的 API");
  el("#dataNotice").textContent = t(
    `Translation sends selected text, target language, model ID, and API credentials (if set) to ${to}. Expanding or saving vocabulary may also send the original context, word, and meaning. Load Models sends API credentials without page text. Test Translation sends a sample sentence. Save stores the settings on this device. Use a service authorized to process your text. The service's policies apply.`,
    `翻译会将选中文字、目标语言、Model ID 和 API 凭据（如已填写）发送至 ${to}。展开释义或收藏词汇也可能发送原文上下文、词汇和释义。加载模型会发送 API 凭据，且不包含网页文本。测试翻译会发送示例句。保存会把设置存储在本机。请使用获准处理这些文本的服务，并遵守该服务的政策。`,
  );
  const link = el<HTMLAnchorElement>("#privacyPolicy");
  link.href = privacyURL;
  link.textContent = t("Privacy Policy", "隐私政策");
  const gemini = el<HTMLAnchorElement>("#geminiTerms");
  gemini.hidden = draft.provider !== "gemini";
  gemini.href = geminiTermsURL;
  gemini.textContent = t("Gemini API terms", "Gemini API 条款");
}
function render() {
  const book = location.hash === "#book";
  document.documentElement.lang = draft.ui === "en" ? "en" : "zh-CN";
  document.documentElement.dataset.theme = draft.theme;
  el("#settings").hidden = book;
  el("#book").hidden = !book;
  el("#nb").setAttribute("aria-current", book ? "page" : "false");
  el("#ns").setAttribute("aria-current", book ? "false" : "page");
  el("#book h1").textContent = el("#nb").textContent = t(
    "Vocabulary",
    "生词本",
  );
  el("#settings h1").textContent = el("#ns").textContent = t(
    "Settings",
    "设置",
  );
  document.title = (book ? el("#nb") : el("#ns")).textContent + " · LingoTap";
  const legends = document.querySelectorAll("legend");
  legends[0].textContent = t("Preferences", "偏好设置");
  legends[1].textContent = t("Model connection", "模型连接");
  legends[2].textContent = t("Read aloud", "朗读");
  label("speech", "Voice", "声音");
  label("speechKey", "OpenAI speech API key", "朗读用 OpenAI API Key");
  options("speech", [
    ["system", t("System voice", "系统语音")],
    ["openai", t("OpenAI · AI-generated voice (Marin)", "OpenAI · AI 生成语音（Marin）")],
  ]);
  el("#speechKeyRow").hidden =
    draft.speech !== "openai" || draft.provider === "openai";
  field("speechKey").value = draft.speechKey;
  el("#speechNote").textContent = draft.speech === "system" ? t(
    "System voice plays on this device when a matching local voice is available.",
    "有匹配的本地语音时，系统语音仅在本机朗读。",
  ) : t(
    "Clicking the speaker sends the selected text to OpenAI to generate AI speech. API usage charges apply.",
    "点击喇叭会将选中原文发送给 OpenAI 生成 AI 语音，按 API 用量计费。",
  );
  label("ui", "UI Language", "界面语言");
  label("target", "Default Target Language", "默认目标语言");
  label("theme", "Theme", "主题");
  label("provider", "Provider", "服务商");
  el("#modelLabel").textContent = t("Model", "模型");
  el("#load").textContent = t("Load Models", "加载模型");
  el("#modelToggle").setAttribute(
    "aria-label",
    t("Show models", "显示模型列表"),
  );
  label("key", "API Key", "API 密钥");
  label("base", "API Base URL", "API 基础地址");
  options("ui", [
    ["en", "English"],
    ["zh", "简体中文"],
  ]);
  options("theme", [
    ["dark", t("Dark", "深色")],
    ["light", t("Light", "浅色")],
  ]);
  options(
    "target",
    Object.keys(languages).map((k) => [k, lang(k as Target, draft.ui)]),
  );
  options("provider", [
    ["openai", "OpenAI"],
    ["claude", "Claude (Anthropic)"],
    ["gemini", "Gemini (Google)"],
    ["custom", t("Custom (OpenAI-compatible)", "自定义（兼容 OpenAI）")],
  ]);
  for (const k of ["model", "base", "key"] as const) field(k).value = draft[k];
  el("#baseRow").hidden = draft.provider !== "custom";
  el("#show").textContent =
    el<HTMLInputElement>("#key").type === "password"
      ? t("Show", "显示")
      : t("Hide", "隐藏");
  renderPrivacy();
  el("#save").textContent = t("Save", "保存");
  el("#test").textContent = t("Test Translation", "测试翻译");
  el("#export").textContent = t("Export JSON", "导出 JSON");
  el("#import").textContent = t("Import JSON", "导入 JSON");
  if (book)
    void showBook().catch(
      (e) => (el("#bookStatus").textContent = explain(e, draft.ui)),
    );
}
el("form").oninput = (e) => {
  const f = e.target as HTMLInputElement;
  if (["provider", "key", "base"].includes(f.id)) resetModels();
  if (f.id === "provider" && f.value !== draft.provider) {
    // Only restore credentials that belong to the selected service.
    const restoreKey = f.value === saved.provider &&
      (f.value !== "custom" || destination({ ...draft, provider: "custom" }) === destination(saved));
    draft.key = restoreKey ? saved.key : "";
    draft.model = f.value === saved.provider ? saved.model : "";
  }
  if (f.id === "base" && draft.provider === "custom" &&
      destination(draft) !== destination({ ...draft, base: f.value })) {
    draft.key = "";
    field("key").value = "";
  }
  draft = { ...draft, [f.id]: f.value };
  el("#status").textContent = "";
  if (f.tagName === "SELECT") render();
  else if (f.id === "base") renderPrivacy();
};
el("#show").onclick = () => {
  const key = el<HTMLInputElement>("#key");
  key.type = key.type === "password" ? "text" : "password";
  render();
};
const modelInput = el<HTMLInputElement>("#model");
const listbox = el("#modelList");
const loadButton = el<HTMLButtonElement>("#load");
let models: string[] = [],
  active = -1,
  revision = 0;
function closeModels() {
  listbox.hidden = true;
  modelInput.setAttribute("aria-expanded", "false");
  modelInput.removeAttribute("aria-activedescendant");
  active = -1;
}
function resetModels() {
  revision++;
  models = [];
  closeModels();
  listbox.replaceChildren();
  el("#modelToggle").hidden = true;
  loadButton.disabled = false;
  el("#loadStatus").textContent = "";
}
function choose(id: string) {
  modelInput.value = id;
  draft.model = id;
  el("#status").textContent = "";
  modelInput.focus();
  closeModels();
}
function showModels(query = "") {
  closeModels();
  const matches = models.filter((id) =>
    id.toLowerCase().includes(query.toLowerCase()),
  );
  listbox.replaceChildren(
    ...matches.map((id, index) => {
      const option = document.createElement("div");
      option.id = "model-option-" + index;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      option.textContent = id;
      option.onmousedown = (e) => e.preventDefault();
      option.onclick = () => choose(id);
      return option;
    }),
  );
  listbox.hidden = !matches.length;
  modelInput.setAttribute("aria-expanded", String(!!matches.length));
}
modelInput.oninput = () => showModels(modelInput.value);
modelInput.onclick = () => showModels();
modelInput.onblur = closeModels;
el("#modelToggle").onmousedown = (e) => e.preventDefault();
el("#modelToggle").onclick = () => {
  modelInput.focus();
  if (listbox.hidden) showModels();
  else closeModels();
};
modelInput.onkeydown = (e) => {
  if (e.key === "Escape") {
    closeModels();
    return;
  }
  if (e.key === "Enter" && !listbox.hidden && active >= 0) {
    e.preventDefault();
    choose(listbox.children[active].textContent!);
    return;
  }
  if (!["ArrowDown", "ArrowUp"].includes(e.key) || !models.length) return;
  e.preventDefault();
  if (listbox.hidden) showModels();
  const count = listbox.children.length;
  if (active >= 0)
    listbox.children[active].setAttribute("aria-selected", "false");
  active =
    e.key === "ArrowDown"
      ? (active + 1) % count
      : active <= 0
        ? count - 1
        : active - 1;
  const option = listbox.children[active];
  option.setAttribute("aria-selected", "true");
  modelInput.setAttribute("aria-activedescendant", option.id);
  option.scrollIntoView({ block: "nearest" });
};
loadButton.onclick = async () => {
  resetModels();
  const version = revision,
    c = { ...draft },
    status = el("#loadStatus");
  loadButton.disabled = true;
  try {
    if (c.provider !== "custom" && !c.key.trim()) throw Error("key");
    const url = endpoint(c, "models");
    if (!(await chrome.permissions.request({ origins: [url.origin + "/*"] })))
      throw Error("permission");
    if (version !== revision) return;
    status.textContent = t("Loading models…", "正在加载模型…");
    const ids = await rpc<string[]>("models", { config: c });
    if (version !== revision) return;
    models = ids;
    el("#modelToggle").hidden = false;
    status.textContent = t(
      `Loaded ${ids.length} models.`,
      `已加载 ${ids.length} 个模型。`,
    );
    modelInput.focus();
    modelInput.select();
    showModels();
  } catch (e) {
    if (version === revision)
      status.textContent =
        explain(e, draft.ui) +
        " " +
        t("You can enter a model ID manually.", "也可以手动输入 Model ID。");
  } finally {
    if (version === revision) loadButton.disabled = false;
  }
};
async function submit(test: boolean) {
  const c = { ...draft };
  const button = el<HTMLButtonElement>(test ? "#test" : "#save");
  button.disabled = true;
  try {
    if (test) check(c);
    // A native confirmation keeps the permissions request in the click gesture.
    const confirmGemini = test && c.provider === "gemini" && !geminiAccepted;
    if (confirmGemini && !window.confirm(geminiNotice[draft.ui === "en" ? 0 : 1])) return;
    const origins = new Set<string>();
    if (test || c.provider === "custom" || c.key)
      origins.add(endpoint(c).origin + "/*");
    if (!test && c.speech === "openai") {
      if (!(c.provider === "openai" ? c.key : c.speechKey).trim())
        throw Error("speechKey");
      origins.add("https://api.openai.com/*");
    }
    if (origins.size) {
      if (!(await chrome.permissions.request({ origins: [...origins] })))
        throw Error("permission");
    }
    if (confirmGemini) {
      await rpc("acceptGemini");
      geminiAccepted = true;
    }
    if (test) {
      el("#status").textContent = t("Translating…", "翻译中…");
      el("#status").textContent = (
        await rpc<Result>("test", { config: c })
      ).translation;
    } else {
      await rpc("save", { config: c });
      saved = c;
      el("#status").textContent = t("Settings saved.", "设置已保存。");
    }
  } catch (e) {
    el("#status").textContent = explain(e, draft.ui);
  } finally {
    button.disabled = false;
  }
}
el<HTMLFormElement>("form").onsubmit = (e) => {
  e.preventDefault();
  void submit(false);
};
el("#test").onclick = () => void submit(true);
function node(tag: string, txt: string) {
  const n = document.createElement(tag);
  n.textContent = txt;
  return n;
}
const reader = createReader(() => saved.speech, () => t("Stop reading", "停止朗读"));
async function showBook() {
  const rows = await rpc<Example[]>("book"),
    list = el("#list");
  list.replaceChildren();
  if (!rows.length) {
    list.append(
      node(
        "p",
        t(
          "Your vocabulary is empty. Select text on a page, translate it, then use ＋ beside a word.",
          "生词本为空。选中文字并翻译后，点词汇旁的 ＋ 收藏。",
        ),
      ),
    );
    return;
  }
  const groups = new Map<string, HTMLElement>();
  for (const row of rows.reverse()) {
    const k = row.term.toLowerCase();
    let card = groups.get(k);
    if (!card) {
      card = node("article", "");
      groups.set(k, card);
      card.append(node("h2", row.term));
      list.append(card);
    }
    const pronounce = (text: string) => reader.button(text, row.sourceLanguage ?? "", t("Pronounce ", "朗读 ") + text,
      e => { el("#bookStatus").textContent = explain(e, draft.ui); });
    const meaning = node("p", row.meaning);
    if (row.ipa) meaning.prepend(row.ipa, " ", pronounce(row.term), " · ");
    const quote = node("blockquote", "");
    quote.append(node("p", row.source), node("p", row.translation));
    card.append(meaning, quote);
    if (row.senses) card.append(renderSenses(row.senses, pronounce));
  }
}
el("#export").onclick = async () => {
  try {
    const data = { version: 1, entries: await rpc<Example[]>("book") };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "lingotap-vocabulary.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (e) {
    el("#bookStatus").textContent = explain(e, draft.ui);
  }
};
const file = el<HTMLInputElement>("#file");
el("#import").onclick = () => file.click();
file.onchange = async () => {
  const input = file.files?.[0];
  if (!input) return;
  try {
    const backup = JSON.parse(await input.text());
    const n = await rpc<number>("import", { backup });
    el("#bookStatus").textContent = t(
      `Added ${n} examples.`,
      `新增 ${n} 条例句。`,
    );
    await showBook();
  } catch (e) {
    el("#bookStatus").textContent = explain(
      e instanceof SyntaxError ? Error("backup") : e,
      draft.ui,
    );
  } finally {
    file.value = "";
  }
};
window.onhashchange = () => {
  reader.stop();
  resetModels();
  draft = { ...saved };
  el("#status").textContent = "";
  el("#bookStatus").textContent = "";
  render();
};
let geminiAccepted = false;
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes[geminiConsentKey])
    geminiAccepted = changes[geminiConsentKey].newValue === true;
  if (changes.entries && location.hash === "#book") void showBook();
});
rpc<{ config: Config; geminiAccepted: boolean }>("settings")
  .then(({ config: c, geminiAccepted: accepted }) => {
    geminiAccepted = accepted;
    saved = c;
    draft = { ...c };
    render();
  })
  .catch((e) => (el("#status").textContent = explain(e, draft.ui)));
