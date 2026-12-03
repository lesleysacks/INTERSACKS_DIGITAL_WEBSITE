"""Make a contact sheet: one page showing many photos as numbered thumbnails.

Great for sending a client a quick overview ("which of these do you want on the
website?"), checking a photo shoot, or printing a catalogue of stock.

Needs: pip install Pillow

Examples:
    python contact_sheet.py photos/                         (contact-sheet.jpg, 4 across)
    python contact_sheet.py photos/ --columns 5 --title "Oak Hollow, June shoot"
    python contact_sheet.py photos/ --pdf                   (A4 pages in one PDF, ready to print or email)
"""
from argparse import ArgumentParser
from pathlib import Path
import sys

try:
    from PIL import Image, ImageDraw, ImageFont, ImageOps
except ImportError:  # pragma: no cover
    sys.exit("This script needs Pillow. Install it with:  pip install Pillow")

SUPPORTED = {".jpg", ".jpeg", ".png", ".webp"}


def font(size: int):
    for name in ("DejaVuSans.ttf", "Arial.ttf", "arial.ttf", "Helvetica.ttc"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


def sheet(files: list[Path], start: int, columns: int, page_w: int, rows: int | None, title: str) -> Image.Image:
    gap = page_w // 60
    cell = (page_w - gap * (columns + 1)) // columns
    label_h = max(18, cell // 9)
    header = gap * 5 if title else gap
    count_rows = rows or -(-len(files) // columns)
    page_h = header + count_rows * (cell + label_h + gap) + gap
    page = Image.new("RGB", (page_w, page_h), "white")
    draw = ImageDraw.Draw(page)
    small = font(max(11, label_h * 2 // 3))
    if title:
        draw.text((gap, gap * 1.5), title, fill="#14202d", font=font(gap * 2))
    for index, path in enumerate(files):
        row, col = divmod(index, columns)
        x = gap + col * (cell + gap)
        y = header + row * (cell + label_h + gap)
        draw.rectangle([x, y, x + cell, y + cell], fill="#f0f0ec")
        try:
            with Image.open(path) as original:
                thumb = ImageOps.exif_transpose(original).convert("RGB")
                thumb.thumbnail((cell, cell), Image.LANCZOS)
                page.paste(thumb, (x + (cell - thumb.width) // 2, y + (cell - thumb.height) // 2))
        except OSError:
            draw.text((x + 8, y + 8), "Can't open", fill="#9c3d3d", font=small)
        name = f"{start + index}. {path.name}"
        while draw.textlength(name, font=small) > cell and len(name) > 8:
            name = name[:-4] + "…"
        draw.text((x, y + cell + 3), name, fill="#3d4650", font=small)
    return page


def main() -> None:
    parser = ArgumentParser(description="Create a numbered thumbnail overview (contact sheet) of a folder of photos.")
    parser.add_argument("folder", type=Path)
    parser.add_argument("--columns", type=int, default=4)
    parser.add_argument("--title", default="", help="heading at the top of the sheet")
    parser.add_argument("--pdf", action="store_true", help="make A4 pages in a PDF instead of one long JPG")
    parser.add_argument("-o", "--output", type=Path, help="output file (default contact-sheet.jpg / .pdf in the folder)")
    parser.add_argument("--force", action="store_true", help="overwrite the output if it exists")
    args = parser.parse_args()

    files = sorted(p for p in args.folder.iterdir() if p.suffix.lower() in SUPPORTED and not p.stem.startswith("contact-sheet"))
    if not files:
        sys.exit("No JPG, PNG or WebP images found.")
    output = args.output or args.folder / ("contact-sheet.pdf" if args.pdf else "contact-sheet.jpg")
    if output.exists() and not args.force:
        sys.exit(f"{output} already exists. Use --force to replace it.")
    columns = max(1, args.columns)

    if args.pdf:
        width = 1654  # A4 at 200 dpi
        gap = width // 60
        cell = (width - gap * (columns + 1)) // columns
        rows = max(1, (2339 - gap * 6) // (cell + max(18, cell // 9) + gap))
        per_page = rows * columns
        pages = []
        for start in range(0, len(files), per_page):
            page = sheet(files[start:start + per_page], start + 1, columns, width, rows, args.title if not start else "")
            full = Image.new("RGB", (width, 2339), "white")
            full.paste(page, (0, 0))
            pages.append(full)
        pages[0].save(output, "PDF", resolution=200, save_all=True, append_images=pages[1:])
        print(f"Saved {len(files)} photos on {len(pages)} A4 pages: {output}")
    else:
        sheet(files, 1, columns, 2000, None, args.title).save(output, "JPEG", quality=88, optimize=True)
        print(f"Saved a contact sheet of {len(files)} photos: {output}")


if __name__ == "__main__":
    main()
