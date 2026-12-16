import { test, expect } from "@playwright/test";
import { keywords } from "../lib/keywords";
import { localEngine, localTag, chunks } from "../lib/local";
import { parseBackup } from "../lib/book";
import { selectVoice } from "../lib/voice";
import { readFileSync } from "node:fs";

test("keywords rank collocations and preserve offsets without URLs, noise or duplicates", () => {
  const source =
    "We had to call off the meeting. Engineers and engineers rely on resilient systems at https://example.com/testing?name=secret with abc123!";
  const words = keywords(source, "en");
  for (const w of words) expect(source.slice(w.start, w.end)).toBe(w.term);
  expect(words.map((w) => w.term)).toContain("call off");
  expect(words.map((w) => w.term)).toContain("rely on");
  expect(
    words.filter((w) => /engineer/i.test(w.term)).length,
  ).toBeLessThanOrEqual(1);
  expect(words.map((w) => w.term).join(" ")).not.toMatch(
    /secret|https|testing|abc123/,
  );
  expect(keywords("resilient", "en")[0].term).toBe("resilient");
  expect(keywords("123 https://example.org/words 🚀", "en")).toEqual([]);
  expect(
    keywords("resilient engineers", "en", new Set(["resilient"]))[0].term,
  ).toBe("engineers");
  expect(keywords("เรียนภาษาอังกฤษด้วยตนเอง", "th").length).toBeGreaterThan(0);
});
test("real phrases from held-out synthetic examples", () => {
  for (const [sample, term] of [
    ["They put off the release until Monday.", "put off"],
    ["The team ruled out an outage.", "ruled out"],
    ["Please look into the incident.", "look into"],
    ["We need to pay attention to the details.", "pay attention"],
    ["The trains run on track.", "on track"],
    ["We rely on automated backups.", "rely on"],
    ["New machine learning methods improve forecasting.", "machine learning"],
    ["A rate limit prevents abuse.", "rate limit"],
  ])
    expect(keywords(sample, "en").map((w) => w.term)).toContain(term);
});
test("script tags, chunk integrity and compatible version 1 backups", () => {
  expect(localTag("zh-TW")).toBe("zh-Hant");
  expect(localTag("zh-CN")).toBe("zh-Hans");
  expect(localTag("th-TH")).toBe("th");
  const input = "ไทย🚀 ".repeat(1300);
  const parts = chunks(input, 128, "th");
  expect(parts.join("")).toBe(input);
  expect(
    parts.every((p) => p.length <= 128 && !/[\uD800-\uDBFF]$/.test(p)),
  ).toBe(true);
  const entry = {
    term: "trail",
    meaning: "path",
    source: "A trail",
    translation: "ทาง",
  };
  expect(
    parseBackup({ version: 1, entries: [entry, { ...entry, target: "th" }] }),
  ).toEqual([entry, { ...entry, target: "th" }]);
});
test("reject remote voice even when explicitly preferred", () => {
  const voices = [
    { name: "Kanya", voiceURI: "a", lang: "th_TH", localService: true },
    { name: "Remote", voiceURI: "b", lang: "th-TH", localService: false },
  ] as SpeechSynthesisVoice[];
  expect(selectVoice(voices, "th", "b")?.name).toBe("Kanya");
  expect(selectVoice(voices, "ja")).toBeNull();
});
test("all catalogs have equivalent placeholders, translated errors and non-empty strings", () => {
  const raw = readFileSync("lib/i18n.ts", "utf8")
    .split("const messages = ")[1]
    .trim()
    .slice(0, -1);
  const catalogs: Record<string, Record<string, string>> = JSON.parse(raw);
  for (const catalog of Object.values(catalogs)) {
    expect(Object.keys(catalog)).toEqual(Object.keys(catalogs.en));
    for (const [key, value] of Object.entries(catalog)) {
      expect(value.trim()).toBeTruthy();
      expect(value.includes("{value}")).toBe(
        catalogs.en[key].includes("{value}"),
      );
    }
  }
});

test.describe("local API lifecycle with protocol doubles", () => {
  const old = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  test.beforeEach(() => {
    Object.defineProperty(globalThis, "navigator", {
      configurable: true,
      value: { userAgent: "Chrome/159", userActivation: { isActive: true } },
    });
    Object.assign(globalThis, { document: {} });
  });
  test.afterEach(() => {
    if (old) Object.defineProperty(globalThis, "navigator", old);
    else Reflect.deleteProperty(globalThis, "navigator");
    Reflect.deleteProperty(globalThis, "document");
  });
  const feedback = { progress: () => {}, activate: async () => {} };
  const available = async () => "available" as const;
  const LanguageDetector = {
    availability: available,
    create: async () => ({
      detect: async () => [{ detectedLanguage: "en", confidence: 1 }],
      destroy() {},
    }),
  };
  test("reuse, bounded keyword calls, failed definition isolation, destroy on switch and release", async () => {
    let created = 0,
      destroyed = 0,
      busy = 0;
    const engine = localEngine({
      LanguageDetector,
      Translator: {
        availability: available,
        create: async () => {
          created++;
          return {
            destroy() {
              destroyed++;
            },
            async translate(s: string) {
              expect(++busy).toBe(1);
              await Promise.resolve();
              busy--;
              if (s === "call off") throw Error("keyword");
              return "translated " + s;
            },
          };
        },
      },
    });
    for (let n = 0; n < 60; n++) {
      const result = await engine.translate(
        "They call off a meeting.",
        "th",
        feedback,
      );
      expect(result.translation).toContain("translated");
      expect(result.words.every((w) => w.term !== "call off")).toBeTruthy();
    }
    expect(created).toBe(1);
    await engine.translate("test", "zh-CN", feedback);
    engine.release();
    expect(destroyed).toBe(2);
  });
  test("progress, cancellation, a failed retry and successful recovery", async () => {
    let attempt = 0;
    const engine = localEngine({
      LanguageDetector,
      Translator: {
        availability: async () => "downloadable",
        create: async ({ monitor, signal }) => {
          const events = new EventTarget();
          monitor(events);
          events.dispatchEvent(
            Object.assign(new Event("downloadprogress"), { loaded: 0.4 }),
          );
          if (++attempt === 1)
            await new Promise((_, reject) =>
              signal.addEventListener("abort", () => reject(signal.reason)),
            );
          if (attempt === 2) throw new DOMException("failed", "NetworkError");
          return { destroy() {}, translate: async () => "สำเร็จ" };
        },
      },
    });
    const progress: number[] = [];
    const pending = engine.translate("hello", "th", {
      ...feedback,
      progress: (_, v) => {
        if (v) progress.push(v);
      },
    });
    await expect.poll(() => progress).toContain(0.4);
    engine.cancel();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    await expect(engine.translate("hello", "th", feedback)).rejects.toThrow(
      "download",
    );
    expect((await engine.translate("hello", "th", feedback)).translation).toBe(
      "สำเร็จ",
    );
    engine.release();
  });
  test("resume with a second gesture, unsupported pair and cancellation during availability", async () => {
    Object.assign(navigator, { userActivation: { isActive: false } });
    let tries = 0,
      resumes = 0;
    const engine = localEngine({
      LanguageDetector,
      Translator: {
        availability: async (pair) =>
          pair.targetLanguage === "th" ? "downloadable" : "unavailable",
        create: async () => {
          if (!tries++) throw new DOMException("activation", "NotAllowedError");
          return { destroy() {}, translate: async () => "คำ" };
        },
      },
    });
    expect(
      (
        await engine.translate("word", "th", {
          ...feedback,
          activate: async () => {
            resumes++;
          },
        })
      ).translation,
    ).toBe("คำ");
    expect(resumes).toBe(1);
    await expect(engine.translate("word", "ja", feedback)).rejects.toThrow(
      "unsupported",
    );
    engine.release();
    const stalled = localEngine({
      LanguageDetector: {
        ...LanguageDetector,
        availability: () => new Promise(() => {}),
      },
      Translator: {
        availability: available,
        create: async () => {
          throw Error();
        },
      },
    });
    const result = stalled.translate("word", "ja", feedback);
    stalled.cancel();
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    stalled.release();
  });
  test("unsupported versions, missing APIs, policy and storage errors", async () => {
    const engine = localEngine({
      LanguageDetector,
      Translator: {
        availability: available,
        create: async () => {
          throw new DOMException("disk", "QuotaExceededError");
        },
      },
    });
    await expect(engine.translate("x", "th", feedback)).rejects.toThrow("disk");
    Object.assign(document, { featurePolicy: { allowsFeature: () => false } });
    await expect(engine.translate("x", "th", feedback)).rejects.toThrow(
      "blocked",
    );
    await expect(
      engine.translate("x".repeat(50001), "th", feedback),
    ).rejects.toThrow("tooLong");
    const missing = localEngine({});
    await expect(missing.translate("x", "th", feedback)).rejects.toThrow(
      "unavailable",
    );
    Object.assign(navigator, { userAgent: "Chrome/137" });
    await expect(engine.translate("x", "th", feedback)).rejects.toThrow(
      "oldChrome",
    );
    engine.release();
    missing.release();
  });
});
