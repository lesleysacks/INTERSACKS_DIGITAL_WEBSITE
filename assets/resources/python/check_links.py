"""Find broken links and missing images on your website before your customers do.

Works two ways:
  * a folder of HTML files on your computer (a static site, before you upload it)
  * a live website, by following its own pages (it stays on your domain)

It reports links to pages or files that don't exist, missing images, and
#anchors that point nowhere. Links to other websites are listed but not checked
unless you add --external.

Needs: Python 3.10+ only (standard library).

Examples:
    python check_links.py ./my-site
    python check_links.py https://www.example.co.za --max-pages 60
    python check_links.py https://www.example.co.za --external
"""
from argparse import ArgumentParser
from collections import deque
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urldefrag, urlparse, unquote
from urllib.request import Request, urlopen
import sys

AGENT = "Mozilla/5.0 (compatible; link-checker/1.0)"
SKIP = ("mailto:", "tel:", "javascript:", "data:", "sms:", "whatsapp:")


class Page(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: list[tuple[str, str]] = []
        self.ids: set[str] = set()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        for key in ("id", "name"):
            if a.get(key) and (key == "id" or tag == "a"):
                self.ids.add(a[key])
        if tag == "a" and a.get("href"):
            self.links.append(("link", a["href"]))
        elif tag in ("img", "source", "script") and a.get("src"):
            self.links.append(("image" if tag != "script" else "script", a["src"]))
        elif tag == "link" and a.get("href") and (a.get("rel") or "") in ("stylesheet", "icon", "preload"):
            self.links.append(("file", a["href"]))
        if a.get("srcset"):
            for part in a["srcset"].split(","):
                if part.strip():
                    self.links.append(("image", part.strip().split()[0]))


def parse(html: str) -> Page:
    page = Page()
    page.feed(html)
    return page


def fetch(url: str, method: str = "GET") -> tuple[int, str, str]:
    request = Request(url, method=method, headers={"User-Agent": AGENT})
    try:
        with urlopen(request, timeout=15) as response:
            kind = response.headers.get("Content-Type", "")
            body = response.read().decode("utf-8", "replace") if method == "GET" and "html" in kind else ""
            return response.status, kind, body
    except HTTPError as error:
        return error.code, "", ""
    except (URLError, TimeoutError, OSError) as error:
        return 0, str(error), ""


def check_folder(root: Path, external: bool) -> list[str]:
    problems, outside = [], set()
    pages = sorted(root.rglob("*.html"))
    ids = {p.resolve(): parse(p.read_text(encoding="utf-8", errors="replace")).ids for p in pages}
    for path in pages:
        page = parse(path.read_text(encoding="utf-8", errors="replace"))
        for kind, raw in page.links:
            href = raw.strip()
            if not href or href.startswith(SKIP):
                continue
            if urlparse(href).scheme in ("http", "https") or href.startswith("//"):
                outside.add(href)
                continue
            target_part, anchor = urldefrag(href)
            target_part = unquote(target_part.split("?")[0])
            if target_part.startswith("/"):
                target = (root / target_part.lstrip("/")).resolve()
            else:
                target = (path.parent / target_part).resolve() if target_part else path.resolve()
            if target.is_dir():
                target = target / "index.html"
            where = path.relative_to(root)
            if not target.exists():
                problems.append(f"{where}: missing {kind} -> {raw}")
            elif anchor and target.suffix == ".html" and anchor not in ids.get(target, set()):
                problems.append(f"{where}: #{anchor} not found in {target.name}")
    print(f"Checked {len(pages)} HTML files in {root}.")
    if external:
        problems += check_external(outside)
    elif outside:
        print(f"{len(outside)} links go to other websites (add --external to test them).")
    return problems


def check_external(urls: set[str]) -> list[str]:
    problems = []
    for url in sorted(urls):
        url = "https:" + url if url.startswith("//") else url
        status, info, _ = fetch(url, "HEAD")
        if status in (403, 405) or status == 0:
            status, info, _ = fetch(url)
        if status == 0 or status >= 400:
            problems.append(f"external link failed ({status or info}): {url}")
    return problems


def check_site(start: str, max_pages: int, external: bool) -> list[str]:
    host = urlparse(start).netloc
    queue, seen, checked, problems, outside = deque([start]), {start}, {}, [], set()
    crawled = 0
    while queue and crawled < max_pages:
        url = queue.popleft()
        status, kind, body = fetch(url)
        checked[url] = status
        if status == 0 or status >= 400:
            continue
        if "html" not in kind:
            continue
        crawled += 1
        print(f"  crawled {url}")
        for link_kind, raw in parse(body).links:
            if not raw.strip() or raw.startswith(SKIP):
                continue
            absolute = urldefrag(urljoin(url, raw.strip()))[0]
            if urlparse(absolute).netloc != host:
                outside.add(absolute)
                continue
            if absolute in checked:
                status = checked[absolute]
            elif link_kind == "link" and absolute not in seen:
                seen.add(absolute)
                queue.append(absolute)
                continue
            elif absolute in seen:
                continue
            else:
                status = fetch(absolute, "HEAD")[0]
                if status in (0, 405):
                    status = fetch(absolute)[0]
                checked[absolute] = status
            if status == 0 or status >= 400:
                problems.append(f"{url}: {link_kind} returns {status or 'no response'} -> {raw}")
    for url, status in checked.items():
        if (status == 0 or status >= 400) and not any(url in p for p in problems):
            problems.append(f"page returns {status or 'no response'}: {url}")
    print(f"Crawled {crawled} pages on {host}" + (" (limit reached, raise --max-pages)" if queue else "") + ".")
    if external:
        problems += check_external(outside)
    elif outside:
        print(f"{len(outside)} links go to other websites (add --external to test them).")
    return problems


def main() -> None:
    parser = ArgumentParser(description="Report broken links, missing images and bad #anchors on a website or local folder.")
    parser.add_argument("target", help="a folder of HTML files, or a website address starting with https://")
    parser.add_argument("--max-pages", type=int, default=100, help="live sites: stop after this many pages (default 100)")
    parser.add_argument("--external", action="store_true", help="also test links to other websites (slower)")
    args = parser.parse_args()

    if args.target.startswith(("http://", "https://")):
        problems = check_site(args.target, args.max_pages, args.external)
    else:
        root = Path(args.target)
        if not root.is_dir():
            sys.exit(f"{root} is not a folder or a web address")
        problems = check_folder(root, args.external)

    if problems:
        print(f"\n{len(problems)} problems found:")
        for problem in sorted(set(problems)):
            print("  x " + problem)
        sys.exit(1)
    print("\nNo broken links found.")


if __name__ == "__main__":
    main()
