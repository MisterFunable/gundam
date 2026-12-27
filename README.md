# Mechenable

A small static site for keeping mech reference in one place. The Metal Build line is the first collection: instruction manuals and the compatible third-party parts (stands, effect parts, LEDs, cases) that fit those figures. Served at [mechenable.com](https://mechenable.com/).

## Local dev

No build step. Use the Makefile:

```bash
make serve          # http://127.0.0.1:8765
make open           # open it in a browser
make serve PORT=9000 HOST=0.0.0.0   # override host/port
make check          # verify deploy files and catalog data (images, links, cross-references)
make icons          # regenerate favicons, app icons + OG image from assets/icons/mascot.png
make thumbs         # regenerate WebP card and zoom images (needs cwebp)
make thumbs-alt     # regenerate WebP thumbnails for the alternatives images only
make help           # list all targets
```

## Structure

```
index.html               # Tabbed single page: Home / Metal Build (Manuals + Alternatives sub-tabs) / Resources / About
css/styles.css           # Modern-minimal, RX-78 accent palette
js/manuals-data.js       # Manual entries { name, series, type, image, pdf, release, product }
js/alternatives-data.js  # Alternatives catalog + per-manual link map
js/app.js                # Tabs, search, filters, modal, cross-linking
assets/images/           # Metal Build cover images (full-res PNG)
  metal-build/thumbs/    # Generated WebP card thumbnails (make thumbs)
  metal-build/large/     # Generated WebP images for the zoom view (make thumbs)
  alternatives/thumbs/   # Generated WebP thumbnails for alternatives (make thumbs)
assets/manuals/          # Locally mirrored PDFs
```

## Adding content

- **Manual** → append an object to `window.MANUALS` in `js/manuals-data.js`, drop the PNG in `assets/images/metal-build/`, then run `make thumbs` (cards load the WebP thumb, the zoom view loads the larger WebP and links to the full-res PNG). Use `https://` links: Tamashii redirects its old `/images/item/` PDF addresses through plain `http://`, so copy the address the PDF ends up at.
- **Alternative** → append to `window.ALTERNATIVES` in `js/alternatives-data.js`, drop the image(s) in `assets/images/alternatives/` (`.png` or `.jpg`), then run `make thumbs-alt` (cards and the detail gallery load the WebP thumb). Vendor icon is auto-detected from the URL (AliExpress / Amazon / generic).
- **Manual → alternatives link** → add an entry to `window.MANUAL_ALT_LINKS` keyed by the exact manual name.

Run `make check` afterwards.

## Shareable addresses

- `?series=Seed&type=Option%20Set&sort=newest&q=strike#manuals`
- `?category=Stand&q=base#alternatives`, or `?part=<exact part name>#alternatives` to open one part

## Content Security Policy

`index.html` carries a policy that only allows this site's own files and Google Fonts. A new external script, image or font host has to be added there, and inline `style="..."` or `<script>` code is blocked.

## Deploy (GitHub Pages)

1. Create a repo, push this folder to `main`.
2. In repo settings → Pages → source = `main` / `/ (root)`.
3. Custom domain: the root `CNAME` file serves the site at [mechenable.com](https://mechenable.com/). Set the same domain in Settings → Pages, and point DNS at GitHub (apex `A` records or a `CNAME` to `misterfunable.github.io`).
4. The `.nojekyll` file disables Jekyll so filenames with `[`, `(`, spaces, etc. serve correctly.

The `.gitignore` excludes AI-assistant tooling folders (`.claude/`, `.cursor/`, etc.), OS cruft, and logs.

## Attribution

Manual PDFs are the property of Bandai Spirits. External links point to the official manuals on [tamashiiweb.com](https://tamashiiweb.com/support/manual/). Manual data was originally aggregated on [mydollinventory.com](https://mydollinventory.com/metal-build.html).
