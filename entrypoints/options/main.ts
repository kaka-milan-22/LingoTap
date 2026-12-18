import { providers, type Provider } from "../../lib/providers";
import { tr, uiLocale, uiNames, type Message } from "../../lib/i18n";
import "./style.css";
import { createReader } from "../../lib/reader";
import { renderSenses } from "../../lib/senses";
import { createTargetOrder } from "./target-order";
import {
  wordKey,
  defaults,
  destination,
  privacyURL,
  endpoint,
  check,
  requireModel,
  explain,
  languages,
  rpc,
  type Config,
  type Target,
  type Example,
  type Result,
} from "../../lib/common";
const el = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
el("#version").textContent = `v${chrome.runtime.getManifest().version}`;
const field = (id: string) => el<HTMLInputElement | HTMLSelectElement>("#" + id);
let saved: Config = { ...defaults },
  draft = { ...saved };
const t = (key: Message, value?: string | number) => tr(draft.ui, key, value);
const targetOrder = createTargetOrder(() => draft);
function options(id: string, values: string[][]) {
  const select = el<HTMLSelectElement>("#" + id);
  select.replaceChildren(...values.map(([value, label]) => new Option(label, value)));
  select.value = String(draft[id as keyof Config]);
}
function label(id: string, key: Message) {
  field(id).closest("label")!.querySelector("span")!.textContent = t(key);
}
function renderPrivacy() {
  const to = destination(draft) || t("configuredApi");
  el("#dataNotice").textContent = t("dataNotice", to);
  const terms = el("#geminiTerms");
  terms.hidden = draft.provider !== "gemini" || !!draft.local;
  el("#geminiNotice").textContent = t("geminiNotice");
  const link = el<HTMLAnchorElement>("#privacyPolicy");
  link.href = privacyURL;
  link.textContent = t("privacyPolicy");
}
function refreshVoices() {
  const voices = (window.speechSynthesis?.getVoices() ?? []).filter((v) => v.localService);
  options("voice", [
    ["", t("auto")],
    ...voices.map((v) => [v.voiceURI, v.name + " · " + v.lang] as [string, string]),
  ]);
  field("voice").value = voices.some((v) => v.voiceURI === draft.voice) ? draft.voice! : "";
}
window.speechSynthesis?.addEventListener("voiceschanged", refreshVoices);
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
  label("engine", "engine");
  label("rate", "speed");
  label("voice", "localVoice");
  label("stream", "stream");
  el<HTMLInputElement>("#search").placeholder = t("search");
  field("search").setAttribute("aria-label", t("search"));
  label("speech", "voice");
  label("speechKey", "speechKey");
  options("speech", [
    ["system", t("systemVoice")],
    ["openai", t("aiVoice")],
  ]);
  el("#speechKeyRow").hidden = draft.speech !== "openai" || draft.provider === "openai";
  field("speechKey").value = draft.speechKey;
  el("#speechNote").textContent = draft.speech === "system" ? t("systemNotice") : t("aiNotice");
  label("ui", "uiLanguage");
  el("#targetLabel").textContent = t("defaultTarget");
  label("theme", "theme");
  label("provider", "provider");
  el("#modelLabel").textContent = t("model") + " *";
  el("#load").textContent = t("loadModels");
  el("#modelToggle").setAttribute("aria-label", t("showModels"));
  label("key", "apiKey");
  label("base", "baseUrl");
  options("ui", Object.entries(uiNames));
  options("theme", [
    ["dark", t("dark")],
    ["light", t("light")],
  ]);
  targetOrder.render();
  const local = !!draft.local;
  options("engine", [
    ["local", "Chrome Local AI · " + t("free")],
    ["cloud", t("cloud")],
  ]);
  field("engine").value = local ? "local" : "cloud";
  el("#engineNote").textContent = t(local ? "onDevice" : "cloudNote");
  el("#cloud").hidden = local;
  el("#test").hidden = local;
  el("#speechRow").hidden = local;
  el("#voiceRow").hidden = !local && draft.speech !== "system";
  if (local) {
    el("#speechKeyRow").hidden = true;
    el("#speechNote").textContent = t("systemNotice");
  }
  options(
    "rate",
    [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map((n) => [String(n), n + "×"]),
  );
  field("rate").value = String(draft.rate ?? 1);
  refreshVoices();
  options(
    "provider",
    Object.entries(providers).map(([id, v]) => [id, id === "custom" ? t("custom") : v.label]),
  );
  const info = providers[draft.provider];
  const link = el<HTMLAnchorElement>("#getKey");
  link.hidden = !info.keys;
  link.href = info.keys;
  link.textContent = t("getKey") + " · " + info.label;
  el<HTMLInputElement>("#stream").checked = !!draft.stream;
  el("#load").hidden = info.catalog === "manual";
  el("#loadStatus").textContent = info.catalog === "manual" ? t("manualModel") : "";
  for (const k of ["model", "base", "key"] as const) field(k).value = draft[k];
  el("#baseRow").hidden = !["qwen", "custom"].includes(draft.provider);
  el<HTMLInputElement>("#base").placeholder =
    draft.provider === "qwen" ? providers.qwen.base : "https://example.com/v1";
  el("#show").textContent =
    el<HTMLInputElement>("#key").type === "password" ? t("show") : t("hide");
  renderPrivacy();
  validateModel();
  el("#save").textContent = t("save");
  el("#test").textContent = t("testTranslation");
  el("#export").textContent = t("exportJson");
  el("#import").textContent = t("importJson");
  if (book) void showBook().catch((e) => (el("#bookStatus").textContent = explain(e, draft.ui)));
}
el("form").oninput = (e) => {
  const f = e.target as HTMLInputElement;
  if (["provider", "key", "base", "engine"].includes(f.id)) resetModels();
  if (f.id === "engine") {
    const local = f.value === "local";
    if (local)
      draft = {
        ...saved,
        ui: draft.ui,
        target: draft.target,
        theme: draft.theme,
        voice: draft.voice,
        rate: draft.rate,
      };
    draft.local = local;
    el("#status").textContent = "";
    render();
    return;
  }
  if (f.id === "provider" && f.value !== draft.provider) {
    // Only restore credentials that belong to the selected service.
    const restoreKey = f.value === saved.provider;
    draft.base = restoreKey ? saved.base : "";
    el<HTMLInputElement>("#key").type = "password";
    draft.key = restoreKey ? saved.key : "";
    draft.model = restoreKey ? saved.model : providers[f.value as Provider].model;
  }
  if (
    f.id === "base" &&
    ["custom", "qwen"].includes(draft.provider) &&
    destination({ ...draft, local: false }) !==
      destination({ ...draft, local: false, base: f.value })
  ) {
    draft.key = "";
    field("key").value = "";
  }
  draft = {
    ...draft,
    [f.id]: f.id === "rate" ? Number(f.value) : f.id === "stream" ? f.checked : f.value,
  };
  el("#status").textContent = "";
  if (f.id === "model") validateModel();
  if (f.id === "target") {
    const target = draft.target;
    void chrome.storage.local
      .set({ defaultTarget: target })
      .then(() => {
        saved.target = target;
      })
      .catch((error) => {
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
let submitting = false;
function validateModel() {
  const missing = !draft.local && !draft.model.trim();
  modelInput.required = !draft.local;
  modelInput.setAttribute("aria-invalid", String(missing));
  const hint = el("#modelHint");
  hint.hidden = !missing;
  hint.textContent = missing ? t("modelError") : "";
  el<HTMLButtonElement>("#test").disabled = missing || submitting;
  el<HTMLButtonElement>("#save").disabled = missing || submitting;
}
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
  validateModel();
  el("#status").textContent = "";
  modelInput.focus();
  closeModels();
}
function showModels(query = "") {
  closeModels();
  const matches = models.filter((id) => id.toLowerCase().includes(query.toLowerCase()));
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
  if (active >= 0) listbox.children[active].setAttribute("aria-selected", "false");
  active = e.key === "ArrowDown" ? (active + 1) % count : active <= 0 ? count - 1 : active - 1;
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
    const { ids, preferred } = await rpc<{ ids: string[]; preferred?: string }>("models", {
      config: c,
    });
    if (version !== revision) return;
    models = ids;
    el("#modelToggle").hidden = false;
    status.textContent = t("modelsLoaded", ids.length);
    // Respect edits made while the catalog was in flight. Only Save persists the choice.
    if (modelInput.value !== c.model) return;
    if (preferred) choose(preferred);
    else {
      modelInput.focus();
      modelInput.select();
      showModels();
    }
  } catch (e) {
    if (version === revision) status.textContent = explain(e, draft.ui) + " " + t("manualModel");
  } finally {
    if (version === revision) loadButton.disabled = false;
  }
};
async function submit(test: boolean) {
  if (submitting) return;
  const c = { ...draft };
  submitting = true;
  validateModel();
  try {
    requireModel(c);
    if (test) check(c);
    const origins = new Set<string>();
    if (!c.local && (test || c.provider === "custom" || c.provider === "qwen" || c.key))
      origins.add(endpoint(c).origin + "/*");
    if (!test && !c.local && c.speech === "openai") {
      if (!(c.provider === "openai" ? c.key : c.speechKey).trim()) throw Error("speechKey");
      origins.add("https://api.openai.com/*");
    }
    if (origins.size) {
      if (!(await chrome.permissions.request({ origins: [...origins] }))) throw Error("permission");
    }
    if (test) {
      el("#status").textContent = t("translating");
      el("#status").textContent = (await rpc<Result>("test", { config: c })).translation;
    } else {
      await rpc("save", { config: c });
      saved = { ...c, target: saved.target };
      el("#status").textContent = t("settingsSaved");
    }
  } catch (e) {
    el("#status").textContent = explain(e, draft.ui);
  } finally {
    submitting = false;
    validateModel();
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
const reader = createReader(() => saved, t);
window.addEventListener("pagehide", reader.stop);
field("search").oninput = () =>
  void showBook().catch((e) => (el("#bookStatus").textContent = explain(e, draft.ui)));
let bookRevision = 0;
async function showBook() {
  reader.stop();
  const revision = ++bookRevision;
  const query = field("search").value.trim().toLocaleLowerCase();
  const rows = (await rpc<Example[]>("book")).filter(
      (e) =>
        !query ||
        [e.term, e.meaning, e.source, e.translation].some((s) =>
          s.toLocaleLowerCase().includes(query),
        ),
    ),
    list = el("#list");
  if (revision !== bookRevision) return;
  list.replaceChildren();
  if (!rows.length) {
    list.append(node("p", query ? t("noMatch") : t("emptyBook")));
    return;
  }
  const groups = new Map<string, HTMLElement>();
  for (const row of rows.reverse()) {
    const k = wordKey(row.term);
    let card = groups.get(k);
    if (!card) {
      card = node("article", "");
      groups.set(k, card);
      const del = document.createElement("button");
      del.textContent = t("remove");
      del.onclick = async () => {
        if (!confirm(t("confirmRemove", row.term))) return;
        try {
          await rpc("removeWord", { term: row.term });
          await showBook();
        } catch (e) {
          el("#bookStatus").textContent = explain(e, draft.ui);
        }
      };
      const heading = node("div", "");
      heading.className = "word-heading";
      heading.append(node("h2", row.term), del);
      card.append(heading);
      list.append(card);
    }
    const pronounce = (text: string) =>
      reader.button(text, row.sourceLanguage ?? "", t("pronounce") + text, (e) => {
        el("#bookStatus").textContent = explain(e, draft.ui);
      });
    const meaning = node("p", row.meaning);
    meaning.prepend(row.ipa ? row.ipa + " " : "", pronounce(row.term), " · ");
    const quote = node("blockquote", "");
    quote.append(node("p", row.source), node("p", row.translation));
    quote.append(pronounce(row.source));
    const mark = document.createElement("button");
    mark.textContent = t(row.mastered ? "review" : "master");
    mark.onclick = async () => {
      try {
        await rpc("master", {
          term: row.term,
          language: row.sourceLanguage,
          mastered: !row.mastered,
        });
        await showBook();
      } catch (e) {
        el("#bookStatus").textContent = explain(e, draft.ui);
      }
    };
    quote.append(mark);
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
      targetOrder.render();
    }
  }
  if (area === "local" && changes.targetOrder) targetOrder.sync(changes.targetOrder.newValue);
  if (area === "local" && changes.entries && location.hash === "#book") void showBook();
});
rpc<{ config: Config; targetOrder?: Target[] }>("settings")
  .then(({ config: c, targetOrder: order }) => {
    saved = c;
    draft = { ...c };
    targetOrder.init(order);
    render();
  })
  .catch((e) => (el("#status").textContent = explain(e, draft.ui)));
