// Share the real MV3 fixture and disposable Chrome profile with the release tests.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const zip = resolve(process.argv[2] || join(root, ".output/lingotap-1.1.0-chrome.zip"));
const locale = process.argv[3] || "";
const ui = locale === "zh_CN" ? "zh" : locale;
assert.ok(!ui || /^(en|zh|th|ja|ko|es|it|fr)$/.test(ui), "Unknown locale");
assert.equal(createHash("sha256").update(await readFile(zip)).digest("hex"),
  "3d501d9b071523c4b472cebccbde67ae405c7625d53a78ada9c5c5e9bf5ff147",
  "Expected the reviewed v1.1.0 ZIP");

const staging = await mkdtemp(join(tmpdir(), "lingotap-store-"));
try {
  execFileSync(process.execPath, ["tests/real-extension.mjs", "--prepare", "--screens"], {
    cwd: root, stdio: "inherit",
    env: { ...process.env, LINGOTAP_SCREEN_DIR: staging, LINGOTAP_SCREEN_UI: ui, LINGOTAP_SCREEN_ZIP: zip },
  });
  const preview = (...args) => execFileSync("uv", ["run", "--no-project", "docs/store/tools/preview.py", ...args],
    { cwd: root, stdio: "inherit" });
  preview("--check", staging, ...(ui ? [ui] : []));
  await cp(staging, join(root, "docs/store/screenshots"), { recursive: true });
  preview();
} finally {
  await rm(staging, { recursive: true, force: true });
}
