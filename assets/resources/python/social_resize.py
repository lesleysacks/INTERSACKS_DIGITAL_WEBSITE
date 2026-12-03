"""Resize photos to the exact sizes social media wants, in one go.

Presets:
  square      1080 x 1080   Instagram / Facebook feed
  portrait    1080 x 1350   Instagram portrait (shows biggest in the feed)
  story       1080 x 1920   Instagram, Facebook & WhatsApp Status, TikTok
  landscape   1200 x 630    Facebook link image, website share image
  linkedin    1200 x 627    LinkedIn post
  x           1600 x 900    X (Twitter) post
  youtube     1280 x 720    YouTube thumbnail

"crop" (default) fills the frame and trims the edges; "fit" keeps the whole
photo and pads it with a colour. Originals are never changed.

Needs: pip install Pillow

Examples:
    python social_resize.py photos/                          (square, portrait and story)
    python social_resize.py photos/ --preset story landscape
    python social_resize.py logo.png --preset square --mode fit --background "#081423"
"""
from argparse import ArgumentParser
from pathlib import Path
import sys

try:
    from PIL import Image, ImageOps
except ImportError:  # pragma: no cover
    sys.exit("This script needs Pillow. Install it with:  pip install Pillow")

PRESETS = {
    "square": (1080, 1080), "portrait": (1080, 1350), "story": (1080, 1920), "landscape": (1200, 630),
    "linkedin": (1200, 627), "x": (1600, 900), "youtube": (1280, 720),
}
SUPPORTED = {".jpg", ".jpeg", ".png", ".webp"}


def make(image: Image.Image, size: tuple[int, int], mode: str, background: str, focus: tuple[float, float]) -> Image.Image:
    if mode == "crop":
        return ImageOps.fit(image, size, Image.LANCZOS, centering=focus)
    fitted = ImageOps.contain(image, size, Image.LANCZOS)
    canvas = Image.new("RGB", size, background)
    canvas.paste(fitted, ((size[0] - fitted.width) // 2, (size[1] - fitted.height) // 2), fitted if fitted.mode == "RGBA" else None)
    return canvas


def main() -> None:
    parser = ArgumentParser(description="Resize photos to social media sizes (crop to fill, or fit with padding).")
    parser.add_argument("source", type=Path, help="an image or a folder of images")
    parser.add_argument("--preset", nargs="+", choices=sorted(PRESETS), default=["square", "portrait", "story"])
    parser.add_argument("--mode", choices=["crop", "fit"], default="crop")
    parser.add_argument("--background", default="#ffffff", help="padding colour for --mode fit (default white)")
    parser.add_argument("--focus", choices=["center", "top", "bottom", "left", "right"], default="center", help="what to keep when cropping")
    parser.add_argument("--out", type=Path, help="output folder (default: social/ next to the photos)")
    parser.add_argument("--quality", type=int, default=86)
    parser.add_argument("--force", action="store_true", help="overwrite files that already exist")
    args = parser.parse_args()

    files = sorted(p for p in args.source.iterdir() if p.suffix.lower() in SUPPORTED) if args.source.is_dir() else [args.source]
    if not files or not files[0].exists():
        sys.exit("No JPG, PNG or WebP images found.")
    out = args.out or (args.source if args.source.is_dir() else args.source.parent) / "social"
    focus = {"center": (0.5, 0.5), "top": (0.5, 0.15), "bottom": (0.5, 0.85), "left": (0.15, 0.5), "right": (0.85, 0.5)}[args.focus]
    made = skipped = 0
    for path in files:
        with Image.open(path) as original:
            image = ImageOps.exif_transpose(original)
            image = image.convert("RGBA" if image.mode in ("RGBA", "LA", "P") else "RGB")
            for name in args.preset:
                folder = out / name
                folder.mkdir(parents=True, exist_ok=True)
                target = folder / f"{path.stem}_{name}.jpg"
                if target.exists() and not args.force:
                    skipped += 1
                    continue
                result = make(image, PRESETS[name], args.mode, args.background, focus)
                if result.mode == "RGBA":
                    flat = Image.new("RGB", result.size, args.background)
                    flat.paste(result, mask=result.split()[-1])
                    result = flat
                result.save(target, "JPEG", quality=args.quality, optimize=True, progressive=True)
                made += 1
        print(f"  {path.name}")
    print(f"Made {made} images in {out}/" + (f" ({skipped} already existed; use --force to redo)" if skipped else ""))


if __name__ == "__main__":
    main()
