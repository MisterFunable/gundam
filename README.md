# Mechenable

A small static site for keeping mech reference in one place. The Metal Build line is the first collection: instruction manuals and the third-party expansion sets and replacement parts for those figures. Served at [mechenable.com](https://mechenable.com/).

## Local dev

The site itself runs with no build step. One Node script (no dependencies) writes the pages search engines read; run it after changing the data. Use the Makefile:

```bash
make serve          # http://127.0.0.1:8765
make open           # open it in a browser
make serve PORT=9000 HOST=0.0.0.0   # override host/port
make pages          # regenerate metal-build/, mb-alternatives/ and sitemap.xml from the data (needs node)
make check          # fails if a deploy file is missing or the generated pages are stale
make icons          # regenerate favicons, app icons + OG image from the artwork in assets/icons/
make thumbs         # regenerate WebP card and zoom images (needs cwebp)
make thumbs-alt     # regenerate WebP thumbnails for the alternatives images only
make help           # list all targets
```

## Structure

```
index.html                  # Home, plus Resources and About (#resources, #about). Hand-written.
metal-build/index.html      # GENERATED: every release, manual link, date and list price
metal-build/<name>/         # GENERATED: one page per release, with its manual, facts, matching parts and related releases
mb-alternatives/index.html  # GENERATED: third-party expansion sets and replacement parts
insights/index.html         # GENERATED: price findings, import tax and why some releases go up
sitemap.xml                 # GENERATED: every page search engines should list, with the day its content last changed
tools/build-pages.mjs       # The generator (make pages). Lifts nav, footer and dialogs from index.html
tools/pages.lock.json       # GENERATED: content hash + date per page, so a rebuild changes nothing
css/styles.css              # Modern-minimal, RX-78 accent palette
js/manuals-data.js          # Manual entries { name, series, type, image, pdf, release, product, msrp, design, note } and MANUAL_DESIGNS
js/mechs-data.js            # About the mech: intro and known weapons per design, and what comes in each set
js/prices-data.js           # What shops asked and paid for each release, and the day it was checked
js/alternatives-data.js     # MB Alternatives catalog + per-manual link map
js/boot.js                  # Runs first: marks JavaScript as on, redirects old addresses
js/brands-data.js           # What each brand makes, and its official page if it has one
js/render.js                # Card HTML, dates and money. Shared by the browser and the generator
js/rates-fallback.js        # Dated exchange rates used when the live ones cannot be fetched
js/app.js                   # Search, filters, currency, dialogs
assets/images/              # Cover images (full-res)
  metal-build/large/        # Generated WebP images for the zoom view (make thumbs)
  metal-build/thumbs/       # Generated WebP card thumbnails (make thumbs)
  alternatives/thumbs/      # Generated WebP thumbnails for alternatives (make thumbs)
assets/manuals/             # Locally mirrored PDFs
```

The generated pages are the same pages the app runs on: they arrive with the full list in the HTML (for search engines and for readers without JavaScript), then `js/app.js` redraws it with today's dates, the reader's currency and the filters in the address. Each has its own title, description, canonical URL and JSON-LD (`CollectionPage`, `BreadcrumbList`, `ItemList`). Third-party listings are deliberately not marked up as `Product` or `Offer`: nothing is sold here. Edit the blocks between `<!-- shared:... -->` comments in `index.html` to change the nav, footer or dialogs everywhere, then run `make pages`.

Each release page is named after the entry (`Hi-ν Gundam` becomes `metal-build/hi-nu-gundam/`), so renaming an entry moves its page and the old one is removed. Its option sets and other versions are matched from the names (`relatedReleases` in `js/render.js`), its parts from `compatibleWith` and `MANUAL_ALT_LINKS`. The "About the mech" section shows the intro and weapons from `js/mechs-data.js`, the entry's `note` and links to the sources. A release from before April 2022 with no origin preview, manual, part or related release has nothing the list does not already say: its page carries `noindex` and stays out of the sitemap until the data gives it something. Every release has a preview today, so all of them are in the sitemap.

## Adding content

- **Manual** → append an object to `window.MANUALS` in `js/manuals-data.js`, drop the image in `assets/images/metal-build/`, then run `make thumbs` and `make pages` (cards load the WebP thumb; the zoom view loads the larger WebP and links to the full-res image). Use `https://` links: Tamashii redirects its old `/images/item/` PDF addresses through plain `http://`, so copy the address the PDF ends up at. `pdf`, `image` and `product` may be `""`: a release with no PDF shows "Upcoming" when its `release` date is in the future and "Manual not found yet" otherwise, and the counts on the page (derived from the data) only call entries with a PDF manuals. `msrp` is Bandai's Japanese list price in yen, tax included.
- **Origin of a release** → `design` is a key of `window.MANUAL_DESIGNS` in the same file, shared by every release of that design: `{ kind, from, inAnime, about, links }`. `kind` is where it first appeared (`Anime`, `Manga`, `Novel`, `Original design`, `Live action`, `Software`), `inAnime` is `true`, `false` or `null` (does not apply), `about` is a short preview and `links` are its sources. Write `about` in your own words: Fandom and Wikipedia text is CC BY-SA. The optional `note` on the entry says what sets that release apart. The file attaches the design to each entry as `origin`.
- **About the mech** → every design needs an entry in `window.MECHS` and every release one in `window.SET_CONTENTS`, both in `js/mechs-data.js` (`make check` says which is missing). The comment at the top of the file explains the fields. Take the set's contents from the list on Bandai's product page or in the manual. With only photos to go by, use `from: "photos"`: a weapon that is not in them then shows as Not confirmed, never as No.
- **Alternative** → append to `window.ALTERNATIVES` in `js/alternatives-data.js`, drop the image(s) in `assets/images/alternatives/` (`.png` or `.jpg`), then run `make thumbs-alt` and `make pages`. Vendor icon is auto-detected from the URL (AliExpress / Amazon / generic). Only expansion sets and replacement parts go in: no complete figures, stands, cases or decals. `madeFor` is `metal-build` or `kit` (1/100 plastic kits); `figures` are the short figure names used for labels and grouping; `code` is the maker's product code; `brand` is the maker (`""` when the listing does not say). `status` (`Owned` / `Community-tested` / `Unverified`) shows as a badge on the card; an entry without one counts as Unverified. A `kit` part always shows Compatibility not confirmed, unless it is `Owned`.
- **Prices** → store what the shop showed: `priceAmount` (number or `null`), `priceCurrency` (ISO code), `priceApprox`, `priceSeen` (`YYYY-MM-DD`). The reader picks a currency (guessed from the browser's region, remembered in `localStorage`). Other currencies are converted with daily rates from the open [exchange-api](https://github.com/fawazahmed0/exchange-api) (jsDelivr first, its Cloudflare mirror second), cached for 12 hours, and always marked `≈`. The detail dialog keeps the original amount, currency and date. If the rates cannot be fetched the table in `js/rates-fallback.js` is used and the page says so; refresh that table now and then.
- **Price check** → `window.PRICES` in `js/prices-data.js`, keyed by the exact release name, fills the Aftermarket prices section on a release page. `offers` are asking prices for items in stock (`condition` is `new`, `used`, `preorder` or `""` when the shop does not say) and `buyback` is what Netoff pays, in yen. None are completed sales. Use the barcode to tie listings together across shops, and check the title and version by eye, since versions share names. Refresh every price together and change `PRICE_CHECK.checked` and `jpyPerUsd` with them: the comparison with the list price uses that day's rate.
- **Insights** → the percentages, the two lists and the calculator come from `js/prices-data.js`. The calculator is fitted at build time to the Netoff prices and to `tools/sold-at.json` (where each release was sold: `shop`, `web` or `event`, from the Tamashii Web catalogue): add new releases there. Import tax is in `COUNTRIES` in `tools/build-pages.mjs`: check it against the linked sources and change `TAX_READ` when you do. The yellow Aftermarket tag marks every price that is not a list price: with the price and the percentage against list price. It is the cheapest new one on sale that day, or the cheapest pre-owned one (marked used) when no shop had a new one.
- **Shareable links** → `metal-build/?series=&type=&manual=has|upcoming|missing&origin=not-anime|Manga|Novel|…&sort=oldest|name&q=` and `mb-alternatives/?cat=&status=&for=metal-build|kit&maker=&sort=price-asc|price-desc|name&group=brand|figure|none&q=&part=` (`part` opens that entry's dialog). Old `/#manuals` and `/#alternatives` links redirect, parameters included.
- **Manual → alternatives link** → add an entry to `window.MANUAL_ALT_LINKS` keyed by the exact manual name.

Run `make check` afterwards.

## Content Security Policy

`index.html` carries a policy, copied into the generated pages, that only allows this site's own files, Google Fonts and the two exchange-rate hosts. A new external script, image or font host has to be added there, and inline `style="..."` or `<script>` code is blocked.

## Deploy (GitHub Pages)

1. Create a repo, push this folder to `main`.
2. In repo settings → Pages → source = `main` / `/ (root)`.
3. Custom domain: the root `CNAME` file serves the site at [mechenable.com](https://mechenable.com/). Set the same domain in Settings → Pages, and point DNS at GitHub (apex `A` records or a `CNAME` to `misterfunable.github.io`).
4. The `.nojekyll` file disables Jekyll so filenames with `[`, `(`, spaces, etc. serve correctly.
5. Commit the generated files (`metal-build/` with every folder in it, `mb-alternatives/`, `insights/`, `sitemap.xml`, `tools/pages.lock.json`). `make check` fails when they do not match the data.

The `.gitignore` excludes AI-assistant tooling folders (`.claude/`, `.cursor/`, etc.), OS cruft, and logs.

## Attribution

Manual PDFs are the property of Bandai Spirits. External links point to the official manuals on [tamashiiweb.com](https://tamashiiweb.com/support/manual/). The manual data started out on [mydollinventory.com](https://mydollinventory.com/) and is now kept here. The origin of each design was checked on the [Gundam Wiki](https://gundam.fandom.com/) and other Fandom wikis, and on Wikipedia; every entry links to its pages.
