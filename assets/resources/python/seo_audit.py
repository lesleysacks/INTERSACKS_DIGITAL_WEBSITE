"""Quick SEO health check for every page of a small website.

For each page it checks the basics Google and WhatsApp previews rely on:
  * page title (aim for 30-60 characters) and meta description (70-160)
  * exactly one <h1>
  * images missing alt text, and (for local folders) images over a size limit
  * canonical link, social preview image (og:image), and pages set to noindex
  * duplicate titles and descriptions across pages

Writes the results to seo-report.csv so you can sort and share them.

Needs: Python 3.10+ only (standard library).

Examples:
    python seo_audit.py ./my-site
    python seo_audit.py https://www.example.co.za https://www.example.co.za/services.html
    python seo_audit.py ./my-site --image-limit 300 --report audit.csv
"""
from argparse import ArgumentParser
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse, unquote
from urllib.request import Request, urlopen
import csv
import sys


class Audit(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.title = ""
        self._in_title = False
        self.meta: dict[str, str] = {}
        self.h1 = 0
        self.images: list[tuple[str, str | None]] = []
        self.canonical = ""

    def handle_starttag(self, tag, attrs):
        a = {k: (v or "") for k, v in attrs}
        if tag == "title":
            self._in_title = True
        elif tag == "meta":
            key = (a.get("name") or a.get("property") or "").lower()
            if key:
                self.meta[key] = a.get("content", "")
        elif tag == "h1":
            self.h1 += 1
        elif tag == "img":
            self.images.append((a.get("src", ""), dict(attrs).get("alt")))
        elif tag == "link" and "canonical" in a.get("rel", "").lower():
            self.canonical = a.get("href", "")

    def handle_endtag(self, tag):
        if tag == "title":
            self._in_title = False

    def handle_data(self, data):
        if self._in_title:
            self.title += data


def audit(html: str, image_size=None) -> dict:
    page = Audit()
    page.feed(html)
    title = " ".join(page.title.split())
    description = page.meta.get("description", "").strip()
    issues = []
    if not title:
        issues.append("no title")
    elif not 30 <= len(title) <= 60:
        issues.append(f"title is {len(title)} characters")
    if not description:
        issues.append("no meta description")
    elif not 70 <= len(description) <= 160:
        issues.append(f"description is {len(description)} characters")
    if page.h1 != 1:
        issues.append(f"{page.h1} h1 headings (should be 1)")
    no_alt = [src for src, alt in page.images if alt is None]
    if no_alt:
        issues.append(f"{len(no_alt)} images without alt text")
    if image_size:
        heavy = [(src, kb) for src in {s for s, _ in page.images} if (kb := image_size(src)) and kb > 0]
        if heavy:
            issues.append("heavy images: " + ", ".join(f"{Path(s).name} ({k} KB)" for s, k in heavy))
    if not page.canonical:
        issues.append("no canonical link")
    if not page.meta.get("og:image"):
        issues.append("no og:image (social preview)")
    if "noindex" in page.meta.get("robots", "").lower():
        issues.append("set to noindex (hidden from Google)")
    return {"title": title, "description": description, "h1": page.h1, "images": len(page.images), "issues": issues}


def main() -> None:
    parser = ArgumentParser(description="Check titles, descriptions, headings and images on each page of a website.")
    parser.add_argument("targets", nargs="+", help="a folder of HTML files, or one or more page addresses")
    parser.add_argument("--image-limit", type=int, default=400, help="local folders: flag images bigger than this many KB (default 400)")
    parser.add_argument("--report", type=Path, default=Path("seo-report.csv"), help="CSV report file (default seo-report.csv)")
    args = parser.parse_args()

    results = []
    for target in args.targets:
        if target.startswith(("http://", "https://")):
            with urlopen(Request(target, headers={"User-Agent": "Mozilla/5.0 (compatible; seo-audit/1.0)"}), timeout=15) as r:
                results.append((target, audit(r.read().decode("utf-8", "replace"))))
            continue
        root = Path(target)
        if not root.is_dir():
            sys.exit(f"{root} is not a folder or a web address")
        for path in sorted(root.rglob("*.html")):
            def size(src, here=path.parent):
                if not src or urlparse(src).scheme:
                    return 0
                file = (root / unquote(src).lstrip("/")) if src.startswith("/") else (here / unquote(src))
                kb = file.stat().st_size // 1024 if file.is_file() else 0
                return kb if kb > args.image_limit else 0
            results.append((str(path.relative_to(root)), audit(path.read_text(encoding="utf-8", errors="replace"), size)))

    titles = Counter(r["title"] for _, r in results if r["title"])
    descriptions = Counter(r["description"] for _, r in results if r["description"])
    for _, r in results:
        if titles[r["title"]] > 1:
            r["issues"].append("title used on another page too")
        if descriptions[r["description"]] > 1:
            r["issues"].append("description used on another page too")

    with args.report.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(["page", "title", "title_length", "description_length", "h1_count", "images", "issues"])
        for page, r in results:
            writer.writerow([page, r["title"], len(r["title"]), len(r["description"]), r["h1"], r["images"], "; ".join(r["issues"])])

    clean = 0
    for page, r in results:
        if r["issues"]:
            print(f"\n{page}")
            for issue in r["issues"]:
                print(f"  - {issue}")
        else:
            clean += 1
    print(f"\n{clean} of {len(results)} pages have no issues. Full report: {args.report}")


if __name__ == "__main__":
    main()
