import { localEngine } from "../lib/local";
import { tr, uiLocale, type Message } from "../lib/i18n";
import { createReader } from "../lib/reader";
import { renderSenses } from "../lib/senses";
import css from "../lib/overlay.css?inline";
import {
  defaults,
  explain,
  lang,
  normalizeTargetOrder,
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
    let host: HTMLElement | undefined, box: HTMLElement, draw: (() => void) | undefined;
    let targetOrder = normalizeTargetOrder(), orderRevision = 0;
    let manual: { left: number; top: number } | undefined;
    let drag: { handle: HTMLElement; id: number; dx: number; dy: number } | undefined;
    const resize = new ResizeObserver(position);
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
      b.onclick = (event) => {
        if (event.isTrusted) fn();
      };
      return b;
    }
    const reader = createReader(() => p, t);
    const engine = localEngine();
    function close() {
      stopDrag();
      manual = undefined;
      resize.disconnect();
      engine.cancel();
      reader.stop();
      version++;
      host?.remove();
      host = undefined;
      draw = undefined;
    }
    function position() {
      if (!host) return;
      const { width, height } = box.getBoundingClientRect();
      const autoTop = anchor.bottom + height + 14 < innerHeight
        ? anchor.bottom + 6
        : anchor.top - height - 6;
      const left = Math.max(8, Math.min(manual?.left ?? anchor.left, innerWidth - width - 8));
      const top = Math.max(8, Math.min(manual?.top ?? autoTop, innerHeight - height - 8));
      if (manual) manual = { left, top };
      box.style.left = left + "px";
      box.style.top = top + "px";
    }
    function stopDrag() {
      if (!drag) return;
      const { handle, id } = drag;
      drag = undefined;
      box.removeAttribute("data-dragging");
      if (handle.hasPointerCapture(id)) handle.releasePointerCapture(id);
    }
    function dragHandle() {
      const handle = node("div");
      handle.className = "drag-handle";
      handle.onpointerdown = (e) => {
        if (!e.isTrusted || !e.isPrimary || e.button !== 0 || drag) return;
        e.preventDefault();
        e.stopPropagation();
        const { left, top } = box.getBoundingClientRect();
        handle.setPointerCapture(e.pointerId);
        drag = { handle, id: e.pointerId, dx: e.clientX - left, dy: e.clientY - top };
        box.setAttribute("data-dragging", "");
      };
      handle.onpointermove = (e) => {
        if (drag?.id !== e.pointerId) return;
        e.stopPropagation();
        if (!(e.buttons & 1)) return stopDrag();
        manual = { left: e.clientX - drag.dx, top: e.clientY - drag.dy };
        position();
      };
      handle.onpointerup = handle.onpointercancel = handle.onlostpointercapture = (e) => {
        if (drag?.id !== e.pointerId) return;
        e.stopPropagation();
        stopDrag();
      };
      handle.onclick = (e) => e.stopPropagation();
      handle.ondblclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        manual = undefined;
        position();
      };
      return handle;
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
        resize.observe(box);
        box.onmousedown = (e) => {
          if (e.button === 0 && e.target instanceof Element && e.target.closest("button"))
            e.preventDefault();
        };
      }
      draw = view;
      box.className = "box " + p.theme;
      box.lang = uiLocale(p.ui);
      view();
      position();
    }
    function split(open = false) {
      stopDrag();
      manual = undefined;
      paint(() => {
        const bar = node("div");
        bar.className = "split";
        const arrow = btn("▾", () => split(!open));
        arrow.setAttribute("aria-label", t("chooseTarget"));
        arrow.setAttribute("aria-expanded", String(open));
        bar.append(
          btn(translateLabel(), () => void run()),
          arrow,
        );
        box.replaceChildren(bar);
        if (open) {
          const menu = node("div");
          menu.className = "menu";
          for (const target of targetOrder)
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
      // Keep the handle mounted so progress and results cannot break pointer capture.
      let n = box.querySelector<HTMLElement>(".result");
      if (!n) {
        n = node("div");
        n.className = "result";
        box.replaceChildren(dragHandle(), n);
      }
      box.firstElementChild!.setAttribute("title", t("dragPanel"));
      n.replaceChildren();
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
        const local = !!p.local;
        const translateLocal = async () => {
          let partial = "";
          const result = await engine.translate(original, target, {
            partial: (value) => {
              partial = value;
            },
            progress: (phase, loaded) => {
              if (id !== version) return;
              paint(() => {
                const n = panel();
                if (partial) n.append(node("p", partial));
                const status = node("div", t(phase));
                status.setAttribute("role", "status");
                if (loaded !== undefined)
                  status.append(" ", t("downloadProgress", Math.round(loaded * 100)));
                n.append(status, btn(t("cancel"), close));
              });
            },
            activate: () =>
              new Promise<void>((resolve) => {
                if (id === version)
                  paint(() =>
                    panel().append(
                      btn(t("resumeDownload"), () => resolve()),
                      btn(t("cancel"), close),
                    ),
                  );
              }),
          });
          const state = await rpc<{ saved: string[]; mastered: string[] }>("saved", {
            source: original,
            language: result.sourceLanguage,
            terms: result.words.map((w) => w.term),
          }).catch(() => ({ saved: [] as string[], mastered: [] as string[] }));
          const words = result.words.filter(
            (w) => w.term === original || !state.mastered.includes(w.term),
          );
          return { ...result, words, target, saved: state.saved };
        };
        const r = local
          ? await translateLocal()
          : await rpc<Result & { saved: string[]; target: Target }>("translate", {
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
          const translated = node("p", r.translation);
          translated.lang = r.target;
          n.append(translated);
          if (r.words.length) n.append(node("h3", t("keyVocabulary")));
          for (const word of r.words) {
            const row = node("div"),
              name = node("span");
            row.className = "word";
            name.append(node("b", word.term));
            if (word.ipa) {
              const ipa = node("small", word.ipa);
              name.append(" ", ipa);
            }
            name.append(" ", pronounce(word.term));
            if (local) {
              if (word.start !== undefined && word.end !== undefined) {
                const start = Array.from(original.slice(0, word.start)).length + 1;
                const position = t(
                  "position",
                  start + "–" + (start + Array.from(word.term).length - 1),
                );
                name.title = position;
                name.setAttribute("aria-description", position);
              }
            }
            name.append(" · " + word.meaning);
            const body = node("div");
            body.className = "word-details";
            body.hidden = true;
            function load() {
              let request = details.get(word.term);
              if (!request) {
                request = rpc<Sense[]>("details", {
                  term: word.term,
                  meaning: word.meaning,
                  source: original,
                  target: r.target,
                  destination,
                }).catch((e) => {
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
                const senses = local ? undefined : await expand();
                await rpc("collect", {
                  entry: {
                    ...(senses && { senses }),
                    target: r.target,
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
            add.setAttribute("aria-label", add.disabled ? t("saved") : t("saveTerm") + word.term);
            if (!local) row.append(toggle);
            row.append(name, add);
            n.append(row, body);
          }
          n.append(reader.button(original, r.sourceLanguage, t("readOriginal"), report));
        });
      } catch (e) {
        if (id !== version) return;
        paint(() => {
          const n = panel();
          const timeout = e instanceof DOMException && e.name === "TimeoutError";
          n.append(node("p", p.local && timeout ? t("localTimeout") : explain(e, p.ui)));
          if (!p.local && e instanceof Error && ["model","modelUnavailable"].includes(e.message))
            n.append(btn(t("settings"), () => void rpc("options").catch(() => {})));
          if (p.local)
            n.append(
              btn(t("retry"), () => void run(target)),
              btn(t("chooseTarget"), () => split(true)),
              btn(t("settings") + " · BYOK", () => void rpc("options").catch(() => {})),
            );
        });
      }
    }
    function selected(event?: Event) {
      // A composed click outside the popup can originate in an open ShadowRoot.
      const root = event?.composedPath().find((n) => n instanceof ShadowRoot) as
        (ShadowRoot & { getSelection?: () => Selection | null }) | undefined;
      const sel = root?.getSelection?.() ?? window.getSelection();
      if (!sel?.rangeCount || sel.isCollapsed || !sel.toString().trim()) return;
      return {
        source: sel.toString().trim(),
        rect: sel.getRangeAt(0).getBoundingClientRect(),
      };
    }
    async function activate(text: string, rect: typeof anchor | undefined, now: boolean) {
      close();
      const id = version;
      source = text;
      if (rect) anchor = rect;
      try {
        const revision = orderRevision;
        const latest = await rpc<Prefs & { targetOrder?: Target[] }>("prefs");
        if (id !== version) return;
        if (revision === orderRevision) targetOrder = normalizeTargetOrder(latest.targetOrder);
        p = latest;
        if (now) void run();
        else split();
      } catch {
        if (id === version) close();
      }
    }
    function selection(event: Event) {
      const s = selected(event);
      if (s) void activate(s.source, s.rect, false);
    }
    ctx.addEventListener(
      document,
      "click",
      (e) => {
        if (
          (e as MouseEvent).button !== 0 ||
          (e.target instanceof Element && e.target.matches(popupSelector))
        )
          return;
        const s = selected(e);
        if (s) void activate(s.source, s.rect, false);
        else close();
      },
      true,
    );
    ctx.addEventListener(
      document,
      "keyup",
      (e) => {
        if ((e as KeyboardEvent).shiftKey && (e as KeyboardEvent).key.startsWith("Arrow"))
          selection(e);
      },
      true,
    );
    ctx.addEventListener(
      document,
      "contextmenu",
      (e) => {
        if (e.target === host) return;
        anchor = {
          left: (e as MouseEvent).clientX,
          top: (e as MouseEvent).clientY,
          bottom: (e as MouseEvent).clientY,
        };
      },
      true,
    );
    ctx.addEventListener(window, "resize", position);
    ctx.addEventListener(window, "blur", stopDrag);
    ctx.addEventListener(window, "pagehide", () => {
      close();
      engine.release();
    });
    ctx.addEventListener(window, "popstate", close);
    const onMessage = (m: any, sender: chrome.runtime.MessageSender) => {
      if (ctx.isInvalid) return;
      if (!sender.id || sender.id !== chrome.runtime.id || sender.tab || !m) return;
      if (m.type === "context" && typeof m.source === "string" && m.source.trim())
        void activate(m.source, selected()?.rect, true);
      if (m.type === "targetOrder") {
        orderRevision++;
        targetOrder = normalizeTargetOrder(m.targetOrder);
        if (host && box.querySelector(".menu")) split(true);
      }
      if (m.type === "updated" && m.prefs && typeof m.prefs.destination === "string") {
        if (m.prefs.destination !== p.destination || m.prefs.speech !== p.speech) close();
        else reader.stop();
        if (!m.prefs.local) engine.release();
        p = m.prefs;
        if (draw) paint(draw);
      }
    };
    chrome.runtime.onMessage.addListener(onMessage);
    ctx.onInvalidated(() => {
      engine.release();
      chrome.runtime.onMessage.removeListener(onMessage);
      close();
    });
  },
});
