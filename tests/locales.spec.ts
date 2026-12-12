import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { browserUI, tr, uiLocale, uiNames, type UI } from "../lib/i18n";
import { defaults, explain, parseConfig } from "../lib/common";

test("map browser locales without breaking saved profiles", () => {
  for (const [locale, expected] of Object.entries({
    "zh-Hant-HK": "zh-TW", zh_TW: "zh-TW", "zh-CN": "zh", "zh-SG": "zh",
    "fr-CA": "fr", "es-419": "es", "de-DE": "en",
  })) expect(browserUI(locale)).toBe(expected);
  expect(() => parseConfig({ ...defaults, ui: "constructor" })).toThrow("format");
});

test("all eight interfaces match the built Chrome locale metadata", () => {
  const read = (path: string) => JSON.parse(readFileSync(".output/chrome-mv3/" + path, "utf8"));
  expect(read("manifest.json")).toMatchObject({
    default_locale: "en", name: "__MSG_extensionName__", description: "__MSG_extensionDescription__",
  });
  const locales = Object.keys(uiNames) as UI[];
  expect(locales).toHaveLength(8);
  for (const ui of locales) {
    expect(parseConfig({ ...defaults, ui }).ui).toBe(ui);
    const locale = uiLocale(ui).replace("-", "_");
    const metadata = read(`_locales/${locale}/messages.json`);
    expect(metadata.extensionName.message).toMatch(/^LingoTap .{1,66}$/u);
    expect(metadata.extensionDescription.message.length).toBeLessThanOrEqual(132);
    expect(tr(ui, "dataNotice", "https://example.org")).toContain("https://example.org");
    expect(tr(ui, "modelsLoaded", 23)).toContain("23");
    expect(explain(Error("key"), ui)).toContain("API");
    expect(explain(Error("private data"), ui)).toBe(tr(ui, "unknownError"));
  }
});
