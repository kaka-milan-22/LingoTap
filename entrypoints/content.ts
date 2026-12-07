import { createReader } from "../lib/reader";
import { renderSenses } from "../lib/senses";
import css from "../lib/overlay.css?inline";
import {
  defaults,
  explain,
  geminiNotice,
  geminiTermsURL,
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
    const t = (en: string, zh: string) => (p.ui === "en" ? en : zh);
    const node = (tag: string, text = "") => {
      const n = document.createElement(tag);
      n.textContent = text;
      return n;
    };
    function btn(label: string, fn: () => void) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.onclick = fn;
      return b;
    }
    const reader = createReader(() => p.speech, () => t("Stop reading", "停止朗读"));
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
      draw = view;
      if (!host) {
        host = node("div");
        host.style.cssText =
          "all:initial!important;display:block!important;position:fixed!important;inset:0 auto auto 0!important;z-index:2147483647!important";
        const root = host.attachShadow({ mode: "closed" }),
          style = node("style", css);
        box = node("div");
        root.append(style, box);
        document.documentElement.append(host);
        box.onmousedown = (e) => {
          if ((e as PointerEvent).button === 0) e.preventDefault();
        };
      }
      box.className = "box " + p.theme;
      box.lang = p.ui === "en" ? "en" : "zh-CN";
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
          t("Choose target language", "选择目标语言"),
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
      const label = t("Translate", "翻译");
      return p.destination ? label + " → " + p.destination : label;
    }
    function confirmGemini(target?: Target) {
      paint(() => {
        const n = panel();
        const terms = document.createElement("a");
        terms.href = geminiTermsURL;
        terms.target = "_blank";
        terms.rel = "noopener noreferrer";
        terms.textContent = t("Gemini API terms", "Gemini API 条款");
        const accept = btn(t("Continue with Google Gemini", "继续使用 Google Gemini"), async () => {
          accept.disabled = true;
          const id = version;
          try {
            await rpc("acceptGemini");
            if (id === version) void run(target, true);
          } catch (e) {
            if (id === version) paint(() => panel().append(explain(e, p.ui)));
          }
        });
        n.append(node("p", geminiNotice[p.ui === "en" ? 0 : 1]), terms);
        const actions = node("p");
        actions.append(accept, " ", btn(t("Cancel", "取消"), close));
        n.append(actions);
      });
    }
    function panel() {
      const n = node("div");
      n.className = "result";
      box.append(n);
      return n;
    }
    async function run(target?: Target, confirmed = false) {
      if (!confirmed && !p.geminiConsent) {
        confirmGemini(target);
        return;
      }
      // Chrome may populate the voice catalog asynchronously on its first call.
      window.speechSynthesis?.getVoices();
      const id = ++version,
        original = source,
        destination = confirmed ? "Google Gemini" : p.destination;
      paint(() => panel().append(t("Translating…", "翻译中…")));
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
            const button = reader.button(text, r.sourceLanguage, t("Pronounce ", "朗读 ") + text, report);
            button.classList.add("word-read");
            return button;
          };
          n.append(node("p", r.translation));
          if (r.words.length)
            n.append(node("h3", t("Key vocabulary", "重点词汇")));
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
              body.textContent = t("Loading…", "加载中…");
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
            toggle.setAttribute("aria-label", t("Meanings and examples for ", "释义和例句 ") + word.term);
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
                add.setAttribute("aria-label", t("Saved", "已收藏"));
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
                ? t("Saved", "已收藏")
                : t("Save ", "收藏 ") + word.term,
            );
            row.append(toggle, name, add);
            n.append(row, body);
          }
          n.append(reader.button(original, r.sourceLanguage, t("Read original aloud", "朗读原文"), report));
        });
      } catch (e) {
        if (id !== version) return;
        if (e instanceof Error && e.message === "geminiConsent") confirmGemini(target);
        else paint(() => panel().append(explain(e, p.ui)));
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
        if (e.target === host || (e as MouseEvent).button !== 0) return;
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
    chrome.runtime.onMessage.addListener((m) => {
      if (m.type === "context") void activate(m.source, selected()?.rect, true);
      if (m.type === "updated") {
        if (m.prefs.destination !== p.destination) close();
        p = m.prefs;
        if (draw) paint(draw);
      }
    });
    ctx.onInvalidated(close);
  },
});
