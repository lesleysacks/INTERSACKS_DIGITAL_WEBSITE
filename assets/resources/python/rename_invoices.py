"""Give a folder of invoices, receipts or scans tidy, date-first file names.

    IMG_2041.jpg          ->  2026-03-14_receipt_001.jpg
    Invoice (3).pdf       ->  2026-03-15_receipt_002.pdf

The date comes from the first date written inside a PDF (if pypdf is installed),
otherwise from the file's last-modified date. Sorting by name then sorts by date,
which your bookkeeper will love.

SAFE BY DEFAULT: it only shows what it would do. Add --apply to rename, and a
rename-log.csv is written so you can see the old and new names.

Needs: Python 3.10+. Optional: pip install pypdf (to read dates inside PDFs)

Examples:
    python rename_invoices.py ~/Downloads/receipts --prefix receipt
    python rename_invoices.py ~/Downloads/receipts --prefix receipt --apply
"""
from argparse import ArgumentParser
from datetime import date, datetime
from pathlib import Path
import csv
import re

try:
    from pypdf import PdfReader
except ImportError:
    PdfReader = None

EXTENSIONS = {".pdf", ".jpg", ".jpeg", ".png", ".heic", ".webp"}
MONTHS = {m: i for i, m in enumerate(["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}
PATTERNS = [
    (re.compile(r"\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b"), "ymd"),
    (re.compile(r"\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b"), "dmy"),  # South African order: day first
    (re.compile(r"\b(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\s+(20\d{2})\b"), "d-mon-y"),
]


def find_date(text: str) -> date | None:
    for pattern, kind in PATTERNS:
        for match in pattern.finditer(text):
            a, b, c = match.groups()
            try:
                if kind == "ymd":
                    return date(int(a), int(b), int(c))
                if kind == "dmy":
                    return date(int(c), int(b), int(a))
                month = MONTHS.get(b[:3].lower())
                if month:
                    return date(int(c), month, int(a))
            except ValueError:
                continue
    return None


def date_for(path: Path) -> tuple[date, str]:
    if PdfReader and path.suffix.lower() == ".pdf":
        try:
            reader = PdfReader(path)
            text = " ".join((page.extract_text() or "") for page in reader.pages[:2])
            found = find_date(text)
            if found:
                return found, "inside PDF"
        except Exception:
            pass
    found = find_date(path.stem.replace("_", "-"))
    if found:
        return found, "file name"
    return datetime.fromtimestamp(path.stat().st_mtime).date(), "modified date"


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-") or "file"


def main() -> None:
    parser = ArgumentParser(description="Rename invoices and receipts to YYYY-MM-DD_prefix_001.ext (dry run unless --apply).")
    parser.add_argument("folder", type=Path)
    parser.add_argument("--prefix", default="invoice", help="word in the middle of each name (default: invoice)")
    parser.add_argument("--apply", action="store_true", help="actually rename the files (otherwise only preview)")
    args = parser.parse_args()

    if not args.folder.is_dir():
        raise SystemExit(f"{args.folder} is not a folder")
    files = [p for p in args.folder.iterdir() if p.is_file() and p.suffix.lower() in EXTENSIONS]
    if not files:
        raise SystemExit("No PDFs or images found.")

    dated = sorted(((date_for(p), p) for p in files), key=lambda item: (item[0][0], item[1].name.lower()))
    prefix = slug(args.prefix)
    plan = []
    taken = {p.name for p in args.folder.iterdir()}
    for number, ((when, source), path) in enumerate(dated, 1):
        new_name = f"{when.isoformat()}_{prefix}_{number:03d}{path.suffix.lower()}"
        if new_name == path.name:
            continue
        if new_name in taken:
            print(f"  ! {path.name}: {new_name} already exists, skipping")
            continue
        plan.append((path, path.with_name(new_name), source))
        taken.add(new_name)

    for old, new, source in plan:
        print(f"  {old.name}  ->  {new.name}   (date from {source})")
    if not plan:
        print("Nothing to rename.")
        return
    if not args.apply:
        print(f"\nDry run: {len(plan)} files would be renamed. Run again with --apply to do it.")
        return

    log = args.folder / "rename-log.csv"
    with log.open("a", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        if handle.tell() == 0:
            writer.writerow(["renamed_at", "old_name", "new_name", "date_source"])
        for old, new, source in plan:
            old.rename(new)
            writer.writerow([datetime.now().isoformat(timespec="seconds"), old.name, new.name, source])
    print(f"\nRenamed {len(plan)} files. Old and new names are in {log.name}.")


if __name__ == "__main__":
    main()
