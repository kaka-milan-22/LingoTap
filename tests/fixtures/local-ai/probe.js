(async () => {
  const pair = { sourceLanguage: "en", targetLanguage: "th" };
  const metrics = {
    detector: typeof LanguageDetector,
    translator: typeof Translator,
    active: navigator.userActivation.isActive,
    secure: isSecureContext,
    policy: ["translator", "language-detector"].map((k) =>
      document.featurePolicy?.allowsFeature(k),
    ),
  };
  const publish = () => (document.body.dataset.probe = JSON.stringify(metrics));
  const start = async () => {
    metrics.clicked = navigator.userActivation.isActive;
    const progress = [];
    metrics.progress = progress;
    const monitor = (m) =>
      m.addEventListener("downloadprogress", (e) => {
        progress.push([metrics.stage, e.loaded]);
        publish();
      });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 90000);
    let d, t;
    const begin = performance.now();
    try {
      metrics.stage = "detect";
      publish();
      d = await LanguageDetector.create({ monitor, signal: controller.signal });
      const source = "The trail winds through the pine forest.";
      metrics.detected = (await d.detect(source))[0]?.detectedLanguage;
      metrics.stage = "translate";
      metrics.stillActive = navigator.userActivation.isActive;
      publish();
      t = await Translator.create({
        ...pair,
        monitor,
        signal: controller.signal,
      });
      const before = performance.now();
      metrics.thai = /[ก-๙]/.test(
        await t.translate(source, { signal: controller.signal }),
      );
      metrics.firstMs = Math.round(performance.now() - before);
      metrics.stage = "done";
      globalThis.offlineCheck = async () => {
        const now = performance.now();
        const text = "There are two birds in this tree.";
        const language = (await d.detect(text))[0]?.detectedLanguage;
        const ok = /[ก-๙]/.test(await t.translate(text));
        return { ok, language, ms: Math.round(performance.now() - now) };
      };
    } catch (e) {
      metrics.error = e.name + " " + e.message;
    } finally {
      clearTimeout(timer);
      metrics.totalMs = Math.round(performance.now() - begin);
      publish();
    }
  };
  if (location.search === "?offscreen") {
    try {
      const d = await LanguageDetector.create({
        signal: AbortSignal.timeout(4000),
      });
      d.destroy();
      const t = await Translator.create({
        ...pair,
        signal: AbortSignal.timeout(4000),
      });
      t.destroy();
      metrics.creation = "created";
    } catch (e) {
      metrics.creation = e.name;
    }
    chrome.runtime.onMessage.addListener((m, s, reply) => {
      if (m === "probe-offscreen") reply(metrics);
    });
  }
  try {
    metrics.det = await LanguageDetector.availability();
    metrics.pairs = {};
    for (const targetLanguage of [
      "th",
      "zh-Hans",
      "zh-Hant",
      "zh-CN",
      "zh-TW",
      "es",
    ])
      metrics.pairs[targetLanguage] = await Translator.availability({
        ...pair,
        targetLanguage,
      });
  } catch (e) {
    metrics.error = e.name + " " + e.message;
  }
  publish();
  const button = document.createElement("button");
  button.textContent = "Probe";
  button.onclick = start;
  document.body.append(button);
})();
