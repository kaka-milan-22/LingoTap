import { keywords } from "./keywords";
import type { Result, Target } from "./common";

type State = "available" | "downloadable" | "downloading" | "unavailable";
type Pair = { sourceLanguage: string; targetLanguage: string };
type Session = { destroy(): void };
type Detector = Session & {
  detect(
    text: string,
    options: { signal: AbortSignal },
  ): Promise<{ detectedLanguage: string; confidence: number }[]>;
};
type Translator = Session & {
  translate(text: string, options: { signal: AbortSignal }): Promise<string>;
};
type Factory<T, O> = {
  availability(options: O): Promise<State>;
  create(
    options: O & {
      signal: AbortSignal;
      monitor: (target: EventTarget) => void;
    },
  ): Promise<T>;
};
type APIs = {
  LanguageDetector?: Factory<Detector, {}>;
  Translator?: Factory<Translator, Pair>;
};
export const localTag = (tag: string) => {
  const l = new Intl.Locale(tag);
  return l.language === "zh"
    ? l.maximize().script === "Hant"
      ? "zh-Hant"
      : "zh-Hans"
    : l.language;
};
export function chunks(text: string, limit: number, lang: string) {
  const out: string[] = [];
  let pending = "";
  for (const { segment } of new Intl.Segmenter(lang, {
    granularity: "sentence",
  }).segment(text)) {
    if (pending && pending.length + segment.length > limit) {
      out.push(pending);
      pending = "";
    }
    for (const c of segment) {
      if (pending.length + c.length > limit) {
        out.push(pending);
        pending = "";
      }
      pending += c;
    }
  }
  if (pending) out.push(pending);
  return out;
}
type Feedback = {
  progress: (
    phase: "detecting" | "translating" | "keywords",
    loaded?: number,
  ) => void;
  activate: () => Promise<void>;
  partial?: (text: string) => void;
};
export function localFailure(e: unknown) {
  if (!(e instanceof DOMException)) return e;
  if (e.name === "QuotaExceededError" || /disk|storage|space/i.test(e.message))
    return Error("disk");
  if (["SecurityError", "NotAllowedError"].includes(e.name))
    return Error("blocked");
  if (e.name === "TimeoutError") return Error("timeout");
  return Error("download");
}

// One detector and one language pair per frame. New selections supersede old work.
export function localEngine(api: APIs = globalThis as APIs) {
  let detector: Detector | undefined,
    translator: Translator | undefined,
    key = "";
  let active: AbortController | undefined,
    idle: ReturnType<typeof setTimeout> | undefined;
  function release() {
    active?.abort();
    clearTimeout(idle);
    detector?.destroy();
    translator?.destroy();
    detector = undefined;
    translator = undefined;
    key = "";
  }
  async function translate(
    text: string,
    target: Target,
    feedback: Feedback,
  ): Promise<Result> {
    if (active) release();
    clearTimeout(idle);
    const control = (active = new AbortController());
    const { signal } = control;
    const timer = setTimeout(() => {
      control.abort(new DOMException("timeout", "TimeoutError"));
      if (active === control) release();
    }, 120000);
    async function create<T extends Session, O extends object>(
      factory: Factory<T, O>,
      options: O,
      phase: "detecting" | "translating",
    ) {
      const state = await Promise.race([
        factory.availability(options),
        new Promise<never>((_, reject) =>
          signal.addEventListener("abort", () => reject(signal.reason), {
            once: true,
          }),
        ),
      ]);
      signal.throwIfAborted();
      if (state === "unavailable")
        throw Error(phase === "detecting" ? "unavailable" : "unsupported");
      const start = () =>
        factory.create({
          ...options,
          signal,
          monitor: (m) =>
            m.addEventListener("downloadprogress", (e) => {
              if (!signal.aborted)
                feedback.progress(phase, (e as ProgressEvent).loaded);
            }),
        });
      const resume = async () => {
        await Promise.race([
          feedback.activate(),
          new Promise<never>((_, reject) =>
            signal.addEventListener("abort", () => reject(signal.reason), {
              once: true,
            }),
          ),
        ]);
        signal.throwIfAborted();
        feedback.progress(phase);
      };
      let instance: T;
      try {
        instance = await start();
      } catch (e) {
        if (!(
          e instanceof DOMException &&
          e.name === "NotAllowedError" &&
          !navigator.userActivation.isActive &&
          state !== "available"
        ))
          throw e;
        signal.throwIfAborted();
        await resume();
        instance = await start();
      }
      if (signal.aborted) instance.destroy();
      signal.throwIfAborted();
      return instance;
    }
    try {
      if (text.length > 50000) throw Error("tooLong");
      const version = Number(navigator.userAgent.match(/Chrome\/(\d+)/)?.[1]);
      if (version < 138) throw Error("oldChrome");
      if (!api.LanguageDetector || !api.Translator) throw Error("unavailable");
      const policy = (
        document as Document & {
          featurePolicy?: { allowsFeature: (name: string) => boolean };
        }
      ).featurePolicy;
      if (
        policy &&
        (!policy.allowsFeature("translator") ||
          !policy.allowsFeature("language-detector"))
      )
        throw Error("blocked");
      feedback.progress("detecting");
      detector ??= await create(api.LanguageDetector, {}, "detecting");
      const detection = await detector.detect(text.slice(0, 2000), { signal });
      signal.throwIfAborted();
      const tag = detection[0]?.detectedLanguage;
      if (!tag || tag === "und") throw Error("detect");
      const sourceLanguage = localTag(tag),
        targetLanguage = localTag(target);
      if (sourceLanguage === targetLanguage) throw Error("sameLanguage");
      const pair = sourceLanguage + "-" + targetLanguage;
      feedback.progress("translating");
      if (key !== pair || !translator) {
        translator?.destroy();
        translator = undefined;
        translator = await create(
          api.Translator,
          { sourceLanguage, targetLanguage },
          "translating",
        );
        key = pair;
      }
      const session = translator;
      const translateChunk = async (input: string): Promise<string> => {
        signal.throwIfAborted();
        if (!input.trim()) return input;
        try {
          return await session.translate(input, { signal });
        } catch (e) {
          if (!(e instanceof DOMException && e.name === "QuotaExceededError"))
            throw e;
          if (input.length <= 128) throw Error("tooLong");
          let result = "";
          for (const part of chunks(
            input,
            Math.floor(input.length / 2),
            sourceLanguage,
          ))
            result += await translateChunk(part);
          return result;
        }
      };
      let translation = "";
      for (const part of chunks(text, 1800, sourceLanguage)) {
        const value = await translateChunk(part);
        translation += value.trimEnd() + (part.match(/\s+$/)?.[0] ?? "");
      }
      signal.throwIfAborted();
      if (!translation.trim()) throw Error("format");
      feedback.partial?.(translation);
      feedback.progress("keywords");
      const words: Result["words"] = [];
      // A failed or timed out definition must not erase a finished translation.
      for (const word of keywords(text, sourceLanguage)) {
        try {
          const meaning =
            word.term === text ? translation : await translateChunk(word.term);
          if (meaning.trim()) words.push({ ...word, meaning });
        } catch {
          if (signal.aborted && signal.reason?.name === "TimeoutError")
            return { translation, sourceLanguage, words };
          signal.throwIfAborted();
        }
      }
      signal.throwIfAborted();
      return { translation, sourceLanguage, words };
    } catch (e) {
      if (signal.aborted) throw signal.reason;
      throw localFailure(e);
    } finally {
      clearTimeout(timer);
      if (control === active) {
        active = undefined;
        idle = setTimeout(release, 90000);
      }
    }
  }
  return {
    translate,
    cancel: () => {
      if (active) release();
    },
    release,
  };
}
