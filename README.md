# Mechenable

A small static site for keeping mech reference in one place. The Metal Build line is the first collection: instruction manuals and the third-party expansion sets and replacement parts for those figures. Served at [mechenable.com](https://mechenable.com/).

## Contribute a manual or video

Found a page we missed? [Send a source or propose an edit](CONTRIBUTING.md). The [video index](https://mechenable.com/metal-build/?manual=video) links to the moment each diagram appears. These excerpts are separate from the count of complete manuals.

## Hunter × Hunter Stages

Open [Stage 1](https://mechenable.com/stage/#stage-1-full), [Stage 2](https://mechenable.com/stage/#stage-2-full), [Stage 3](https://mechenable.com/stage/#full-performance) or [Stage 4](https://mechenable.com/stage/#stage-4). The first three have a searchable English and Japanese reader. Stage 4 links to the schedule and clips.

Keep the player source in `stage/`. Run `make pages` and `make check` after editing it. Stage new public files in Git before running `make stages`. Publish the contents of `.build/stages/`, including `.nojekyll` and its separate `CNAME`, at the root of the MisterFunable/stages Pages repository. The main site continues to serve older bookmarks at `/stage/`.

## Local dev

The site itself runs with no build step. One Node script (no dependencies) writes the pages search engines read; run it after changing the data. Use the Makefile:

```bash
make serve          # http://127.0.0.1:8765
make open           # open it in a browser
make serve PORT=9000 HOST=0.0.0.0   # override host/port
make pages          # regenerate release, catalog, history and insights pages plus sitemap.xml from the data (needs node)
make stages         # build a standalone copy in .build/stages/ for stages.mechenable.com
make check          # fails if a deploy file is missing or the generated pages are stale
make check-sources  # validate collector links, release names and timestamps without regenerating pages
make icons          # regenerate favicons, app icons + OG image from the artwork in assets/icons/
make thumbs         # regenerate WebP card and zoom images (needs cwebp)
make thumbs-alt     # regenerate WebP thumbnails for the alternatives images only
make help           # list all targets
```

## Structure

```
index.html                  # Home, Saved, Resources and About (#saved, #resources, #about). Hand-written.
metal-build/index.html      # GENERATED: every release, manual link, date and list price
metal-build/<name>/         # GENERATED: one page per release, with its manual, facts, matching parts and related releases
compare/index.html          # GENERATED: side-by-side releases, equipment and sales evidence
mb-alternatives/index.html  # GENERATED: third-party expansion sets and replacement parts
history/index.html          # GENERATED: Metal Build history and Japanese launch dates by edition
revealed-chronicle/index.html # GENERATED: the three Gundam 00 shorts, subtitles and related releases
stage/                      # Standalone Japanese theatre guide, served directly without a build
insights/index.html         # GENERATED: resale scenarios, series comparisons and import examples
sitemap.xml                 # GENERATED: every page search engines should list, with the day its content last changed
tools/build-pages.mjs       # The generator (make pages). Lifts nav, footer and dialogs from index.html
sources/manuals.json        # Collector contributions, one entry per timestamp or reference
tools/price-history.json    # Dated Netoff buyback offers and Yahoo! Japan auction results in yen
tools/auction-archive.json  # Historical bids, dates, conditions, bid counts and archive links
tools/marketplace-sales.json # Dated eBay sold prices and undated Mercari Japan orders by edition
tools/price-archive.json    # Original Japanese launch prices, reissues and dated dealer offers
tools/line-history.mjs      # Yearly highlights, sources and release index
tools/revealed-chronicle.mjs # Chapter links and the Metal Build releases listed by Tamashii
tools/market-history.mjs    # Charts, matched comparisons and auction estimates
tools/pages.lock.json       # GENERATED: content hash + date per page, so a rebuild changes nothing
css/styles.css              # Modern-minimal, RX-78 accent palette
js/manuals-data.js          # Manual entries { name, mfc?, series, type, image, pdf, release, product, msrp, design, note } and MANUAL_DESIGNS
js/mechs-data.js            # About the mech: intro and known weapons per design, and what comes in each set
js/prices-data.js           # Asking prices and buyback quotes with their check date
js/alternatives-data.js     # MB Alternatives catalog + per-manual link map
js/boot.js                  # Runs first: marks JavaScript as on, redirects old addresses
js/brands-data.js           # What each brand makes, and its official page if it has one
js/render.js                # Card HTML, dates and money. Shared by the browser and the generator
js/rates-fallback.js        # Dated exchange rates used when the live ones cannot be fetched
js/app.js                   # Search, filters, bookmarks, layout, currency and dialogs
assets/images/              # Cover images (full-res)
  metal-build/large/        # Generated WebP images for the zoom view (make thumbs)
  metal-build/thumbs/       # Generated WebP card thumbnails (make thumbs)
  alternatives/thumbs/      # Generated WebP thumbnails for alternatives (make thumbs)
assets/manuals/             # Locally mirrored PDFs
```

The generated pages are the same pages the app runs on: they arrive with the full list in the HTML (for search engines and for readers without JavaScript), then `js/app.js` redraws it with today's dates, the reader's currency and the filters in the address. Each has its own title, description, canonical URL and JSON-LD (`CollectionPage`, `BreadcrumbList`, `ItemList`). Third-party listings are deliberately not marked up as `Product` or `Offer`: nothing is sold here. Edit the blocks between `<!-- shared:... -->` comments in `index.html` to change the nav, footer or dialogs everywhere, then run `make pages`.

Each release page is named after the entry (`Hi-ν Gundam` becomes `metal-build/hi-nu-gundam/`), so renaming an entry moves its page and the old one is removed. Its option sets and other versions are matched from the names (`relatedReleases` in `js/render.js`), its parts from `compatibleWith` and `MANUAL_ALT_LINKS`. The "About the mech" section shows the intro and weapons from `js/mechs-data.js`, the entry's `note` and links to the sources. A release from before April 2022 with no origin preview, manual, part or related release has nothing the list does not already say: its page carries `noindex` and stays out of the sitemap until the data gives it something. Every release has a preview today, so all of them are in the sitemap.

The expansion sets hero uses the [Red Lotus Proud Defender photo from USA Gundam Store](https://www.usagundamstore.com/products/red-lotus-1-100-proud-defender). The MB Alternatives grid crops the photos to fill square cards. Zoom shows the full image.

## Browsing

Both catalogs start in grid view and remember the reader's grid or list choice. Bookmarks appear at `/#saved`, most recent first. The keys use the same `m-` and `p-` slugs as the catalog anchors, so renaming an entry can break a bookmark. Bookmarks and layout stay in this browser's local storage and are excluded from shared URLs.

The Manuals shortcut on Home goes straight to releases with a verified PDF or verified scans or photos of the instructions. Metal Build in the navigation opens the full release list. MB Alternatives starts ungrouped so a price sort applies across all parts. The figure filter uses the maker's intended figure names and does not imply a confirmed fit. The info button beside each result count opens the source, fit or pricing notes.

## Adding content

- **Japanese listings** → use `ja` for the Japanese name from the product page. For additional Tamashii listings of the same edition, add entries like `runs: [{ item: 16272, date: "2027-02" }]` using the announced shipment month. These are searchable and appear in the calendar. Edit launch data separately when the first release needs correction.
- **Manual** → append an object to `window.MANUALS` in `js/manuals-data.js`, drop the image in `assets/images/metal-build/`, then run `make thumbs` and `make pages` (cards load the WebP thumb; the zoom view loads the larger WebP and links to the full-res image). Use `https://` links: Tamashii redirects its old `/images/item/` PDF addresses through plain `http://`, so copy the address the PDF ends up at. `pdf`, `image` and `product` may be `""`: leave `pdf` empty unless the PDF is for that edition. `msrp` is Bandai's Japanese list price in yen, tax included.
- **Earlier manuals** → Check [Tamashii Web](https://tamashiiweb.com/support/manual/) first. For pre-April 2022 items, look up the edition’s 13-digit JAN and check `https://bandainamco-bcpombucket1.s3.amazonaws.com/docs/answers/url/<JAN>.pdf`. Verify the cover and parts before linking. For an exact set of instruction scans or photos use `manualPhotos: { pages: [{ label, url }, …], credit, source }`. Put the parts list first so the weapons table links to it. A separate `cover: { url, credit, source }` can identify the edition. A cover alone does not count as instructions. For an edition without a manual, `guide` takes a short `note` and one or both of the following references. Use `manuals` for the exact names of releases with PDFs and pair `source` with `url` for an illustrated review. These references stay in the missing filter. Remove the guide when adding an exact manual.
- **MyFigureCollection** uses the optional numeric `mfc` ID in `js/manuals-data.js`. Follow the item count on [Metal Build](https://myfigurecollection.net/entry/26002) to see the full list, including Accessories and drafts. Check the edition, release history and [barcode](https://myfigurecollection.net/item/browse/search/). [Rove Figure](https://rovefigure.com/category/metal-build) also links to MFC under each item's source information. Omit the field for unconfirmed editions. When MFC groups reissues, list the verified names in `sharedMfcItems` in `tools/check-data.js`. Keep personal collection data out of the catalog.
- **Metal Build history** at [history/](history/) groups figures and option sets by their first Japanese sale. The snapshot date in `PRICE_CHECK.checked` separates planned releases. Add a yearly highlight with an existing edition name, short description and source to `tools/line-history.mjs`. Event debuts can precede web orders. Keep subsequent shipments in `tools/price-archive.json` and use the original channel for `tools/sold-at.json`. Link to a specific year with `history/#year-2016` or `metal-build/laevatein/?year=2016#history`. Market observations are indexed by observation year independently of launch year.
- **Origin of a release** → `design` is a key of `window.MANUAL_DESIGNS` in the same file, shared by every release of that design: `{ kind, from, inAnime, about, links }`. `kind` is where it first appeared (`Anime`, `Manga`, `Novel`, `Original design`, `Live action`, `Software`), `inAnime` is `true`, `false` or `null` (does not apply), `about` is a short preview and `links` are its sources. Write `about` in your own words: Fandom and Wikipedia text is CC BY-SA. The optional `note` on the entry says what sets that release apart. The file attaches the design to each entry as `origin`.
- **About the mech** → every design needs an entry in `window.MECHS` and every release one in `window.SET_CONTENTS`, both in `js/mechs-data.js` (`make check` says which is missing). The comment at the top of the file explains the fields. Take the set's contents from the list on Bandai's product page or in the manual. With only photos to go by, use `from: "photos"`: a weapon that is not in them then shows as Not confirmed, never as No.
- **Alternative** → append to `window.ALTERNATIVES` in `js/alternatives-data.js`, drop the image(s) in `assets/images/alternatives/` (`.png` or `.jpg`), then run `make thumbs-alt` and `make pages`. Vendor icon is auto-detected from the URL (AliExpress / Amazon / generic). Only expansion sets and replacement parts go in: no complete figures, stands, cases or decals. `madeFor` is `metal-build` or `kit` (1/100 plastic kits); `figures` are the short figure names used for labels and grouping; `code` is the maker's product code; `brand` is the maker (`""` when the listing does not say). `status` (`Owned` / `Community-tested` / `Unverified`) shows as a badge on the card; an entry without one counts as Unverified. A `kit` part always shows Compatibility not confirmed, unless it is `Owned`.
- **Prices** → store what the shop showed: `priceAmount` (number or `null`), `priceCurrency` (ISO code), `priceApprox`, `priceSeen` (`YYYY-MM-DD`). The reader picks a currency (guessed from the browser's region, remembered in `localStorage`). Other currencies are converted with daily rates from the open [exchange-api](https://github.com/fawazahmed0/exchange-api) (jsDelivr first, its Cloudflare mirror second), cached for 12 hours, and always marked `≈`. The detail dialog keeps the original amount, currency and date. If the rates cannot be fetched the table in `js/rates-fallback.js` is used and the page says so; refresh that table now and then.
- **Price check** → `window.PRICES` in `js/prices-data.js`, keyed by the exact release name, fills the Aftermarket prices section on a release page. `offers` are asking prices for items in stock (`condition` is `new`, `used`, `preorder` or `""` when the shop does not say) and `buyback` is what Netoff pays, in yen. None are completed sales. Use the barcode to tie listings together across shops, and check the title and version by eye, since versions share names. Refresh every price together and change `PRICE_CHECK.checked` and `jpyPerUsd` with them: the comparison with the list price uses that day's rate.
- **Insights** → each released figure contributes one price per comparison. Option sets stay on their own release pages. The shop snapshot uses the lowest explicit new and used asks and the highest buyback offer, excluding preorders and unspecified conditions. Winning bids use the median of at least three eligible auctions for each edition during the recent period. The series percentage and yen medians are computed separately.
- **Resale calculator** → purchase starts at list price. Select Launch to use the original price where it differs. The resale field uses the first available value among the release’s recent auction median, a series estimate within the sample’s release years, the lowest used ask and the catalog list price. Open a specific figure at `insights/?figure=<release-slug>#calculator`. The auction and asking price presets apply the median premium or discount from three or more figures to the catalog list price. Break-even covers purchase, inbound shipping, import tax and other selling costs after the editable percentage fee. The starting 10% fee is illustrative.
- **Distribution and import examples** → add each release to `tools/sold-at.json` using the Tamashii Web distribution channel (`shop`, `web` or `event`). Verify tax presets against the linked sources in `COUNTRIES` in `tools/build-pages.mjs` and update `TAX_READ` when refreshing them.
- **Shareable links** → `metal-build/?series=&type=&manual=has|upcoming|missing&origin=not-anime|Manga|Novel|…&sort=oldest|name|price-asc|price-desc&q=` and `mb-alternatives/?cat=&status=&for=metal-build|kit&figure=&maker=&sort=price-asc|price-desc|name&group=type|brand|figure|none&q=&part=` (`part` opens that entry's dialog). Old `/#manuals` and `/#alternatives` links redirect, parameters included.
- **Manual → alternatives link** → add an entry to `window.MANUAL_ALT_LINKS` keyed by the exact manual name.

Run `make check` afterwards.

## Updating historical prices

The December 30, 2026 snapshot in `tools/price-history.json` contains 867 winning bids for 106 releases and 5,504 Netoff quotes for 138 releases. `tools/marketplace-sales.json` adds 14 eBay sales and 128 Mercari Japan orders. The samples overlap. Each of the 154 releases available by that date has at least one observation. The browser runs without contacting auction sites or shops.

Open `insights/#sales` to search all marketplaces by figure or series. Use `insights/?period=earlier#sales` for all 144 dated results before July 2026. The `insights/?period=before-2022#sales` view contains 83 archived winning bids across 15 editions, starting with [Destiny Gundam on July 6, 2015](https://kougaction.xii.jp/items/show/4/2015-07?page=2). There are no verified winning bids in 2016. The two dealer quotes that year appear in the line history and on the relevant release pages. The first-year chart on applicable release pages shows available observations before the first anniversary. A launch month without a specific day uses the corresponding calendar month as the boundary.

* **Archived auctions** come from [Kougaction's high-price lists](https://kougaction.xii.jp/items/about/) and [Toys King's seller archive](https://auc.yamato-gp.net/top.php). Both are selective. The chart shows them as hollow markers. The calculator and comparison medians always exclude them. Record the original date, winning bid in yen, positive bid count, stated condition and HTTPS source link. For monthly lists match the year and month on the page to the closing day in the actual row. Use the date, amount and bid count to locate the row. Keep unknown conditions explicit. Skip reservations, prelaunch results, lots and incomplete items. Check overlapping sorted pages and matching direct listings for duplicates. Do not assume shipping was included.

* **Launch and reissue prices** use Japanese list prices including tax. For editions where the manufacturer currently shows a later reissue or a different tax rate, keep the historical date, price in whole yen and source in `tools/price-archive.json` under `launches`. The file holds 59 launch records and 25 later shipment or reissue records. All other dates and list prices come from the catalog. Preserve month precision for shipping windows and treat the list price as a reference only. Tables and dates are keyed by edition name.
* **Archived offers** add 188 observations across 124 releases from 2016 through 2025. The earliest are September 2016 offers for Strike Freedom from [Toys King Tachikawa](https://blog.livedoor.jp/tachikawatk1219/archives/6341912.html) and Laevatein from [Super Position Kanto](https://supojfigurekaitori.wordpress.com/category/バンダイ/超合金-バンダイ/). Use the shop’s quoted date, condition and source URL. Keep mirrored price sheets and printings with the same offer to one record per dealer, edition and day. The historical comparisons use separate sheets from [Mandarake](https://www.mandarake.co.jp/kaitori/cat/toy/metalcomposite.php), [Chiba Kanteidan](https://chibakan.com/?p=144455) and [Chiba Kanteidan Yachiyo](https://www.chibakan-yachiyo.net/toy/metal-build/). These snapshots cover different shops and editions. Never use a dealer offer as an auction result or interpolate missing years.
* **Netoff buybacks** come from the public [Netoff product charts](https://www.netoff.co.jp/moetaku/detail/106269). The 1, 3, 6 and 12 month views share dates. Copy the product values once per date and ignore the site-wide average. Keep a single Netoff product ID throughout each release’s history. The initial import chose the longest history, then the higher final quote for ties. The `yen` array aligns with the shared ascending `dates` array. Use `null` for missing observations and times before release. Extend every row when adding dates. Only adjacent observations up to 31 days apart are connected. The January to December comparison uses identical endpoints across figures.
* **Auctions** come from a sample of [Yahoo! Japan closed auctions](https://auctions.yahoo.co.jp/category/closedlist/2084023728). Each tuple contains the closing date in Japan, winning price in whole yen excluding separate shipping charges, and auction ID. Preserve existing IDs. Check exact editions against listing titles and condition. Exclude bundles, mismatched accessories and ambiguous editions. Public listing links may expire. Winning bids do not confirm payment or delivery.
* Only new, unused or unopened auctions go into the benchmark. The optional fourth field identifies excluded examples. Use `used` for used items without obvious marks, `like-new` for near-new items, `wear` for visible wear and `reference` for price-filtered results. The EXPO Kämpfer results came from a price-filtered category page and are shown only as references.
* **eBay** records use the item ID, sold date, original currency (USD or CAD), amount excluding separate delivery charges and condition (new or used). Check the explicit sold message and edition on each [listing](https://www.ebay.com/itm/298197105440). When only the weekday, month and day are displayed, verify the year against the release window and the listing and capture dates. Skip ambiguous dates, bundles, ended listings without a sale and hidden best offers. Keep prices in the original currency and out of yen charts and timed comparisons.
* **Mercari Japan** records contain the item ID and price in whole yen including domestic shipping. Check for a [sold and shipped item](https://jp.mercari.com/item/m52848361135) that matches the edition and is new or unused. Leave out dates because the listing age does not establish when the sale occurred. Show individual references on each release page. At least three orders for the same edition unlock a separate undated median and an optional calculator preset. These orders never enter the dated comparisons or default estimates.
* **Periods** are inclusive. The first auction comparison uses July 1 through September 30 and October 1 through December 30, 2026. Update the two ranges and labels together when extending coverage. Each edition needs at least three eligible results in each period. The table takes the median of the individual figures’ percentage changes and reports the sample size. This controls the mix of releases across periods. The launch comparison requires three results only in the latest period.
* **Annualized changes** use `(median winning bid / launch price) ** (12 / months) - 1`, with months measured to the median closing month of eligible auctions. Show a figure rate at 12 months or more and a median series rate with at least three qualifying figures. This summarizes two endpoints. It says nothing about prices in the intervening years.
* **Series estimates** use contemporaneous Netoff quotes and winning bids. Take the median of each figure’s monthly buyback medians in the same quarter, requiring at least three quotes over at least two months. Multiply that reference by the median ratio of winning bids to buybacks among at least three other figures in the same series. Each peer needs the same buyback coverage and at least three eligible auction results. Exclude option sets and the target itself. The calculator flags estimates outside the peer launch years and leaves them opt-in. The holdout diagnostic in `tools/check-history.mjs` measures absolute percentage errors relative to known auction medians for the same period. It does not test future prices.
* Run `make pages` and `make check` after changes. Checks include the date windows, release identities, duplicate auction IDs, excluded conditions and the handling of incomplete pairs.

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

The 0 Raiser + GN Sword III photos and list price come from a [2011 reproduction of the Tamashii Web Shop listing](https://tumacher.blogspot.com/2011/05/metal-build-0-raiser-gn-sword-iii.html). Tamashii Web hosts the product photos for [Avalanche Exia (Weapon Plus Pack)](https://tamashiiweb.com/item/10779/) and [Sword Striker (Store Limited Edition)](https://tamashiiweb.com/item/15737/).

Manual PDFs are the property of Bandai Spirits. Manual links point to [Tamashii Web](https://tamashiiweb.com/support/manual/) and Bandai’s support archive. Photos of original sheets are credited on each release. The manual data started out on [mydollinventory.com](https://mydollinventory.com/) and is now kept here. The origin of each design was checked on the [Gundam Wiki](https://gundam.fandom.com/) and other Fandom wikis, and on Wikipedia; every entry links to its pages.
