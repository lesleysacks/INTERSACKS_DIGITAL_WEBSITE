"""Add your logo or name to photos before you post them, so they can't be passed off as someone else's.

Use a text watermark ("© Fern & Fringe") or a PNG logo with a transparent background.
Copies are saved to a new folder; your originals are never changed.

Needs: pip install Pillow

Examples:
    python watermark.py photos/ --text "© Ridgeway Plumbing"
    python watermark.py photos/ --logo logo.png --position bottom-right --opacity 70
    python watermark.py photos/ --text "@fernandfringe" --position center --size 8
"""
from argparse import ArgumentParser
from pathlib import Path
import sys

try:
    from PIL import Image, ImageDraw, ImageFont, ImageOps
except ImportError:  # pragma: no cover
    sys.exit("This script needs Pillow. Install it with:  pip install Pillow")

SUPPORTED = {".jpg", ".jpeg", ".png", ".webp"}
POSITIONS = ["bottom-right", "bottom-left", "top-right", "top-left", "center"]


def font(size: int):
    for name in ("DejaVuSans-Bold.ttf", "Arial Bold.ttf", "arialbd.ttf", "Helvetica.ttc"):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


def place(base: tuple[int, int], mark: tuple[int, int], position: str, margin: int) -> tuple[int, int]:
    w, h = base
    mw, mh = mark
    x = {"left": margin, "right": w - mw - margin}.get(position.split("-")[-1], (w - mw) // 2)
    y = {"top": margin, "bottom": h - mh - margin}.get(position.split("-")[0], (h - mh) // 2)
    return x, y


def text_mark(text: str, width: int, size_pct: float, opacity: int) -> Image.Image:
    size = max(12, int(width * size_pct / 100))
    face = font(size)
    box = ImageDraw.Draw(Image.new("RGBA", (1, 1))).textbbox((0, 0), text, font=face, stroke_width=max(1, size // 18))
    mark = Image.new("RGBA", (box[2] - box[0] + 4, box[3] - box[1] + 4), (0, 0, 0, 0))
    draw = ImageDraw.Draw(mark)
    alpha = int(255 * opacity / 100)
    draw.text((2 - box[0], 2 - box[1]), text, font=face, fill=(255, 255, 255, alpha),
              stroke_width=max(1, size // 18), stroke_fill=(0, 0, 0, int(alpha * 0.6)))
    return mark


def logo_mark(logo: Image.Image, width: int, size_pct: float, opacity: int) -> Image.Image:
    target_w = max(24, int(width * size_pct * 3 / 100))
    mark = logo.copy()
    mark.thumbnail((target_w, target_w * 4), Image.LANCZOS)
    alpha = mark.getchannel("A").point(lambda a: int(a * opacity / 100))
    mark.putalpha(alpha)
    return mark


def main() -> None:
    parser = ArgumentParser(description="Add a text or logo watermark to copies of your photos.")
    parser.add_argument("source", type=Path, help="an image or a folder of images")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--text", help='watermark text, e.g. "© Your Business"')
    group.add_argument("--logo", type=Path, help="a PNG logo (transparent background works best)")
    parser.add_argument("--position", choices=POSITIONS, default="bottom-right")
    parser.add_argument("--size", type=float, default=4.0, help="text height as %% of photo width (logo is 3x this). Default 4")
    parser.add_argument("--opacity", type=int, default=60, help="0-100, default 60")
    parser.add_argument("--out", type=Path, help="output folder (default: watermarked/ next to the photos)")
    parser.add_argument("--force", action="store_true", help="overwrite files that already exist")
    args = parser.parse_args()

    files = sorted(p for p in args.source.iterdir() if p.suffix.lower() in SUPPORTED) if args.source.is_dir() else [args.source]
    if not files or not files[0].exists():
        sys.exit("No JPG, PNG or WebP images found.")
    out = args.out or (args.source if args.source.is_dir() else args.source.parent) / "watermarked"
    out.mkdir(parents=True, exist_ok=True)
    logo = Image.open(args.logo).convert("RGBA") if args.logo else None
    opacity = max(0, min(100, args.opacity))
    done = skipped = 0
    for path in files:
        target = out / path.name
        if target.exists() and not args.force:
            skipped += 1
            continue
        with Image.open(path) as original:
            image = ImageOps.exif_transpose(original).convert("RGBA")
            mark = logo_mark(logo, image.width, args.size, opacity) if logo else text_mark(args.text, image.width, args.size, opacity)
            layer = Image.new("RGBA", image.size, (0, 0, 0, 0))
            layer.alpha_composite(mark, dest=place(image.size, mark.size, args.position, int(image.width * 0.03)))
            result = Image.alpha_composite(image, layer)
            if path.suffix.lower() in (".jpg", ".jpeg"):
                result.convert("RGB").save(target, "JPEG", quality=90, optimize=True)
            else:
                result.save(target)
        done += 1
        print(f"  {target}")
    print(f"Watermarked {done} photos into {out}/" + (f" ({skipped} already existed; use --force to redo)" if skipped else ""))


if __name__ == "__main__":
    main()
