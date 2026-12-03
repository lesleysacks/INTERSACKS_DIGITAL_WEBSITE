"""Turn a spreadsheet of invoice lines into neat, printable HTML invoices (one file per invoice).

Save your sheet as CSV with these columns (extra columns are ignored):
    invoice_no, date, client, client_email, description, qty, unit_price

Rows with the same invoice_no become one invoice. Open each HTML file in your
browser and use Print -> Save as PDF to email it.

Needs: Python 3.10+ only (standard library).

Examples:
    python invoices_from_csv.py march.csv --business "Ridgeway Plumbing" --vat
    python invoices_from_csv.py march.csv --business "Ridgeway Plumbing" --bank "FNB 62000000000, branch 250655" --out invoices
    python invoices_from_csv.py --sample > example.csv      (writes a sample CSV to start from)
"""
from argparse import ArgumentParser
from collections import OrderedDict
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
from html import escape
from pathlib import Path
import csv
import re
import sys

SAMPLE = """invoice_no,date,client,client_email,description,qty,unit_price
INV-1001,2026-03-02,Juniper Lane Cafe,accounts@example.co.za,Replace kitchen mixer tap,1,1450
INV-1001,2026-03-02,Juniper Lane Cafe,accounts@example.co.za,Labour (hours),2,480
INV-1002,2026-03-05,Oak Hollow Venue,events@example.co.za,COC inspection,1,1950
"""

CSS = """body{font-family:Arial,Helvetica,sans-serif;color:#14202d;max-width:760px;margin:32px auto;padding:0 24px}
header{display:flex;justify-content:space-between;gap:24px;border-bottom:3px solid #c8a15a;padding-bottom:16px}
h1{margin:0;font-size:28px}.muted{color:#5b6570}table{width:100%;border-collapse:collapse;margin-top:24px}
th{background:#081423;color:#fff;text-align:left;padding:8px;font-size:12px;text-transform:uppercase;letter-spacing:.5px}
td{padding:8px;border-bottom:1px solid #ddd}td.n,th.n{text-align:right;white-space:nowrap}
.totals{margin:16px 0 0 auto;width:280px}.totals p{display:flex;justify-content:space-between;margin:4px 0}
.totals .due{font-size:18px;font-weight:bold;border-top:2px solid #14202d;padding-top:6px}
footer{margin-top:32px;font-size:13px;color:#5b6570}@media print{body{margin:0}}"""


def money(value: Decimal) -> str:
    return "R " + f"{value.quantize(Decimal('0.01'), ROUND_HALF_UP):,.2f}".replace(",", " ")


def number(text: str, row: int, column: str) -> Decimal:
    cleaned = re.sub(r"[^\d.,-]", "", text or "").replace(",", ".")
    if cleaned.count(".") > 1:  # 1.450.00 style thousands separators
        whole, _, cents = cleaned.rpartition(".")
        cleaned = whole.replace(".", "") + "." + cents
    try:
        return Decimal(cleaned)
    except InvalidOperation:
        raise SystemExit(f"Row {row}: '{text}' in {column} is not a number")


def read_invoices(path: Path) -> "OrderedDict[str, dict]":
    invoices: "OrderedDict[str, dict]" = OrderedDict()
    with path.open(newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        headers = {h.strip().lower(): h for h in (reader.fieldnames or [])}
        missing = {"invoice_no", "client", "description", "qty", "unit_price"} - headers.keys()
        if missing:
            raise SystemExit(f"The CSV is missing these columns: {', '.join(sorted(missing))}")
        get = lambda r, k: (r.get(headers.get(k, ""), "") or "").strip()
        for index, row in enumerate(reader, start=2):
            key = get(row, "invoice_no")
            if not key:
                continue
            inv = invoices.setdefault(key, {"date": get(row, "date"), "client": get(row, "client"), "email": get(row, "client_email"), "lines": []})
            inv["lines"].append((get(row, "description"), number(get(row, "qty"), index, "qty"), number(get(row, "unit_price"), index, "unit_price")))
    return invoices


def render(number_: str, inv: dict, business: str, bank: str, vat: bool, terms: str) -> str:
    rows, subtotal = [], Decimal(0)
    for description, qty, price in inv["lines"]:
        amount = qty * price
        subtotal += amount
        rows.append(f"<tr><td>{escape(description)}</td><td class='n'>{qty.normalize():f}</td><td class='n'>{money(price)}</td><td class='n'>{money(amount)}</td></tr>")
    vat_amount = (subtotal * Decimal("0.15")) if vat else Decimal(0)
    vat_row = f"<p><span>VAT (15%)</span><span>{money(vat_amount)}</span></p>" if vat else ""
    return f"""<!doctype html><html lang="en-ZA"><head><meta charset="utf-8"><title>{escape(number_)} | {escape(business)}</title><style>{CSS}</style></head><body>
<header><div><h1>{'Tax invoice' if vat else 'Invoice'}</h1><p class="muted">{escape(business)}</p></div>
<div style="text-align:right"><strong>{escape(number_)}</strong><br><span class="muted">{escape(inv['date'])}</span></div></header>
<p><strong>Bill to:</strong> {escape(inv['client'])}{'<br>' + escape(inv['email']) if inv['email'] else ''}</p>
<table><thead><tr><th>Description</th><th class="n">Qty</th><th class="n">Unit price</th><th class="n">Amount</th></tr></thead><tbody>{''.join(rows)}</tbody></table>
<div class="totals"><p><span>Subtotal</span><span>{money(subtotal)}</span></p>{vat_row}<p class="due"><span>Total due</span><span>{money(subtotal + vat_amount)}</span></p></div>
<footer>{escape(terms)}{'<br>Bank details: ' + escape(bank) if bank else ''}<br>Reference: {escape(number_)}</footer></body></html>"""


def main() -> None:
    parser = ArgumentParser(description="Create one printable HTML invoice per invoice number in a CSV file.")
    parser.add_argument("csv", type=Path, nargs="?")
    parser.add_argument("--business", default="Your Business Name", help="your business name for the header")
    parser.add_argument("--bank", default="", help="bank details printed at the bottom")
    parser.add_argument("--terms", default="Payment due within 7 days. Thank you for your business.")
    parser.add_argument("--vat", action="store_true", help="add 15%% VAT and call it a tax invoice")
    parser.add_argument("--out", type=Path, default=Path("invoices"), help="output folder (default: invoices)")
    parser.add_argument("--force", action="store_true", help="overwrite invoices that already exist")
    parser.add_argument("--sample", action="store_true", help="print a sample CSV and exit")
    args = parser.parse_args()

    if args.sample:
        sys.stdout.write(SAMPLE)
        return
    if not args.csv:
        parser.error("give a CSV file (or use --sample to see the format)")
    invoices = read_invoices(args.csv)
    if not invoices:
        raise SystemExit("No invoice rows found.")
    args.out.mkdir(parents=True, exist_ok=True)
    made = skipped = 0
    for key, inv in invoices.items():
        target = args.out / (re.sub(r"[^A-Za-z0-9_-]+", "-", key) + ".html")
        if target.exists() and not args.force:
            skipped += 1
            continue
        target.write_text(render(key, inv, args.business, args.bank, args.vat, args.terms), encoding="utf-8")
        made += 1
        print(f"  {target}")
    print(f"Created {made} invoices in {args.out}/" + (f", skipped {skipped} that already exist (use --force)" if skipped else ""))


if __name__ == "__main__":
    main()
