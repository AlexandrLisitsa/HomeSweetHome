#!/usr/bin/env python3
"""Build LedLamp.pdf and ordered cutting-sheet PDFs from README.md and docs/*.md.

The Markdown is the source of truth; the PDFs are printable copies of it.
Each document section starts on a new page, the SVG drawings in docs/images/ are
inlined so they print, and the Mermaid block is left out (the wiring drawing
shows the same thing).

    python -m pip install -r LedLamp/tools/requirements.txt
    python LedLamp/tools/build_pdf.py          # writes LedLamp.pdf + 01..04 cutting PDFs

Needs Chrome, Chromium or Edge; set CHROME=/path/to/browser if it is not found.
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import markdown

PROJECT = Path(__file__).resolve().parent.parent
ORDER = ["README.md", "docs/mounting-and-cooling.md", "docs/cable-channels.md",
         "docs/brightness.md", "docs/parts-candidates.md", "docs/wall-switch.md",
         "docs/option-b-mains-driver.md"]
CUT_SHEETS = [
    ("docs/cut-01-type-a.md", "01-cut-type-A.pdf", "LedLamp — Cut Sheet 01: Type A"),
    ("docs/cut-02-type-b.md", "02-cut-type-B.pdf", "LedLamp — Cut Sheet 02: Type B"),
    ("docs/cut-03-type-c.md", "03-cut-type-C.pdf", "LedLamp — Cut Sheet 03: Type C"),
    ("docs/cut-04-type-d.md", "04-cut-type-D.pdf", "LedLamp — Cut Sheet 04: Type D"),
]

CSS = """
@page { size: A4; margin: 14mm 14mm 16mm; }
body { font: 10pt/1.45 "Segoe UI", system-ui, sans-serif; color: #1d2126; }
section { break-after: page; }
section:last-child { break-after: auto; }
h1 { font-size: 20pt; line-height: 1.15; margin: 0 0 8px; }
h2 { font-size: 13.5pt; color: #2f6f8f; margin: 16px 0 4px; }
h3 { font-size: 11pt; margin: 12px 0 4px; }
p, li { margin: 3px 0 6px; }
table { width: 100%; border-collapse: collapse; margin: 6px 0 10px; font-size: 8.6pt; }
th, td { text-align: left; vertical-align: top; padding: 4px 6px; border-bottom: 1px solid #d9dee4; }
th { background: #f3f5f7; }
a { color: #2f6f8f; text-decoration: none; }
code { font-size: 8.8pt; background: #f3f5f7; padding: 0 3px; border-radius: 3px; }
pre { font-size: 7.6pt; line-height: 1.25; background: #f5f7f9; border: 1px solid #dde2e7;
      border-radius: 6px; padding: 6px 8px; white-space: pre-wrap; }
pre code { background: none; padding: 0; }
figure, .svg { margin: 8px auto 10px; max-width: 100%; }
.svg svg { display: block; margin: 0 auto; max-width: 100%; height: auto; max-height: 230mm; }
img { display: block; margin: 8px auto 10px; max-width: 100%; height: auto; max-height: 185mm; }
hr { border: 0; border-top: 1px solid #d9dee4; margin: 12px 0; }
"""

SHEET_CSS = """
@page { size: A4; margin: 9mm 11mm 10mm; }
body { font: 9pt/1.34 "Segoe UI", system-ui, sans-serif; color: #1d2126; }
h1 { font-size: 15.5pt; line-height: 1.15; margin: 0 0 5px; }
h2 { font-size: 11pt; color: #2f6f8f; margin: 8px 0 3px; }
p, li { margin: 2px 0 4px; }
blockquote { margin: 4px 0 6px; padding: 4px 8px; background: #fff9e6; border-left: 3px solid #d9822b; font-size: 8.7pt; }
table { width: 100%; border-collapse: collapse; margin: 4px 0 6px; font-size: 8.1pt; }
th, td { text-align: left; vertical-align: top; padding: 2.5px 5px; border-bottom: 1px solid #d9dee4; }
th { background: #f3f5f7; }
a { color: #2f6f8f; text-decoration: none; }
code { font-size: 8.2pt; background: #f3f5f7; padding: 0 3px; border-radius: 3px; }
.svg { margin: 5px auto 6px; max-width: 100%; }
.svg svg { display: block; margin: 0 auto; max-width: 100%; height: auto; max-height: 112mm; }
"""


def inline_images(html, base):
    def repl(m):
        tag, src = m.group(0), m.group(1)
        path = (base / src).resolve()
        if not path.exists():
            return tag
        suffix = path.suffix.lower()
        if suffix == ".svg":
            svg = path.read_text(encoding="utf-8")
            svg = re.sub(r"^<\?xml[^>]*>\s*", "", svg)
            return '<div class="svg">%s</div>' % svg
        if suffix in {".png", ".jpg", ".jpeg", ".webp"}:
            return tag.replace(f'src="{src}"', f'src="{path.as_uri()}"', 1)
        return tag
    return re.sub(r'<img[^>]*src="([^"]+)"[^>]*>', repl, html)


def render(rel):
    text = (PROJECT / rel).read_text(encoding="utf-8")
    text = re.sub(r"```mermaid\n.*?```\n", "", text, flags=re.S)
    html = markdown.markdown(text, extensions=["tables", "fenced_code", "sane_lists"])
    return inline_images(html, (PROJECT / rel).parent)


def find_browser():
    if os.environ.get("CHROME"):
        return os.environ["CHROME"]
    for name in ("google-chrome", "chromium", "chromium-browser", "msedge", "chrome"):
        if shutil.which(name):
            return shutil.which(name)
    for path in (r"C:\Program Files\Google\Chrome\Application\chrome.exe",
                 r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                 "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"):
        if os.path.exists(path):
            return path
    sys.exit("no Chrome/Chromium/Edge found; set CHROME=/path/to/browser")


def build_one(browser, docs, out_name, title, css):
    body = "\n".join("<section>%s</section>" % render(rel) for rel in docs)
    page = ('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">'
            "<title>%s</title><style>%s</style></head><body>%s</body></html>" % (title, css, body))
    out = PROJECT / out_name
    with tempfile.TemporaryDirectory() as tmp:
        src = Path(tmp) / "doc.html"
        src.write_text(page, encoding="utf-8")
        subprocess.run([browser, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
                        "--print-to-pdf=%s" % out, src.as_uri()],
                       check=True, capture_output=True)
    print("wrote %s" % out.relative_to(PROJECT.parent))


def main():
    browser = find_browser()
    build_one(browser, ORDER, "LedLamp.pdf", "LedLamp", CSS)
    for rel, pdf_name, title in CUT_SHEETS:
        build_one(browser, [rel], pdf_name, title, SHEET_CSS)


if __name__ == "__main__":
    main()
