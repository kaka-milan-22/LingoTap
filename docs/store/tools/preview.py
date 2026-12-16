"""Sync the offline preview with the Markdown listing and validated artwork."""
import json
import re
import struct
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


for locale, scene in scenes.items():
    pattern = rf"^## {locale} · ([^\n]+)\n\n([^\n]+)\n\n\*\*Detailed description\*\*\n\n(.+?)(?=\n## )"
    title, summary, body = re.search(pattern, doc, re.M | re.S).groups()
    meta = json.loads((repo / "public/_locales" / locale / "messages.json").read_text())
    assert title == meta["extensionName"]["message"] and summary == meta["extensionDescription"]["message"]
    assert len(body.strip()) <= 16000
    files = sorted((store / "screenshots" / locale).glob("*.png"))
    assert len(files) == len(scene["titles"]) == 5
    for file in files:
        check_png(file, (1280, 800))
    listings[locale] = {
        "title": title, "summary": summary, "paragraphs": body.strip().split("\n\n"),
        "images": [{"file": f.name, "title": t} for f, t in zip(files, scene["titles"])],
    }
for name, size in [("small", (440, 280)), ("marquee", (1400, 560))]:
    check_png(store / "promotional" / (name + ".png"), size)
page = store / "preview.html"
data = json.dumps(listings, ensure_ascii=False, indent=2).replace("<", "\\u003c")
html, count = re.subn(r'(<script type="application/json" id="listings">).*?(</script>)',
                      lambda m: m[1] + data + m[2], page.read_text(), flags=re.S)
assert count == 1
page.write_text(html)
