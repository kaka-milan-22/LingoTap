import { tr, uiLocale, uiNames, type Message } from "../../lib/i18n";
import "./style.css";
import { createReader } from "../../lib/reader";
import { renderSenses } from "../../lib/senses";
import {
  defaults,
  destination,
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
const t = (key: Message, value?: string | number) => tr(draft.ui, key, value);
function options(id: string, values: string[][]) {
  const select = el<HTMLSelectElement>("#" + id);
  select.replaceChildren(
    ...values.map(([value, label]) => new Option(label, value)),
  );
  select.value = String(draft[id as keyof Config]);
}
function label(id: string, key: Message) {
  field(id).closest("label")!.firstElementChild!.textContent = t(key);
}
function renderPrivacy() {
  const to = destination(draft) || t("configuredApi");
  el("#dataNotice").textContent = t("dataNotice", to);
  const link = el<HTMLAnchorElement>("#privacyPolicy");
  link.href = privacyURL;
  link.textContent = t("privacyPolicy");
}
function render() {
  const book = location.hash === "#book";
  document.documentElement.lang = uiLocale(draft.ui);
  document.documentElement.dataset.theme = draft.theme;
  el("#settings").hidden = book;
  el("#book").hidden = !book;
  el("#nb").setAttribute("aria-current", book ? "page" : "false");
  el("#ns").setAttribute("aria-current", book ? "false" : "page");
  el("#book h1").textContent = el("#nb").textContent = t("vocabulary");
  el("#settings h1").textContent = el("#ns").textContent = t("settings");
  document.title = (book ? el("#nb") : el("#ns")).textContent + " · LingoTap";
  const legends = document.querySelectorAll("legend");
  legends[0].textContent = t("preferences");
  legends[1].textContent = t("connection");
  legends[2].textContent = t("readAloud");
  label("speech", "voice");
  label("speechKey", "speechKey");
  options("speech", [
    ["system", t("systemVoice")],
    ["openai", t("aiVoice")],
  ]);
  el("#speechKeyRow").hidden =
    draft.speech !== "openai" || draft.provider === "openai";
  field("speechKey").value = draft.speechKey;
  el("#speechNote").textContent = draft.speech === "system" ? t("systemNotice") : t("aiNotice");
  label("ui", "uiLanguage");
  label("target", "defaultTarget");
  label("theme", "theme");
  label("provider", "provider");
  el("#modelLabel").textContent = t("model");
  el("#load").textContent = t("loadModels");
  el("#modelToggle").setAttribute(
    "aria-label",
    t("showModels"),
  );
  label("key", "apiKey");
  label("base", "baseUrl");
  options("ui", Object.entries(uiNames));
  options("theme", [
    ["dark", t("dark")],
    ["light", t("light")],
  ]);
  options(
    "target",
    Object.keys(languages).map((k) => [k, lang(k as Target, draft.ui)]),
  );
  options("provider", [
    ["openai", "OpenAI"],
    ["claude", "Claude (Anthropic)"],
    ["custom", t("custom")],
  ]);
  for (const k of ["model", "base", "key"] as const) field(k).value = draft[k];
  el("#baseRow").hidden = draft.provider !== "custom";
  el("#show").textContent =
    el<HTMLInputElement>("#key").type === "password"
      ? t("show")
      : t("hide");
  renderPrivacy();
  el("#save").textContent = t("save");
  el("#test").textContent = t("testTranslation");
  el("#export").textContent = t("exportJson");
  el("#import").textContent = t("importJson");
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
  if (f.id === "target") {
    const target = draft.target;
    void chrome.storage.local.set({ defaultTarget: target }).then(() => {
      saved.target = target;
    }).catch((error) => {
      if (draft.target !== target) return;
      draft.target = saved.target;
      render();
      el("#status").textContent = explain(error, draft.ui);
    });
  }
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
    status.textContent = t("loadingModels");
    const ids = await rpc<string[]>("models", { config: c });
    if (version !== revision) return;
    models = ids;
    el("#modelToggle").hidden = false;
    status.textContent = t("modelsLoaded", ids.length);
    modelInput.focus();
    modelInput.select();
    showModels();
  } catch (e) {
    if (version === revision)
      status.textContent =
        explain(e, draft.ui) +
        " " +
        t("manualModel");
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
    if (test) {
      el("#status").textContent = t("translating");
      el("#status").textContent = (
        await rpc<Result>("test", { config: c })
      ).translation;
    } else {
      await rpc("save", { config: c });
      saved = { ...c, target: saved.target };
      el("#status").textContent = t("settingsSaved");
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
const reader = createReader(() => saved.speech, () => t("stopReading"));
async function showBook() {
  const rows = await rpc<Example[]>("book"),
    list = el("#list");
  list.replaceChildren();
  if (!rows.length) {
    list.append(
      node(
        "p",
        t("emptyBook"),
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
    const pronounce = (text: string) => reader.button(text, row.sourceLanguage ?? "", t("pronounce") + text,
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
    el("#bookStatus").textContent = t("examplesAdded", n);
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
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.defaultTarget) {
    const target = changes.defaultTarget.newValue;
    if (typeof target === "string" && Object.hasOwn(languages, target)) {
      draft.target = saved.target = target as Target;
      field("target").value = target;
    }
  }
  if (area === "local" && changes.entries && location.hash === "#book") void showBook();
});
rpc<{ config: Config }>("settings")
  .then(({ config: c }) => {
    saved = c;
    draft = { ...c };
    render();
  })
  .catch((e) => (el("#status").textContent = explain(e, draft.ui)));
