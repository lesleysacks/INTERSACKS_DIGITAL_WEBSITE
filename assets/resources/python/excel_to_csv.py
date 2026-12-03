"""Save every sheet of an Excel workbook (.xlsx) as its own CSV file.

Handy before importing into accounting software, Google Sheets, a CRM or another script.
Formulas are saved as their last calculated values. Dates become YYYY-MM-DD.

Needs: pip install openpyxl

Examples:
    python excel_to_csv.py stock.xlsx                  (writes stock_<sheet>.csv next to it)
    python excel_to_csv.py stock.xlsx --sheet Prices   (only one sheet)
    python excel_to_csv.py reports/ --out csv          (every .xlsx in a folder)
"""
from argparse import ArgumentParser
from datetime import date, datetime
from pathlib import Path
import csv
import re
import sys

try:
    from openpyxl import load_workbook
except ImportError:  # pragma: no cover
    sys.exit("This script needs openpyxl. Install it with:  pip install openpyxl")


def cell_text(value) -> str:
    if value is None:
        return ""
    if isinstance(value, datetime):
        return value.strftime("%Y-%m-%d") if value.time() == datetime.min.time() else value.isoformat(sep=" ", timespec="minutes")
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


def convert(book: Path, out: Path, only: str | None, force: bool) -> int:
    workbook = load_workbook(book, read_only=True, data_only=True)
    names = [only] if only else workbook.sheetnames
    written = 0
    for name in names:
        if name not in workbook.sheetnames:
            print(f"  {book.name}: no sheet called '{name}' (sheets: {', '.join(workbook.sheetnames)})")
            continue
        sheet = workbook[name]
        target = out / f"{book.stem}_{re.sub(r'[^A-Za-z0-9_-]+', '-', name).strip('-') or 'sheet'}.csv"
        if target.exists() and not force:
            print(f"  skip {target.name} (exists, use --force)")
            continue
        rows = [[cell_text(v) for v in row] for row in sheet.iter_rows(values_only=True)]
        while rows and not any(rows[-1]):  # drop empty rows at the bottom
            rows.pop()
        width = max((max((i + 1 for i, v in enumerate(r) if v), default=0) for r in rows), default=0)
        with target.open("w", newline="", encoding="utf-8-sig") as handle:
            csv.writer(handle).writerows(r[:width] for r in rows)
        print(f"  {target}  ({len(rows)} rows)")
        written += 1
    workbook.close()
    return written


def main() -> None:
    parser = ArgumentParser(description="Convert each sheet of an .xlsx workbook into a CSV file.")
    parser.add_argument("source", type=Path, help="an .xlsx file or a folder of them")
    parser.add_argument("--sheet", help="only convert this sheet")
    parser.add_argument("--out", type=Path, help="folder for the CSV files (default: next to the workbook)")
    parser.add_argument("--force", action="store_true", help="overwrite CSV files that already exist")
    args = parser.parse_args()

    books = sorted(args.source.glob("*.xlsx")) if args.source.is_dir() else [args.source]
    books = [b for b in books if b.suffix.lower() == ".xlsx" and not b.name.startswith("~$")]
    if not books:
        sys.exit("No .xlsx files found. (Old .xls files: open them in Excel and save as .xlsx first.)")
    total = 0
    for book in books:
        out = args.out or book.parent
        out.mkdir(parents=True, exist_ok=True)
        total += convert(book, out, args.sheet, args.force)
    print(f"Done: {total} CSV files written.")


if __name__ == "__main__":
    main()
