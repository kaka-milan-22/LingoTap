"""Sync the offline preview with the Markdown listing and validated artwork."""
import json
import re
import struct
import sys
from pathlib import Path

store = Path(__file__).resolve().parents[1]
repo = store.parents[1]
doc = (repo / "docs/chrome-web-store.md").read_text()
scenes = json.loads((store / "tools/scenes.json").read_text())
listings = {}


def check_png(file, size):
    header = file.read_bytes()[:26]
    assert header[:8] == b"\x89PNG\r\n\x1a\n", file
    assert struct.unpack(">IIBB", header[16:26]) == (*size, 8, 2), file


files = ["01-local.png", "02-settings.png", "03-book.png", "04-byok.png", "05-gemini.png"]
assert set(scenes) == {p.parent.name for p in (repo / "public/_locales").glob("*/messages.json")}
checking = sys.argv[1:2] == ["--check"]
screens = Path(sys.argv[2]) if checking else store / "screenshots"
only = sys.argv[3] if checking and len(sys.argv) == 4 else None
expected = {"zh" if k == "zh_CN" else k for k in scenes}
assert not only or only in expected
assert {p.name for p in screens.iterdir() if p.is_dir()} == ({only} if only else expected)
for locale, (name, *titles) in scenes.items():
    ui = "zh" if locale == "zh_CN" else locale
    if only and ui != only:
        continue
    pattern = rf"^## {locale} · ([^\n]+)\n\n([^\n]+)\n\n\*\*Detailed description\*\*\n\n(.+?)(?=\n## )"
    title, summary, body = re.search(pattern, doc, re.M | re.S).groups()
    meta = json.loads((repo / "public/_locales" / locale / "messages.json").read_text())
    assert title == meta["extensionName"]["message"] and summary == meta["extensionDescription"]["message"]
    assert len(body.strip()) <= 16000
    folder = screens / ui
    assert len(titles) == len(files)
    assert {p.name for p in folder.glob("*.png")} == set(files), folder
    for file in files:
        check_png(folder / file, (1280, 800))
    listings[locale] = {
        "name": name, "title": title, "summary": summary, "paragraphs": body.strip().split("\n\n"),
        "images": [{"file": f"{ui}/{f}", "title": t} for f, t in zip(files, titles)],
    }
if checking:
    sys.exit(0)
for name, size in [("small", (440, 280)), ("marquee", (1400, 560))]:
    check_png(store / "promotional" / (name + ".png"), size)
page = store / "preview.html"
data = json.dumps(listings, ensure_ascii=False, indent=2).replace("<", "\\u003c")
html, count = re.subn(r'(<script type="application/json" id="listings">).*?(</script>)',
                      lambda m: m[1] + data + m[2], page.read_text(), flags=re.S)
assert count == 1
page.write_text(html)
