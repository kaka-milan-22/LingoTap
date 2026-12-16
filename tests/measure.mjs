import ts from "typescript";
import { readFile } from "node:fs/promises";

// Run the same modules in an isolated test page. Never shipped with the extension.
export async function measure(page, client) {
  const modules = [];
  for (const file of ["keywords", "voice", "local"]) {
    const source = await readFile("lib/" + file + ".ts", "utf8");
    modules.push(
      ts
        .transpile(source, {
          target: ts.ScriptTarget.ES2022,
          module: ts.ModuleKind.ESNext,
        })
        .replace(/^import .*$/gm, "")
        .replace(/^export /gm, ""),
    );
  }
  await page.evaluate(
    modules.join("\n") +
      "\nwindow.testTools={keywords,selectVoice,localEngine}",
  );
  const snapshot = async () => {
    await client.send("HeapProfiler.collectGarbage");
    console.log(
      (await client.send("Performance.getMetrics")).metrics.filter((m) =>
        ["JSHeapUsedSize", "TaskDuration"].includes(m.name),
      ),
    );
  };
  await snapshot();
  console.log(
    await page.evaluate(async () => {
      const { keywords, localEngine } = window.testTools;
      const engine = localEngine();
      const sample =
        "The engineers rely on resilient systems to prevent unexpected outages.";
      const start = performance.now();
      for (let i = 0; i < 1000; i++) keywords(sample, "en");
      const extraction = (performance.now() - start) / 1000;
      const times = [];
      try {
        for (let i = 0; i <= 100; i++) {
          const before = performance.now();
          let full;
          const result = await engine.translate(sample, "th", {
            progress() {},
            activate() {
              throw Error("prepare models first");
            },
            partial() {
              full = performance.now();
            },
          });
          if (!result.words.length || !/[ก-๙]/.test(result.translation))
            throw Error("missing translation");
          times.push([full - before, performance.now() - full]);
        }
        const cold = times.shift();
        return {
          extraction,
          cold,
          median: [0, 1].map(
            (i) => times.map((t) => t[i]).sort((a, b) => a - b)[50],
          ),
        };
      } finally {
        engine.release();
      }
    }),
  );
  await snapshot();
  for (const [tag, text] of [
    ["en", "Hello"],
    ["zh-CN", "你好，今天见。"],
    ["ja", "こんにちは。"],
    ["th", "สวัสดีครับ วันนี้อากาศดี"],
  ]) {
    console.log(
      tag,
      await page.evaluate(
        async ([tag, text]) => {
          const voice = window.testTools.selectVoice(
            speechSynthesis.getVoices(),
            tag,
          );
          if (!voice) return "missing";
          return new Promise((resolve) => {
            const u = new SpeechSynthesisUtterance(text);
            u.voice = voice;
            u.lang = voice.lang;
            u.volume = 0.01;
            const finish = (result) => {
              clearTimeout(timer);
              resolve([voice.name, voice.localService, result]);
            };
            const timer = setTimeout(() => {
              finish("timeout");
              speechSynthesis.cancel();
            }, 8000);
            u.onend = () => finish("end");
            u.onerror = (e) => finish(e.error);
            speechSynthesis.speak(u);
          });
        },
        [tag, text],
      ),
    );
  }
}
