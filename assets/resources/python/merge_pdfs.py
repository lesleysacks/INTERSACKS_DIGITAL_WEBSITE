"""Merge PDF files into one PDF, in the order you choose.

Needs: pip install pypdf

Examples:
    python merge_pdfs.py quote.pdf terms.pdf -o quote-pack.pdf
    python merge_pdfs.py invoices/ -o all-invoices-march.pdf      (every PDF in the folder, A to Z)
    python merge_pdfs.py statements/ --sort date -o statements.pdf (oldest file first)
"""
from argparse import ArgumentParser
from pathlib import Path
import sys

try:
    from pypdf import PdfReader, PdfWriter
except ImportError:  # pragma: no cover - friendly message for first-time users
    sys.exit("This script needs pypdf. Install it with:  pip install pypdf")


def collect(inputs: list[Path], sort: str) -> list[Path]:
    files: list[Path] = []
    for item in inputs:
        if item.is_dir():
            found = [p for p in item.iterdir() if p.is_file() and p.suffix.lower() == ".pdf"]
            key = (lambda p: p.stat().st_mtime) if sort == "date" else (lambda p: p.name.lower())
            files.extend(sorted(found, key=key))
        elif item.is_file() and item.suffix.lower() == ".pdf":
            files.append(item)
        else:
            print(f"Skipping {item} (not a PDF or folder)")
    return files


def merge(files: list[Path], output: Path) -> int:
    writer = PdfWriter()
    pages = 0
    for path in files:
        reader = PdfReader(path)
        if reader.is_encrypted:
            print(f"Skipping {path.name}: it is password protected")
            continue
        for page in reader.pages:
            writer.add_page(page)
            pages += 1
        print(f"  + {path.name} ({len(reader.pages)} pages)")
    with output.open("wb") as handle:
        writer.write(handle)
    return pages


def main() -> None:
    parser = ArgumentParser(description="Merge PDF files (or every PDF in a folder) into one PDF.")
    parser.add_argument("inputs", nargs="+", type=Path, help="PDF files and/or folders, in the order to merge")
    parser.add_argument("-o", "--output", type=Path, default=Path("merged.pdf"), help="output file (default: merged.pdf)")
    parser.add_argument("--sort", choices=["name", "date"], default="name", help="order of PDFs inside a folder")
    parser.add_argument("--force", action="store_true", help="overwrite the output file if it already exists")
    args = parser.parse_args()

    if args.output.exists() and not args.force:
        sys.exit(f"{args.output} already exists. Use --force to overwrite it or choose another name with -o.")
    files = [f for f in collect(args.inputs, args.sort) if f.resolve() != args.output.resolve()]
    if not files:
        sys.exit("No PDF files found.")
    print(f"Merging {len(files)} PDFs into {args.output}:")
    pages = merge(files, args.output)
    print(f"Done. {pages} pages written to {args.output}")


if __name__ == "__main__":
    main()
