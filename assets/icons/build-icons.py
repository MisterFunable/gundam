#!/usr/bin/env python3
"""Generate the logo, app icons, tab icons and link preview from the artwork.

Sources, all in assets/icons/:
  mascot.png       full body, transparent background
  mascot-face.png  head only, transparent background
  favicon.svg      the V-fin and gem: a face is a blur in a browser tab

Everything else here is generated. Needs Pillow. The link preview is only drawn
when --font points to the site's heading font, SpecialGothicCondensedOne-Regular.ttf
from https://github.com/google/fonts (ofl/specialgothiccondensedone).
"""

import argparse
import os
import re

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
TILE = (14, 17, 22, 255)  # --ink


def path(name):
    return os.path.join(HERE, name)


def art(name):
    img = Image.open(path(name)).convert("RGBA")
    return img.crop(img.getchannel("A").getbbox())


def fit(img, width, height):
    img = img.copy()
    img.thumbnail((width, height), Image.LANCZOS)
    return img


def tile(face, size, share):
    """The face centred on an opaque square: phones put their own mask on it."""
    out = Image.new("RGBA", (size, size), TILE)
    img = fit(face, round(size * share), round(size * share))
    out.alpha_composite(img, ((size - img.width) // 2, (size - img.height) // 2))
    return out.convert("RGB")


def tab_icon(size):
    """favicon.svg as a PNG. The file is one rounded square and flat polygons."""
    svg = open(path("favicon.svg"), encoding="utf-8").read()
    k = 16  # drawn large, then scaled down
    img = Image.new("RGBA", (64 * k, 64 * k))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle((0, 0, 64 * k - 1, 64 * k - 1), 14 * k, fill=TILE)
    for points, fill in re.findall(r'<path d="M([\d. ]+)Z" fill="(#\w+)"', svg):
        n = [float(v) * k for v in points.split()]
        draw.polygon(list(zip(n[::2], n[1::2])), fill=fill)
    return img.resize((size, size), Image.LANCZOS)


def link_preview(body, font):
    k = 2
    img = Image.new("RGBA", (1200 * k, 630 * k), "#0b0d11")
    draw = ImageDraw.Draw(img)
    draw.polygon([(770 * k, 0), (1200 * k, 0), (1200 * k, 630 * k), (640 * k, 630 * k)], fill="#171b23")
    draw.text((80 * k, 330 * k), "MECHENABLE", font=ImageFont.truetype(font, 136 * k), fill="#ffffff", anchor="ls")
    draw.text((82 * k, 392 * k), "Metal Build manuals and parts", font=ImageFont.truetype(font, 46 * k), fill="#c7d0e0", anchor="ls")
    figure = fit(body, 457 * k, 570 * k)
    img.alpha_composite(figure, (700 * k, 30 * k))
    return img.convert("RGB").resize((1200, 630), Image.LANCZOS)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--font", help="heading font file, for og-image.png")
    font = ap.parse_args().font
    face, body = art("mascot-face.png"), art("mascot.png")
    done = ["logo.webp", "mascot.webp", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "favicon-16.png", "favicon-32.png"]
    # Three times the size they are shown at.
    fit(face, 168, 168).save(path("logo.webp"), quality=86, method=6)
    fit(body, 600, 600).save(path("mascot.webp"), quality=84, method=6)
    tile(face, 180, .86).save(path("apple-touch-icon.png"), optimize=True)
    # Android may crop to a circle 80% of the tile, so the face stays inside it.
    tile(face, 192, .76).save(path("icon-192.png"), optimize=True)
    tile(face, 512, .76).quantize(256, dither=Image.Dither.NONE).save(path("icon-512.png"), optimize=True)
    for size in (16, 32):
        tab_icon(size).save(path("favicon-%d.png" % size), optimize=True)
    if font:
        link_preview(body, font).save(path("og-image.png"), optimize=True)
        done.append("og-image.png")
    else:
        print("  SKIP og-image.png (pass --font)")
    for name in done:
        print("  ok   %s  %d KB" % (name, os.path.getsize(path(name)) // 1024 + 1))


if __name__ == "__main__":
    main()
