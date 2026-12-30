#!/usr/bin/env python3
"""Generate the app icons, tab icons and link preview from the artwork.

Sources, all in assets/icons/:
  mascot.png       full body, transparent background
  mascot-face.png  head only, transparent background

logo.svg is drawn by hand. Everything else here is generated. Needs Pillow. The link preview is only drawn
when --font points to the site's heading font, SpecialGothicCondensedOne-Regular.ttf
from https://github.com/google/fonts (ofl/specialgothiccondensedone).
"""

import argparse
import os

from PIL import Image, ImageChops, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
TILE = (14, 17, 22, 255)  # --ink
TAB_CROP = (150, 130, 830, 810)  # in mascot-face.png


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
    """Only the face and V-fin: the whole head is a blur at 16 px."""
    k = 16  # drawn large, then scaled down
    img = Image.open(path("mascot-face.png")).convert("RGBA").crop(TAB_CROP).resize((size * k, size * k), Image.LANCZOS)
    mask = Image.new("L", img.size)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * k - 1, size * k - 1), size * k * .2, fill=255)
    img.putalpha(ImageChops.multiply(img.getchannel("A"), mask))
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
    done = ["mascot.webp", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "favicon-16.png", "favicon-32.png", "favicon-48.png"]
    # Three times the size they are shown at.
    fit(body, 600, 600).save(path("mascot.webp"), quality=84, method=6)
    tile(face, 180, .86).save(path("apple-touch-icon.png"), optimize=True)
    # Android may crop to a circle 80% of the tile, so the face stays inside it.
    tile(face, 192, .76).save(path("icon-192.png"), optimize=True)
    tile(face, 512, .76).quantize(256, dither=Image.Dither.NONE).save(path("icon-512.png"), optimize=True)
    for size in (16, 32, 48):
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
