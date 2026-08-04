#!/usr/bin/env python3
"""Generate every favicon, app icon, and the OG image from the mascot artwork.

Source of truth is mascot.png (square, mascot on a plain background). Everything
else in assets/icons/ is generated, so edit the mascot and re-run `make icons`.

The mascot is full-body, which is unreadable at 16px, so the small icons use an
auto-detected crop of the head. Pass --head-box to override the detection.
"""

import argparse
import base64
import io
import os
import shutil
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))

# name -> pixel size. Square crops of the head, because the full figure is an
# unreadable smudge below ~64px.
ICON_SIZES = {
    "favicon-16.png": 16,
    "favicon-32.png": 32,
    "icon-192.png": 192,
    "icon-512.png": 512,
}
APPLE_TOUCH = ("apple-touch-icon.png", 180)
# The in-page logo keeps the full figure, so it is height-constrained instead
# of square. Rendered oversized for retina; CSS sets the display height.
LOGO_HEIGHT = 256
OG_SIZE = (1200, 630)


def strip_outer_background(img, tolerance=32):
    """Clear the background surrounding the subject, keeping interior whites.

    Flood-fills inward from the border so white shirts, socks, and eye
    highlights survive; only background connected to an edge is removed.
    """
    img = img.convert("RGBA")
    rgb = img.convert("RGB")
    sentinel = (255, 0, 255)
    w, h = rgb.size
    seeds = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (w // 2, h - 1)]
    for seed in seeds:
        if rgb.getpixel(seed) == sentinel:
            continue
        ImageDraw.floodfill(rgb, seed, sentinel, thresh=tolerance)

    cleared = rgb.load()
    px = img.load()
    for y in range(h):
        for x in range(w):
            if cleared[x, y] == sentinel:
                px[x, y] = (0, 0, 0, 0)
    return img


def content_box(img):
    box = img.getbbox()
    if box is None:
        raise SystemExit("mascot image is fully transparent after background removal")
    return box


def square_around(box, canvas, padding=0.06):
    """Fit a padded square inside a box, clamped to the canvas.

    Uses the box's *shorter* side. Hair ribbons and outstretched arms make a
    head box much wider than it is tall, and squaring on the longer side would
    drag the torso into the crop and leave the face a few pixels wide at 16px.
    """
    x0, y0, x1, y1 = box
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    side = min(x1 - x0, y1 - y0) * (1 + padding * 2)
    half = side / 2
    cw, ch = canvas
    cx = min(max(cx, half), max(cw - half, half))
    cy = min(max(cy, half), max(ch - half, half))
    return (int(cx - half), int(cy - half), int(cx + half), int(cy + half))


def detect_head(img, head_frac):
    """Bounding box of the head, taken from the top slice of the subject."""
    x0, y0, x1, y1 = content_box(img)
    cut = y0 + int((y1 - y0) * head_frac)
    top = img.crop((x0, y0, x1, cut))
    inner = top.getbbox()
    if inner is None:
        raise SystemExit("could not find the head; pass --head-box x,y,w,h")
    return (x0 + inner[0], y0 + inner[1], x0 + inner[2], y0 + inner[3])


def render_og(mascot, out_path, svg_path):
    """Render og-image.svg with the mascot inlined as a data URI.

    cairosvg is invoked as a CLI because it is commonly installed under a
    different interpreter than the one running this script.
    """
    fitted = mascot.copy()
    fitted.thumbnail((520, 560), Image.LANCZOS)
    buf = io.BytesIO()
    fitted.save(buf, format="PNG")
    data_uri = "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode()

    svg = open(svg_path, encoding="utf-8").read()
    if "MASCOT_DATA_URI" not in svg:
        raise SystemExit("og-image.svg is missing the MASCOT_DATA_URI placeholder")

    if shutil.which("cairosvg") is None:
        print("  SKIP og-image.png (cairosvg not on PATH: pip install cairosvg)")
        return
    with tempfile.NamedTemporaryFile("w", suffix=".svg", delete=False,
                                     encoding="utf-8") as tmp:
        tmp.write(svg.replace("MASCOT_DATA_URI", data_uri))
        tmp_path = tmp.name
    try:
        subprocess.run(["cairosvg", tmp_path, "-o", out_path,
                        "--output-width", str(OG_SIZE[0]),
                        "--output-height", str(OG_SIZE[1])], check=True)
    finally:
        os.unlink(tmp_path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", default=os.path.join(HERE, "mascot.png"))
    ap.add_argument("--out-dir", default=HERE)
    ap.add_argument("--svg", default=os.path.join(HERE, "og-image.svg"))
    ap.add_argument("--head-frac", type=float, default=0.52,
                    help="fraction of subject height treated as head (default 0.52)")
    ap.add_argument("--head-box", default="",
                    help="override head detection with x,y,w,h in source pixels")
    ap.add_argument("--head-pad", type=float, default=0.06,
                    help="padding added around the head crop (default 0.06)")
    ap.add_argument("--keep-background", action="store_true",
                    help="skip background removal (use if the mascot is already cut out)")
    args = ap.parse_args()

    if not os.path.exists(args.src):
        sys.exit(f"missing mascot artwork: {args.src}\n"
                 f"Save the mascot there as a square PNG, then re-run.")
    os.makedirs(args.out_dir, exist_ok=True)

    raw = Image.open(args.src)
    mascot = raw.convert("RGBA") if args.keep_background else strip_outer_background(raw)
    full = mascot.crop(content_box(mascot))

    if args.head_box:
        x, y, w, h = (int(v) for v in args.head_box.split(","))
        head_box = (x, y, x + w, y + h)
    else:
        head_box = detect_head(mascot, args.head_frac)
    head = mascot.crop(square_around(head_box, mascot.size, args.head_pad))

    full.save(os.path.join(args.out_dir, "mascot-full.png"))
    head.save(os.path.join(args.out_dir, "mascot-head.png"))

    logo = full.copy()
    logo.thumbnail((LOGO_HEIGHT, LOGO_HEIGHT), Image.LANCZOS)
    logo.save(os.path.join(args.out_dir, "logo-mark.png"))

    for name, size in ICON_SIZES.items():
        head.resize((size, size), Image.LANCZOS).save(os.path.join(args.out_dir, name))

    # iOS renders the touch icon on an opaque tile, so flatten it onto white.
    name, size = APPLE_TOUCH
    tile = Image.new("RGBA", (size, size), (255, 255, 255, 255))
    tile.alpha_composite(head.resize((size, size), Image.LANCZOS))
    tile.convert("RGB").save(os.path.join(args.out_dir, name))

    render_og(full, os.path.join(args.out_dir, "og-image.png"), args.svg)

    print(f"  head crop {head_box} -> {head.size[0]}px square")
    print(f"  full figure {full.size[0]}x{full.size[1]} -> logo {logo.size[0]}x{logo.size[1]}")
    for name in list(ICON_SIZES) + [APPLE_TOUCH[0], "logo-mark.png", "og-image.png",
                                    "mascot-head.png", "mascot-full.png"]:
        print(f"  ok   {name}")


if __name__ == "__main__":
    main()
