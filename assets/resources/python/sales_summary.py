"""Turn a sales export (CSV) into monthly totals and your best sellers.

Works with exports from Yoco, SnapScan, Shopify, WooCommerce, your bank or a
spreadsheet. Point it at the date and amount columns (it guesses them from the
headings) and optionally a product or category column.

Prints a small report and saves sales-by-month.csv for charts or your accountant.

Needs: Python 3.10+ only (standard library).

Examples:
    python sales_summary.py yoco-export.csv
    python sales_summary.py orders.csv --date "Created at" --amount Total --item "Lineitem name"
    python sales_summary.py sales.csv --top 10 --out summary.csv
"""
from argparse import ArgumentParser
from collections import defaultdict
from datetime import datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path
import csv
import re
import sys

FORMATS = ["%Y-%m-%d", "%Y/%m/%d", "%d/%m/%Y", "%d-%m-%Y", "%d.%m.%Y", "%d %b %Y", "%d %B %Y", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M:%S", "%Y-%m-%d %H:%M", "%d/%m/%Y %H:%M"]


def guess(headers: list[str], words: list[str]) -> str | None:
    for word in words:
        for header in headers:
            if word in header.lower():
                return header
    return None


def parse_date(text: str) -> datetime | None:
    text = text.strip()
    text = re.sub(r"(\.\d+)?(Z|[+-]\d{2}:?\d{2})$", "", text)  # drop time zones
    for fmt in FORMATS:
        try:
            return datetime.strptime(text, fmt)
        except ValueError:
            continue
    return None


def parse_amount(text: str) -> Decimal | None:
    cleaned = re.sub(r"[^\d,.\-]", "", text or "")
    if "," in cleaned and "." not in cleaned:
        cleaned = cleaned.replace(",", ".")
    cleaned = cleaned.replace(",", "")
    try:
        return Decimal(cleaned) if cleaned not in ("", "-", ".") else None
    except InvalidOperation:
        return None


def rand(value: Decimal) -> str:
    return "R " + f"{value:,.2f}".replace(",", " ")


def main() -> None:
    parser = ArgumentParser(description="Monthly sales totals and top sellers from a CSV export.")
    parser.add_argument("csv", type=Path)
    parser.add_argument("--date", help="name of the date column (guessed if left out)")
    parser.add_argument("--amount", help="name of the amount column (guessed if left out)")
    parser.add_argument("--item", help="product, service or category column for the top sellers list")
    parser.add_argument("--top", type=int, default=5, help="how many top sellers to show (default 5)")
    parser.add_argument("--out", type=Path, default=Path("sales-by-month.csv"))
    args = parser.parse_args()

    with args.csv.open(newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        headers = reader.fieldnames or []
        rows = list(reader)
    date_col = args.date or guess(headers, ["date", "created", "time", "day"])
    amount_col = args.amount or guess(headers, ["total", "amount", "gross", "value", "price", "sales"])
    item_col = args.item or guess(headers, ["product", "item", "service", "category", "description"])
    if not date_col or not amount_col:
        sys.exit(f"Couldn't guess the columns. Use --date and --amount. Columns found: {', '.join(headers)}")
    print(f"Using date: '{date_col}', amount: '{amount_col}'" + (f", item: '{item_col}'" if item_col else ""))

    months: dict[str, list] = defaultdict(lambda: [Decimal(0), 0])
    items: dict[str, Decimal] = defaultdict(Decimal)
    skipped = 0
    for row in rows:
        when, amount = parse_date(row.get(date_col, "") or ""), parse_amount(row.get(amount_col, "") or "")
        if not when or amount is None:
            skipped += 1
            continue
        key = when.strftime("%Y-%m")
        months[key][0] += amount
        months[key][1] += 1
        if item_col and row.get(item_col):
            items[row[item_col].strip()] += amount

    if not months:
        sys.exit("No rows had a readable date and amount.")
    print(f"\n{'Month':<10}{'Sales':>16}{'Count':>8}{'Avg sale':>14}{'vs last':>10}")
    previous = None
    with args.out.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(["month", "total", "transactions", "average", "change_vs_previous_pct"])
        for key in sorted(months):
            total, count = months[key]
            change = f"{(total - previous) / previous * 100:+.0f}%" if previous else ""
            print(f"{key:<10}{rand(total):>16}{count:>8}{rand(total / count):>14}{change:>10}")
            writer.writerow([key, f"{total:.2f}", count, f"{total / count:.2f}", change.rstrip('%')])
            previous = total or None
    grand = sum(v[0] for v in months.values())
    print(f"\nTotal: {rand(grand)} over {sum(v[1] for v in months.values())} sales in {len(months)} months.")
    if items:
        print(f"\nTop {args.top} by sales value:")
        for name, total in sorted(items.items(), key=lambda kv: kv[1], reverse=True)[:args.top]:
            print(f"  {rand(total):>14}  {name}")
    if skipped:
        print(f"\n{skipped} rows were skipped (no readable date or amount).")
    print(f"Saved monthly totals to {args.out}")


if __name__ == "__main__":
    main()
