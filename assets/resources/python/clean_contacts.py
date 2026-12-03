"""Clean up a messy contact list (CSV) before you import it into WhatsApp, Mailchimp or a CRM.

It will:
  * tidy names ("  tHANDI mokoena " -> "Thandi Mokoena")
  * turn South African numbers into international format (082 123 4567 -> +27821234567)
  * lower-case emails and flag ones that can't be real
  * remove duplicates (same email or same phone number), keeping the most complete row

Columns are found by their headings (name / first name / surname, phone / cell / mobile /
whatsapp, email). Your original file is never changed.

Needs: Python 3.10+ only (standard library).

Examples:
    python clean_contacts.py contacts.csv
    python clean_contacts.py export.csv -o clean.csv
"""
from argparse import ArgumentParser
from pathlib import Path
import csv
import re
import sys

EMAIL = re.compile(r"^[^\s@]+@[^\s@]+\.[a-z]{2,}$")
SMALL = {"van", "der", "de", "du", "le", "la", "von"}


def find(headers: list[str], *words: str) -> str | None:
    for header in headers:
        low = header.strip().lower()
        if any(word in low for word in words):
            return header
    return None


def tidy_name(name: str) -> str:
    parts = name.split()
    out = []
    for index, part in enumerate(parts):
        low = part.lower()
        if index and low in SMALL:
            out.append(low)
        else:
            out.append("-".join(p[:1].upper() + p[1:] for p in low.split("-")))
            out[-1] = re.sub(r"\b(Mc|O')(\w)", lambda m: m.group(1) + m.group(2).upper(), out[-1])
    return " ".join(out)


def tidy_phone(raw: str) -> tuple[str, bool]:
    digits = re.sub(r"\D", "", raw or "")
    if not digits:
        return "", True
    if digits.startswith("00"):
        digits = digits[2:]
    if digits.startswith("0") and len(digits) == 10:
        digits = "27" + digits[1:]
    if len(digits) == 9 and digits[0] in "678":
        digits = "27" + digits
    ok = (digits.startswith("27") and len(digits) == 11) or (not digits.startswith("27") and 8 <= len(digits) <= 15)
    return ("+" + digits if ok else raw.strip()), ok


def main() -> None:
    parser = ArgumentParser(description="Tidy names, phone numbers and emails in a contact CSV and remove duplicates.")
    parser.add_argument("csv", type=Path)
    parser.add_argument("-o", "--output", type=Path, help="cleaned file (default: <name>-clean.csv)")
    args = parser.parse_args()

    output = args.output or args.csv.with_name(args.csv.stem + "-clean.csv")
    problems_file = output.with_name(output.stem + "-check.csv")
    if output.resolve() == args.csv.resolve():
        sys.exit("Choose a different output file: the original is never overwritten.")

    with args.csv.open(newline="", encoding="utf-8-sig") as handle:
        reader = csv.DictReader(handle)
        headers = reader.fieldnames or []
        rows = list(reader)
    name_col = find(headers, "full name", "name") if not find(headers, "first") else None
    first_col, last_col = find(headers, "first"), find(headers, "surname", "last")
    phone_col = find(headers, "whatsapp", "mobile", "cell", "phone", "tel", "number")
    email_col = find(headers, "email", "e-mail")
    if not (phone_col or email_col):
        sys.exit("Couldn't find a phone or email column. Check the headings in the first row.")

    cleaned, check, seen = [], [], {}
    for row in rows:
        row = {k: (v or "").strip() for k, v in row.items() if k is not None}
        notes = []
        for col in (name_col, first_col, last_col):
            if col and row.get(col):
                row[col] = tidy_name(row[col])
        if phone_col:
            row[phone_col], ok = tidy_phone(row.get(phone_col, ""))
            if not ok:
                notes.append("phone number looks wrong")
        if email_col:
            row[email_col] = row.get(email_col, "").lower().replace(" ", "")
            if row[email_col] and not EMAIL.match(row[email_col]):
                notes.append("email looks wrong")
        if not any(row.values()):
            continue
        keys = [k for k in ((email_col and row.get(email_col)), (phone_col and row.get(phone_col))) if k]
        dup = next((seen[k] for k in keys if k in seen), None)
        if dup is not None:
            kept = cleaned[dup]
            for k, v in row.items():  # fill gaps in the row we kept
                if v and not kept.get(k):
                    kept[k] = v
            continue
        index = len(cleaned)
        cleaned.append(row)
        for k in keys:
            seen[k] = index
        if notes:
            check.append({**row, "problem": "; ".join(notes)})

    with output.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=headers, extrasaction="ignore")
        writer.writeheader()
        writer.writerows(cleaned)
    print(f"Read {len(rows)} rows. Wrote {len(cleaned)} clean contacts to {output} ({len(rows) - len(cleaned)} duplicates or blank rows removed).")
    if check:
        with problems_file.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=[*headers, "problem"], extrasaction="ignore")
            writer.writeheader()
            writer.writerows(check)
        print(f"{len(check)} rows need a human look: see {problems_file}")


if __name__ == "__main__":
    main()
