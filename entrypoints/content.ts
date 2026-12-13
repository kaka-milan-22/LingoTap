import { tr, uiLocale, type Message } from "../lib/i18n";
import { createReader } from "../lib/reader";
import { renderSenses } from "../lib/senses";
import css from "../lib/overlay.css?inline";
import {
  defaults,
  explain,
  lang,
  languages,
  prefs,
  rpc,
  type Prefs,
  type Result,
  type Sense,
  type Target,
} from "../lib/common";
export default defineContentScript({
  matches: ["http://*/*", "https://*/*"],
  allFrames: true,
  runAt: "document_idle",
  main(ctx) {
    let p = prefs(defaults),
      source = "",
      anchor = { left: 8, top: 8, bottom: 8 },
      version = 0;
    let host: HTMLElement | undefined,
      box: HTMLElement,
      draw: (() => void) | undefined;
    const popupSelector = "div[data-lingotap-popup]";
    const t = (key: Message, value?: string | number) => tr(p.ui, key, value);
    const node = (tag: string, text = "") => {
      const n = document.createElement(tag);
      n.textContent = text;
      return n;
    };
    function btn(label: string, fn: () => void) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.onclick = (event) => { if (event.isTrusted) fn(); };
      return b;
    }
    const reader = createReader(() => p.speech, () => t("stopReading"));
    function close() {
      reader.stop();
      version++;
      host?.remove();
      host = undefined;
      draw = undefined;
    }
    function position() {
      if (!host) return;
      const w = box.offsetWidth,
        h = box.offsetHeight;
      box.style.left =
        Math.max(8, Math.min(anchor.left, innerWidth - w - 8)) + "px";
      box.style.top =
        Math.max(
          8,
          anchor.bottom + h + 14 < innerHeight
            ? anchor.bottom + 6
            : Math.min(innerHeight - h - 8, anchor.top - h - 6),
        ) + "px";
    }
    function paint(view: () => void) {
      if (!host) {
        // Separate installations have isolated scripts but share the frame's DOM.
        if (document.documentElement.querySelector(":scope > " + popupSelector)) return;
        host = node("div");
        host.dataset.lingotapPopup = "";
        host.style.cssText =
          "all:initial!important;display:block!important;position:fixed!important;inset:0 auto auto 0!important;z-index:2147483647!important";
        const root = host.attachShadow({ mode: "closed" }),
          style = node("style", css);
        box = node("div");
        root.append(style, box);
        document.documentElement.append(host);
        box.onmousedown = (e) => {
          if (e.button === 0 && e.target instanceof Element && e.target.closest("button"))
            e.preventDefault();
        };
      }
      draw = view;
      box.className = "box " + p.theme;
      box.lang = uiLocale(p.ui);
      box.replaceChildren();
      view();
      position();
    }
    function split(open = false) {
      paint(() => {
        const bar = node("div");
        bar.className = "split";
        const arrow = btn("▾", () => split(!open));
        arrow.setAttribute(
          "aria-label",
          t("chooseTarget"),
        );
        arrow.setAttribute("aria-expanded", String(open));
        bar.append(
          btn(translateLabel(), () => void run()),
          arrow,
        );
        box.append(bar);
        if (open) {
          const menu = node("div");
          menu.className = "menu";
          for (const target of Object.keys(languages) as Target[])
            menu.append(btn(lang(target, p.ui), () => void run(target)));
          box.append(menu);
        }
      });
    }
    function translateLabel() {
      const label = t("translate") + " · " + lang(p.target, p.ui);
      return p.destination ? label + " → " + p.destination : label;
    }
    function panel() {
      const n = node("div");
      n.className = "result";
      box.append(n);
      return n;
    }
    async function run(target: Target = p.target) {
      // Chrome may populate the voice catalog asynchronously on its first call.
      window.speechSynthesis?.getVoices();
      const id = ++version,
        original = source,
        destination = p.destination;
      paint(() => panel().append(t("translating")));
      try {
        const r = await rpc<Result & { saved: string[]; target: Target }>("translate", {
          source: original,
          target,
          destination,
        });
        if (id !== version) return;
        const saved = new Set(r.saved);
        const details = new Map<string, Promise<Sense[]>>();
        paint(() => {
          const n = panel();
          const report = (e: unknown) => {
            n.append(node("p", explain(e, p.ui)));
            position();
          };
          const pronounce = (text: string) => {
            const button = reader.button(text, r.sourceLanguage, t("pronounce") + text, report);
            button.classList.add("word-read");
            return button;
          };
          n.append(node("p", r.translation));
          if (r.words.length)
            n.append(node("h3", t("keyVocabulary")));
          for (const word of r.words) {
            const row = node("div"),
              name = node("span");
            row.className = "word";
            name.append(node("b", word.term));
            if (word.ipa) {
              const ipa = node("small", word.ipa);
              name.append(" ", ipa, pronounce(word.term));
            }
            name.append(" · " + word.meaning);
            const body = node("div");
            body.className = "word-details";
            body.hidden = true;
            function load() {
              let request = details.get(word.term);
              if (!request) {
                request = rpc<Sense[]>("details", {
                  term: word.term, meaning: word.meaning, source: original, target: r.target, destination,
                }).catch(e => {
                  details.delete(word.term);
                  throw e;
                });
                details.set(word.term, request);
              }
              return request;
            }
            async function expand() {
              body.hidden = false;
              toggle.textContent = "▾";
              toggle.setAttribute("aria-expanded", "true");
              body.textContent = t("loading");
              position();
              try {
                const senses = await load();
                body.replaceChildren(renderSenses(senses, pronounce));
                return senses;
              } catch (e) {
                body.textContent = explain(e, p.ui);
                throw e;
              } finally {
                position();
              }
            }
            const toggle = btn("▸", () => {
              if (body.hidden) void expand().catch(() => {});
              else {
                body.hidden = true;
                toggle.textContent = "▸";
                toggle.setAttribute("aria-expanded", "false");
                position();
              }
            });
            toggle.setAttribute("aria-label", t("meanings") + word.term);
            toggle.setAttribute("aria-expanded", "false");
            const add = btn(saved.has(word.term) ? "✓" : "＋", async () => {
              add.disabled = true;
              try {
                const senses = await expand();
                await rpc("collect", {
                  entry: {
                    senses,
                    ipa: word.ipa,
                    sourceLanguage: r.sourceLanguage,
                    term: word.term,
                    meaning: word.meaning,
                    source: original,
                    translation: r.translation,
                  },
                });
                saved.add(word.term);
                add.textContent = "✓";
                add.setAttribute("aria-label", t("saved"));
              } catch (e) {
                add.disabled = false;
                n.append(node("p", explain(e, p.ui)));
              }
              position();
            });
            add.disabled = saved.has(word.term);
            add.setAttribute(
              "aria-label",
              add.disabled
                ? t("saved")
                : t("saveTerm") + word.term,
            );
            row.append(toggle, name, add);
            n.append(row, body);
          }
          n.append(reader.button(original, r.sourceLanguage, t("readOriginal"), report));
        });
      } catch (e) {
        if (id !== version) return;
        paint(() => panel().append(explain(e, p.ui)));
      }
    }
    function selected() {
      const sel = window.getSelection();
      if (!sel?.rangeCount || sel.isCollapsed || !sel.toString().trim()) return;
      return {
        source: sel.toString().trim(),
        rect: sel.getRangeAt(0).getBoundingClientRect(),
      };
    }
    async function activate(
      text: string,
      rect: typeof anchor | undefined,
      now: boolean,
    ) {
      close();
      const id = version;
      source = text;
      if (rect) anchor = rect;
      try {
        const latest = await rpc<Prefs>("prefs");
        if (id !== version) return;
        p = latest;
        if (now) void run();
        else split();
      } catch {
        if (id === version) close();
      }
    }
    function selection() {
      const s = selected();
      if (s) void activate(s.source, s.rect, false);
    }
    ctx.addEventListener(
      document,
      "click",
      (e) => {
        if ((e as MouseEvent).button !== 0 ||
            (e.target instanceof Element && e.target.matches(popupSelector))) return;
        const s = selected();
        if (s) void activate(s.source, s.rect, false);
        else close();
      },
      true,
    );
    ctx.addEventListener(
      document,
      "keyup",
      (e) => {
        if (
          (e as KeyboardEvent).shiftKey &&
          (e as KeyboardEvent).key.startsWith("Arrow")
        )
          selection();
      },
      true,
    );
    ctx.addEventListener(
      document,
      "contextmenu",
      (e) => {
        anchor = {
          left: (e as MouseEvent).clientX,
          top: (e as MouseEvent).clientY,
          bottom: (e as MouseEvent).clientY,
        };
      },
      true,
    );
    ctx.addEventListener(window, "resize", position);
    const onMessage = (m: any, sender: chrome.runtime.MessageSender) => {
      if (ctx.isInvalid) return;
      if (!sender.id || sender.id !== chrome.runtime.id || sender.tab || !m) return;
      if (m.type === "context" && typeof m.source === "string" && m.source.trim()) void activate(m.source, selected()?.rect, true);
      if (m.type === "updated" && m.prefs && typeof m.prefs.destination === "string") {
        if (m.prefs.destination !== p.destination) close();
        p = m.prefs;
        if (draw) paint(draw);
      }
    };
    chrome.runtime.onMessage.addListener(onMessage);
    ctx.onInvalidated(() => {
      chrome.runtime.onMessage.removeListener(onMessage);
      close();
    });
  },
});
