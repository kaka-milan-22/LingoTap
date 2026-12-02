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
      draw: (() => void) | undefined,
      utter: SpeechSynthesisUtterance | undefined;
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
    function close() {
      version++;
      host?.remove();
      host = undefined;
      draw = undefined;
      if (utter) {
        utter = undefined;
        window.speechSynthesis?.cancel();
      }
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
          btn(t("Translate", "翻译"), () => void run()),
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
    function panel() {
      const n = node("div");
      n.className = "result";
      box.append(n);
      return n;
    }
    async function run(target?: Target) {
      const id = ++version,
        original = source;
      paint(() => panel().append(t("Translating…", "翻译中…")));
      try {
        const r = await rpc<Result & { saved: string[] }>("translate", {
          source: original,
          target,
        });
        if (id !== version) return;
        const saved = new Set(r.saved);
        paint(() => {
          const n = panel();
          n.append(node("p", r.translation));
          if (r.words.length)
            n.append(node("h3", t("Key vocabulary", "重点词汇")));
          for (const word of r.words) {
            const row = node("div"),
              name = node("span");
            row.className = "word";
            name.append(node("b", word.term), " · " + word.meaning);
            const add = btn(saved.has(word.term) ? "✓" : "＋", async () => {
              add.disabled = true;
              try {
                await rpc("collect", {
                  entry: {
                    ...word,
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
            row.append(name, add);
            n.append(row);
          }
          const read = btn(t("Read original aloud", "朗读原文"), () => {
            try {
              const speech = window.speechSynthesis,
                u = new SpeechSynthesisUtterance(original),
                language = r.sourceLanguage.toLowerCase();
              speech.cancel();
              utter = u;
              u.lang = r.sourceLanguage;
              const voices = speech.getVoices();
              u.voice =
                voices.find((v) => v.lang.toLowerCase() === language) ??
                voices.find(
                  (v) =>
                    v.lang.toLowerCase().split("-")[0] ===
                    language.split("-")[0],
                ) ??
                null;
              u.onend = () => {
                if (utter === u) utter = undefined;
              };
              u.onerror = (e) => {
                if (utter === u) {
                  utter = undefined;
                  if (!["canceled", "interrupted"].includes(e.error)) {
                    n.append(node("p", explain("voice", p.ui)));
                    position();
                  }
                }
              };
              speech.speak(u);
            } catch {
              n.append(node("p", explain("voice", p.ui)));
              position();
            }
          });
          read.className = "read";
          n.append(read);
        });
      } catch (e) {
        if (id === version) paint(() => panel().append(explain(e, p.ui)));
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
        close();
      }
    }
    function selection() {
      const s = selected();
      if (s) void activate(s.source, s.rect, false);
    }
    ctx.addEventListener(
      document,
      "pointerdown",
      (e) => {
        if (e.target !== host && (e as PointerEvent).button === 0) close();
      },
      true,
    );
    ctx.addEventListener(
      document,
      "pointerup",
      (e) => {
        if (e.target !== host && (e as PointerEvent).button === 0) selection();
      },
      true,
    );
    ctx.addEventListener(
      document,
      "keyup",
      (e) => {
        if ((e as KeyboardEvent).key === "Escape") close();
        else if (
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
    ctx.addEventListener(
      document,
      "scroll",
      (e) => {
        if (e.target !== host) close();
      },
      true,
    );
    chrome.runtime.onMessage.addListener((m) => {
      if (m.type === "context") void activate(m.source, selected()?.rect, true);
      if (m.type === "updated") {
        p = m.prefs;
        if (draw) paint(draw);
      }
    });
    ctx.onInvalidated(close);
  },
});
