#!/usr/bin/env node
// Writes the pages search engines (and readers without JavaScript) get:
//
//   metal-build/index.html       every release, manual link, date and list price
//   metal-build/<name>/index.html  one page per release: manual, date, price, matching parts
//   mb-alternatives/index.html   third-party expansion sets and replacement parts
//   insights/index.html          price findings, import tax and why some releases go up
//   sitemap.xml                  every page search engines should list, with the day it last changed
//
// The cards come from js/render.js, the same code the browser runs, and the
// shared chrome (nav, footer, dialogs) is lifted from index.html, so nothing
// is written twice. No dependencies. The output does not depend on the day it
// is built: run it twice and nothing changes.
//
//   node tools/build-pages.mjs           write the files
//   node tools/build-pages.mjs --check   exit 1 if the files on disk are stale

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://mechenable.com/";
const LOCK = "tools/pages.lock.json";
const check = process.argv.includes("--check");

const read = (file) => readFileSync(join(ROOT, file), "utf8");

// ---------- data and renderer, loaded the way a browser would ----------
const sandbox = { window: {} };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const file of ["js/manuals-data.js", "js/mechs-data.js", "js/prices-data.js", "js/alternatives-data.js", "js/brands-data.js", "js/render.js"]) {
  vm.runInContext(read(file), sandbox, { filename: file });
}
const { MANUALS: manuals = [], ALTERNATIVES: alternatives = [], MANUAL_ALT_LINKS: altLinks = {},
  MANUAL_SOURCES: sources = [], MANUAL_SERIES_NAMES: seriesNames = {}, BRANDS: brands = [], MechRender: R } = sandbox.window;
const esc = R.escapeHtml;

// ---------- sanity checks on the data (warnings, never fatal) ----------
const warn = (message) => console.warn("  warn " + message);
const manualNames = new Set(manuals.map((m) => m.name));
const altNames = new Set(alternatives.map((a) => a.name));
for (const [label, list, prefix] of [["manual", manuals, "m-"], ["alternative", alternatives, "p-"]]) {
  const seen = new Map();
  for (const item of list) {
    const id = prefix + R.slug(item.name);
    if (seen.has(id)) warn(`two ${label}s share the anchor #${id}: "${seen.get(id)}" and "${item.name}"`);
    seen.set(id, item.name);
  }
}
for (const a of alternatives) {
  for (const name of a.compatibleWith || []) {
    if (!manualNames.has(name)) warn(`"${a.name}" lists an unknown manual in compatibleWith: "${name}"`);
  }
}
for (const [manual, parts] of Object.entries(altLinks)) {
  if (!manualNames.has(manual)) warn(`MANUAL_ALT_LINKS has an unknown manual: "${manual}"`);
  for (const part of parts) if (!altNames.has(part)) warn(`MANUAL_ALT_LINKS points "${manual}" at an unknown part: "${part}"`);
}

// ---------- shared chrome from index.html ----------
const home = read("index.html");
function shared(name) {
  const match = new RegExp(`<!-- shared:${name} -->\\n([\\s\\S]*?)\\n[ ]*<!-- /shared:${name} -->`).exec(home);
  if (!match) throw new Error(`index.html has no <!-- shared:${name} --> block`);
  return match[1];
}
// The generated pages sit one or two folders down, so every relative address
// gains "../" or "../../".
function rebase(html, root) {
  return html.replace(/\b(href|src|action)="([^"]*)"/g, (all, attr, value) => {
    if (/^(https?:|\/|#|mailto:|data:)/.test(value)) return all;
    return `${attr}="${root}${value.replace(/^\.\//, "")}"`;
  });
}
// inside: the page sits under that section, so it is marked but not "this page".
function navFor(page, root, inside) {
  let nav = rebase(shared("nav"), root).replace(' is-active" aria-current="page"', '"');
  const link = `class="tab" href="${root}${page}/"`;
  if (!nav.includes(link)) throw new Error(`the nav in index.html has no link to ${page}/`);
  return nav.replace(link, `class="tab is-active" aria-current="${inside ? "true" : "page"}" href="${root}${page}/"`);
}

const jsonLd = (data) =>
  `<script type="application/ld+json">\n${JSON.stringify(data, null, 1).replace(/</g, "\\u003c")}\n  </script>`;

function structuredData({ url, title, description, crumb, listName, items }) {
  return jsonLd({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": url + "#page",
        url,
        name: title.replace(" | Mechenable", ""),
        description,
        inLanguage: "en",
        isPartOf: { "@type": "WebSite", "@id": SITE + "#website", name: "Mechenable", url: SITE },
        breadcrumb: { "@id": url + "#breadcrumb" },
        mainEntity: { "@id": url + "#list" }
      },
      {
        "@type": "BreadcrumbList",
        "@id": url + "#breadcrumb",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE },
          { "@type": "ListItem", position: 2, name: crumb, item: url }
        ]
      },
      {
        "@type": "ItemList",
        "@id": url + "#list",
        name: listName,
        numberOfItems: items.length,
        itemListElement: items.map((item, i) => ({
          "@type": "ListItem", position: i + 1, name: item.name, url: item.url || url + "#" + item.id
        }))
      }
    ]
  });
}

const defaultImage = { url: SITE + "assets/icons/og-image.png", alt: "Mechenable: Metal Build manuals, expansion sets and parts", width: 1200, height: 630 };

// path: the folder. key: what app.js reads as the page's name. section: the nav entry it belongs to.
function page({ path, key = path, section = path, attrs = "", title, description, body, data, image = defaultImage, noindex = false }) {
  const url = SITE + path + "/";
  const root = "../".repeat(path.split("/").length);
  const size = image.width ? `
  <meta property="og:image:width" content="${image.width}">
  <meta property="og:image:height" content="${image.height}">` : "";
  return `<!DOCTYPE html>
<!-- Generated by tools/build-pages.mjs from js/manuals-data.js and js/alternatives-data.js.
     Do not edit by hand: change the data or the script, then run "make pages". -->
<html lang="en" data-root="${root}" data-page="${key}"${attrs}>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <meta name="author" content="Mechenable">${noindex ? '\n  <meta name="robots" content="noindex, follow">' : ""}
  <meta name="theme-color" content="#1b2a4e">
  <link rel="canonical" href="${url}">
  <script src="${root}js/boot.js"></script>

${rebase(shared("head"), root)}

  <meta property="og:type" content="website">
  <meta property="og:site_name" content="Mechenable">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${esc(image.url)}">${size}
  <meta property="og:image:alt" content="${esc(image.alt)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(image.url)}">

  ${data}

${rebase(shared("styles"), root)}
</head>
<body>

  <a class="skip-link" href="#main">Skip to content</a>

${navFor(section, root, section !== path)}

  <main id="main">
${body}
  </main>

${rebase(shared("dialogs"), root)}

${rebase(shared("footer"), root)}

${key === "release" ? `  <script src="${root}js/mechs-data.js"></script>\n` : ""}${rebase(shared("scripts"), root)}
</body>
</html>
`;
}

const crumbs = (name) =>
  `<nav class="crumbs" aria-label="Breadcrumb"><a href="../">Home</a> <span aria-hidden="true">/</span> <span aria-current="page">${esc(name)}</span></nav>`;

const currencySelect = '<select class="select select-sm" data-currency aria-label="Show prices in"></select>';

// ---------- /metal-build/ ----------
function metalBuild() {
  // today: null keeps "Upcoming" out of the file, so it does not change by the day.
  const ctx = { root: "../", today: null, altLinks, seriesNames, money: null };
  const sorted = R.sortManuals(manuals, "newest");
  const pdfs = manuals.filter((m) => m.pdf).length;
  const allHave = pdfs === manuals.length;
  const count = allHave ? R.plural(manuals.length, "manual") : `${R.plural(manuals.length, "release")}, ${pdfs} with a manual`;
  const title = "Metal Build instruction manuals and release list | Mechenable";
  const description = allHave
    ? `All ${manuals.length} Bandai Metal Build instruction manuals in one searchable list, with release dates and Japanese list prices.`
    : `Every Bandai Metal Build release I know of (${manuals.length}), with the ${pdfs} instruction manuals found so far, release dates and Japanese list prices.`;

  const sourcesHtml = sources.length ? `
        <details class="sources" id="sources">
          <summary>Where the manuals come from</summary>
          <ul id="sources-list">
${sources.map((s) => `            <li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer"><strong>${esc(s.label)}</strong></a>${s.note ? ` <span>${esc(s.note)}</span>` : ""}</li>`).join("\n")}
          </ul>
        </details>
` : "";

  const body = `    <section class="tab-panel is-active" data-panel="metal-build">
      <div class="hero hero-slim has-pic">
        <img class="hero-pic" src="../assets/images/home/metal-build.webp" alt="" width="1200" height="995" decoding="async">
        <div class="container hero-inner">
          ${crumbs("Metal Build")}
          <h1>Metal Build manuals</h1>
          <p class="lead">Bandai's die-cast flagship line. ${allHave ? `All ${manuals.length} instruction manuals` : `Every release I know of, and the instruction manuals I've found for them`}, with release dates and list prices. Parts from other makers are in <a href="../mb-alternatives/">MB Alternatives</a>.</p>
        </div>
      </div>

      <div class="section container">
        <details class="list-about" open>
        <summary>About this list</summary>
        <p class="subpanel-intro">Most links open the official PDF on Tamashii Web. Some older manuals come from archived copies. Tamashii only hosts manuals from April 2022 on, so many earlier ones say not found yet.</p>
        <p class="subpanel-intro">Many designs come from a manga, a novel or a side story and were never in the anime. Open a release to see where it comes from, with the wiki pages behind it.</p>
${sourcesHtml}
        </details>
        <div class="needs-js list-tools">
          <div class="controls">
            <label class="search">
              <input id="manuals-search" type="search" aria-label="Search manuals and parts" placeholder="Search manuals and parts" autocomplete="off">
            </label>
            <button type="button" class="btn filter-toggle" data-filter-toggle aria-expanded="false" aria-controls="manuals-selects">Filters<span class="filter-n" hidden></span></button>
            <div class="selects" id="manuals-selects">
              <select class="select" id="manuals-type" aria-label="Filter by type"></select>
              <select class="select" id="manuals-availability" aria-label="Filter by manual availability">
                <option value="any">Manual: any</option>
                <option value="has">Manual: available</option>
                <option value="upcoming">Manual: upcoming</option>
                <option value="missing">Manual: not found yet</option>
              </select>
              <select class="select" id="manuals-origin" aria-label="Filter by where the design comes from"></select>
            </div>
          </div>
          <div class="chips" id="manuals-filters" role="group" aria-label="Filter by series"></div>
        </div>

        <div class="results-bar">
          <div class="results-count" id="manuals-count" role="status">${esc(count)}</div>
          <button type="button" class="text-btn" data-clear="manuals" id="manuals-clear" hidden>Clear filters</button>
          <div class="results-tools needs-js">
            <select class="select select-sm" id="manuals-sort" aria-label="Sort manuals">
              <option value="newest">Sort: newest</option>
              <option value="oldest">Sort: oldest</option>
              <option value="name">Sort: name</option>
            </select>
            ${currencySelect}
          </div>
        </div>
        <p class="search-note" id="manuals-search-note" role="status" hidden></p>
        <p class="rate-note" data-rate-note="msrp">List prices are Bandai's for Japan, tax included. Aftermarket is what shops asked on ${R.dayLabel(sandbox.window.PRICE_CHECK.checked)}.</p>

        <div class="grid" id="manuals-grid">
${sorted.map((m) => "          " + R.manualCardHtml(m, ctx)).join("\n")}
        </div>
        <section class="also" id="also" hidden></section>
      </div>
    </section>`;

  return page({
    path: "metal-build", title, description, body,
    data: structuredData({
      url: SITE + "metal-build/", title, description, crumb: "Metal Build manuals",
      listName: "Metal Build releases and instruction manuals",
      items: sorted.map((m) => ({ name: m.name, url: releaseUrl(m) }))
    })
  });
}

// ---------- /metal-build/<name>/ ----------
const releaseUrl = (m) => SITE + R.manualUrl(m.name, {});
const byDate = R.sortManuals(manuals, "oldest");

// An older release with no origin preview, no manual, no parts and no sibling
// has nothing the list does not already say. Its page works, but search engines
// are told to skip it until the data gives it something. Tamashii may still post
// newer manuals.
function isThin(m) {
  if (m.origin && m.origin.about) return false;
  const related = R.relatedReleases(m, manuals);
  return !m.pdf && R.beforeTamashiiManuals(m) && !R.partsFor(m, alternatives, altLinks).length &&
    !related.versions.length && !related.sets.length && !related.figures.length;
}

// Width and height of a WebP thumbnail, so the browser can keep room for the
// photo before it loads. cwebp writes lossy (VP8) or, with transparency, VP8X.
function webpSize(file) {
  const b = readFileSync(join(ROOT, file));
  const kind = b.toString("latin1", 12, 16);
  if (kind === "VP8 ") return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === "VP8X") return [b.readUIntLE(24, 3) + 1, b.readUIntLE(27, 3) + 1];
  throw new Error(`cannot read the size of ${file}: run "make thumbs" again`);
}

function releasePage(m) {
  const root = "../../";
  // today: null for the same reason as in the list.
  const ctx = { root, today: null, altLinks, seriesNames, money: null, manuals, alternatives };
  const url = releaseUrl(m);
  const series = seriesNames[m.series] || m.series;
  const parts = R.partsFor(m, alternatives, altLinks);
  const date = R.releaseLabel(m.release);
  const price = R.priceView(m.msrp, "JPY", false, null);
  const fullName = "Metal Build " + m.name;
  const title = `${fullName}: ${m.pdf ? "manual, release date and price" : "release date and price"} | Mechenable`;
  const description = `${m.pdf ? "Instruction manual (PDF), release date and list price" : "Release date and list price"} for the ${fullName}` +
    ` (${series}).${date ? ` Release: ${date}.` : ""}${price ? ` ${price.original} in Japan.` : ""}` +
    (parts.length ? ` Plus ${R.plural(parts.length, "part")} from other makers.` : "");

  const large = m.image ? R.largeUrl(m.image) : "";
  const imageUrl = large ? SITE + large.split("/").map(encodeURIComponent).join("/") : "";
  const [width, height] = m.image ? webpSize(R.thumbUrl(m.image)) : [];
  const photo = m.image
    ? `<button type="button" class="release-photo" data-zoom="${esc(root + m.image)}" data-zoom-name="${esc(m.name)}" aria-label="Zoom image of ${esc(m.name)}"><img src="${esc(root + large)}" data-full="${esc(root + m.image)}" alt="${esc(fullName)}" width="${width}" height="${height}" decoding="async" fetchpriority="high"><span class="zoom-btn" aria-hidden="true">${R.ICON_ZOOM}<span>Zoom</span></span></button>`
    : '<div class="release-photo no-image" aria-hidden="true">No photo yet</div>';

  const at = byDate.indexOf(m);
  const step = (o, label, side) => o
    ? `<a class="${side}" href="${esc(R.manualUrl(o.name, { root }))}"><span>${label}</span> ${esc(o.name)}</a>` : "<span></span>";

  const body = `    <article class="tab-panel is-active" data-panel="release">
      <div class="hero hero-slim">
        <div class="container hero-inner">
          <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}">Home</a> <span aria-hidden="true">/</span> <a href="../">Metal Build</a> <span aria-hidden="true">/</span> <span class="release-crumb" aria-current="page">${esc(m.name)}</span></nav>
          <h1 class="release-title">${esc(m.name)}</h1>
        </div>
      </div>

      <div class="section container">
        <div class="release">
          ${photo}
          <div class="release-side">
            <div id="release-info">${R.releaseInfoHtml(m, ctx)}</div>
            <div class="release-money needs-js">
              ${currencySelect}
              <p class="rate-note" data-rate-note="msrp"></p>
            </div>
          </div>
        </div>
        <div id="release-more">${R.releaseMoreHtml(m, ctx)}</div>
        <nav class="release-steps" aria-label="Releases by date">
          ${step(byDate[at - 1], "← Released before", "is-prev")}
          ${step(byDate[at + 1], "Released after →", "is-next")}
        </nav>
      </div>
    </article>`;

  const data = jsonLd({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": url + "#page",
        url,
        name: title.replace(" | Mechenable", ""),
        description,
        inLanguage: "en",
        isPartOf: { "@type": "WebSite", "@id": SITE + "#website", name: "Mechenable", url: SITE },
        ...(imageUrl ? { primaryImageOfPage: { "@type": "ImageObject", url: imageUrl } } : {}),
        breadcrumb: { "@id": url + "#breadcrumb" }
      },
      {
        "@type": "BreadcrumbList",
        "@id": url + "#breadcrumb",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE },
          { "@type": "ListItem", position: 2, name: "Metal Build manuals", item: SITE + "metal-build/" },
          { "@type": "ListItem", position: 3, name: m.name, item: url }
        ]
      }
    ]
  });

  const path = "metal-build/" + R.slug(m.name);
  const noindex = isThin(m);
  return {
    path, noindex,
    // What the sitemap date follows: this release's own facts, not the shared
    // nav or a neighbour's card.
    facts: JSON.stringify([title, description, m, parts]),
    html: page({
      path, key: "release", section: "metal-build", attrs: ` data-release="${R.slug(m.name)}"`,
      title, description, body, data, noindex,
      image: imageUrl ? { url: imageUrl, alt: fullName } : defaultImage
    })
  };
}

// ---------- /mb-alternatives/ ----------
// Who makes these: the brands named on the entries, with their line from
// js/brands-data.js. Each links to that brand's items.
for (const b of brands) {
  if (!alternatives.some((a) => a.brand === b.name)) warn(`js/brands-data.js has a brand no entry uses: "${b.name}"`);
}
function makersSection() {
  const names = [...new Set(alternatives.map((a) => a.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b, "en"));
  if (!names.length) return "";
  const rows = names.map((name) => {
    const items = alternatives.filter((a) => a.brand === name);
    const note = brands.find((b) => b.name === name) || {};
    const about = note.makes || [...new Set(items.map((a) => R.categoryLabel(a.category)))].join(", ") + ".";
    return `            <li>
              <h3><a href="./?maker=${encodeURIComponent(name)}">${esc(name)}</a> <span class="maker-count">${items.length}</span></h3>
              <p>${esc(about)}${note.country ? ` Based in ${esc(note.country)}.` : ""}${R.siteLink(note)}</p>
            </li>`;
  });
  return `

        <section class="makers" aria-labelledby="makers-title">
          <div class="section-head"><div>
            <h2 id="makers-title">Who makes these</h2>
            <p>The number is how many of their items are here. Most of these brands sell through shops and have no site of their own, so I link one only where I found it.</p>
          </div></div>
          <ul class="makers-list">
${rows.join("\n")}
          </ul>
        </section>`;
}

function mbAlternatives() {
  const ctx = { root: "../", money: null };
  const count = (key) => alternatives.filter((a) => a.category === key).length;
  const title = "MB Alternatives: expansion sets and replacement parts for Metal Build | Mechenable";
  const description = `${count("Expansion")} expansion sets, ${count("Weapon")} weapons and ${count("Part")} replacement parts from other makers for Bandai Metal Build, each with its maker, the price I saw and whether the fit is confirmed.`;

  const body = `    <section class="tab-panel is-active" data-panel="mb-alternatives">
      <div class="hero hero-slim has-pic">
        <img class="hero-pic" src="../assets/images/home/expansion-sets.webp" alt="" width="954" height="440" decoding="async">
        <div class="container hero-inner">
          ${crumbs("MB Alternatives")}
          <h1>MB Alternatives</h1>
          <p class="lead">Expansion sets and replacement parts from other makers. Each one has its maker, the price I saw and how sure the fit is. The manuals are in <a href="../metal-build/">Metal Build</a>.</p>
        </div>
      </div>

      <div class="section container">
        <details class="list-about" open>
        <summary>About this list</summary>
        <p class="subpanel-intro">No vendor ties, so compare sellers before you buy. Unverified means nobody has confirmed the fit yet. Parts sold for 1/100 kits say Compatibility not confirmed, because they were not made for a Metal Build.</p>
        </details>

        <div class="needs-js list-tools">
          <div class="controls">
            <label class="search">
              <input id="alt-search" type="search" aria-label="Search manuals and parts" placeholder="Search manuals and parts" autocomplete="off">
            </label>
            <button type="button" class="btn filter-toggle" data-filter-toggle aria-expanded="false" aria-controls="alt-selects">Filters<span class="filter-n" hidden></span></button>
            <div class="selects" id="alt-selects">
              <select class="select" id="alt-group" aria-label="Group the list">
                <option value="type">Group: type</option>
                <option value="brand">Group: brand</option>
                <option value="figure">Group: figure</option>
                <option value="none">Group: none</option>
              </select>
              <select class="select" id="alt-maker" aria-label="Filter by maker"></select>
              <select class="select" id="alt-status" aria-label="Filter by status"></select>
            </div>
          </div>
          <div class="segmented" id="alt-for" role="group" aria-label="What the part is sold for" hidden>
            <button type="button" class="subtab is-active" data-filter="all" aria-pressed="true">Everything</button>
            <button type="button" class="subtab" data-filter="metal-build" aria-pressed="false">For Metal Build</button>
            <button type="button" class="subtab" data-filter="kit" aria-pressed="false">For 1/100 kits</button>
          </div>
          <div class="chips" id="alt-filters" role="group" aria-label="Filter by category"></div>
        </div>

        <div class="results-bar">
          <div class="results-count" id="alt-count" role="status">${esc(R.plural(alternatives.length, "alternative"))}</div>
          <button type="button" class="text-btn" data-clear="alternatives" id="alt-clear" hidden>Clear filters</button>
          <div class="results-tools needs-js">
            <select class="select select-sm" id="alt-sort" aria-label="Sort MB Alternatives">
              <option value="default">Sort: as listed</option>
              <option value="price-asc">Sort: price, low first</option>
              <option value="price-desc">Sort: price, high first</option>
              <option value="name">Sort: name</option>
            </select>
            ${currencySelect}
          </div>
        </div>
        <p class="search-note" id="alt-search-note" role="status" hidden></p>
        <p class="rate-note" data-rate-note="shop">Prices are what I saw at the shop. Open the listing for today's price.</p>

        <div class="grid" id="alt-grid">
${R.alternativesHtml(alternatives, "type", ctx, brands)}
        </div>
        <section class="also" id="also" hidden></section>${makersSection()}
      </div>
    </section>`;

  return page({
    path: "mb-alternatives", title, description, body,
    data: structuredData({
      url: SITE + "mb-alternatives/", title, description, crumb: "MB Alternatives",
      listName: "Expansion sets and replacement parts for Metal Build",
      items: alternatives.map((a) => ({ name: a.name, id: "p-" + R.slug(a.name) }))
    })
  });
}

// ---------- /insights/ ----------
// The calculator's model: a least squares fit of how much of its list price each
// figure keeps at Netoff (as a logarithm, so every setting is a percentage).
// ask and fresh predict the cheapest pre-owned and new price from that share.
// record and miss come from predicting each figure without having seen it.
const MAX_YEARS = 10;
// Import tax, read on TAX_READ. over: the US$ value above which duty applies.
// The UK and French duty is the top of a range, and their thresholds are £135 and €150.
const TAX_READ = "2026-12-29";
const SHIPPING = 40;
const COUNTRIES = [
  { name: "Chile", over: 500, duty: 0.06, vat: 0.19, rule: "19% VAT, plus 6% duty over US$500",
    links: [["https://www.aduana.cl/cuanto-impuesto-se-paga-al-importar/aduana/2022-06-29/121230.html", "Aduanas"], ["https://www.sii.cl/destacados/iva_bienes/index.html", "SII"]] },
  { name: "United States", over: 0, duty: 0.125, vat: 0, rule: "About 12.5% duty, still changing",
    links: [["https://www.federalregister.gov/documents/2026/06/24/2026-12669/indefinite-suspension-of-the-de-minimis-exemption-for-mail-shipments-and-new-postal-informal-entry", "Federal Register"], ["https://tariff.gatewaylines.com/examples/toys-9503-00-00-90-from-japan", "Gateway Lines"]] },
  { name: "United Kingdom", over: 180, duty: 0.04, vat: 0.2, rule: "20% VAT, plus up to 4% duty over £135",
    links: [["https://www.gov.uk/goods-sent-from-abroad/tax-and-duty", "GOV.UK"]] },
  { name: "France", over: 175, duty: 0.047, vat: 0.2, rule: "20% VAT, plus up to 4.7% duty over €150",
    links: [["https://www.douane.gouv.fr/en/fiche/calculation-duties-and-taxes-purchases-abroad", "French customs"]] },
  { name: "Mexico", over: 0, duty: 0, vat: 0.335, rule: "33.5% flat by courier",
    links: [["https://www.anam.gob.mx/mensajeria-y-paqueteria/", "ANAM"]] }
];
function outlookModel() {
  const sold = {};
  for (const [where, names] of Object.entries(JSON.parse(read("tools/sold-at.json")))) for (const name of names) {
    if (!manualNames.has(name)) warn(`tools/sold-at.json has an unknown manual: "${name}"`);
    sold[name] = where;
  }
  const [year, month] = sandbox.window.PRICE_CHECK.checked.split("-").map(Number);
  const age = (m) => { const [y, mo] = m.release.split("-").map(Number); return Math.min(MAX_YEARS, Math.max(0, year - y + (month - (mo || 1)) / 12)); };
  const line = (m) => m.series === "00" ? "00" : ["FC", "UC", "Seed", "IBO"].includes(m.series) ? "gundam" : "other";
  const now = sandbox.window.PRICE_CHECK.checked.slice(0, 7);
  const figures = manuals.filter((m) => !R.isOptionSet(m) && m.msrp && sold[m.name]);
  const all = R.sortManuals(figures, "name").map((m) => ({
    m, gap: R.marketGap(m), sold: sold[m.name], line: line(m), age: age(m), years: Math.round(age(m)),
    newer: figures.some((o) => o !== m && o.design && o.design === m.design && o.release.slice(0, 7) > m.release.slice(0, 7) && o.release.slice(0, 7) <= now),
    share: m.prices && (m.prices.buyback || []).length ? Math.max(...m.prices.buyback.map((b) => b.amount)) / m.msrp : 0
  }));
  const known = all.filter((c) => c.share);
  const row = (c) => [1, c.sold === "web", c.sold === "event", c.line === "00", c.line === "other", c.age, c.newer].map(Number);
  const X = known.map(row), y = known.map((c) => Math.log(c.share));
  const fit = (X, y) => {
    const n = X[0].length;
    const A = X[0].map((_, i) => [...X[0].map((_, j) => X.reduce((s, r) => s + r[i] * r[j], 0)), X.reduce((s, r, k) => s + r[i] * y[k], 0)]);
    for (let i = 0; i < n; i++) {
      let p = i;
      for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
      [A[i], A[p]] = [A[p], A[i]];
      for (let k = 0; k < n; k++) if (k !== i) { const q = A[k][i] / A[i][i]; A[k] = A[k].map((v, j) => v - q * A[i][j]); }
    }
    return A.map((r, i) => r[n] / r[i]);
  };
  const guess = (r, b) => r.reduce((s, v, i) => s + v * b[i], 0);
  const unseen = X.map((r, i) => guess(r, fit(X.filter((_, k) => k !== i), y.filter((_, k) => k !== i))));
  const errors = unseen.map((v, i) => Math.abs(y[i] - v)).sort((a, b) => a - b);
  const at = (list, q) => list[Math.floor(list.length * q)];
  const b = fit(X, y).map((v) => +v.toFixed(3));
  const shares = known.map((c) => c.share).sort((p, q) => p - q);
  const middle = at(shares, 0.5);
  const usd = (n) => Math.round(n * sandbox.window.PRICE_CHECK.jpyPerUsd);
  const cheapest = (c, used) => {
    const list = ((c.m.prices || {}).offers || []).filter((o) => used ? o.condition === "used" : o.condition === "new" || o.condition === "");
    return list.length ? Math.min(...list.map((o) => o.currency === "USD" ? usd(o.amount) : o.amount)) / c.m.msrp : 0;
  };
  const asks = (used) => {
    const list = known.filter((c) => cheapest(c, used));
    return fit(list.map((c) => [1, Math.log(c.share)]), list.map((c) => Math.log(cheapest(c, used)))).map((v) => +v.toFixed(3));
  };
  const ask = asks(true), fresh = asks(false);
  const up = known.filter((_, i) => Math.exp(unseen[i]) / middle >= 1.15), down = known.filter((_, i) => Math.exp(unseen[i]) / middle <= 0.87);
  const effects = { web: b[1], event: b[2], "line-00": b[3], "line-other": b[4], year: b[5], newer: b[6] };
  const estimate = (c) => Math.exp(b[0] + (effects[c.sold] || 0) + (effects["line-" + c.line] || 0) + effects.year * c.years + (c.newer ? effects.newer : 0));
  const hundred = (n) => Math.round(n / 100) * 100;
  const today = (share, list) => hundred(Math.exp(fresh[0]) * share ** fresh[1] * list);
  const figureData = all.map((c) => ({
    name: c.m.name, series: c.m.series, image: R.thumbUrl(c.m.image), sold: c.sold, line: c.line, newer: c.newer, years: c.years, list: c.m.msrp,
    share: +c.share.toFixed(3), ask: +cheapest(c, true).toFixed(3),
    today: c.gap ? hundred(c.gap.yen) : today(c.share || estimate(c), c.m.msrp)
  }));
  const common = (list) => [...new Set(list)].sort((p, q) => list.filter((v) => v === q).length - list.filter((v) => v === p).length)[0];
  const middleOf = (list) => [...list].sort((p, q) => p - q)[list.length >> 1];
  const series = {};
  for (const key of new Set(all.map((c) => c.m.series))) {
    const own = all.filter((c) => c.m.series === key);
    const c = { sold: common(own.map((o) => o.sold)), line: own[0].line, newer: own.filter((o) => o.newer).length * 2 > own.length,
      years: middleOf(own.map((o) => o.years)), list: middleOf(own.map((o) => o.m.msrp)) };
    series[key] = { ...c, count: own.length, share: 0, ask: 0, today: today(estimate(c), c.list), image: R.thumbUrl(own[own.length >> 1].m.image) };
  }
  return {
    figures: figureData, series,
    record: { n: known.length, up: up.length, upRight: up.filter((c) => c.share > middle).length, down: down.length, downRight: down.filter((c) => c.share < middle).length,
      miss: Math.round((Math.exp(at(errors, 0.5)) - 1) * 100) },
    model: { base: b[0], maxYears: MAX_YEARS, effects, ask, shipping: usd(SHIPPING),
      tax: Object.fromEntries(COUNTRIES.map((c) => [c.name, { over: usd(c.over), duty: c.duty, vat: c.vat }])) }
  };
}

// The price figures are worked out from js/prices-data.js, so they move with it.
function insights() {
  const info = sandbox.window.PRICE_CHECK;
  const yen = (p) => p.currency === "USD" ? p.amount * info.jpyPerUsd : p.amount;
  const median = (list) => {
    const s = [...list].sort((a, b) => a - b), h = s.length >> 1;
    return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
  };
  const priced = manuals.filter((m) => m.prices && m.msrp);
  const against = (pick, best) => priced
    .map((m) => ({ m, amounts: pick(m.prices).map(yen) }))
    .filter((r) => r.amounts.length)
    .map((r) => ({ m: r.m, ratio: best(...r.amounts) / r.m.msrp - 1 }));
  const fresh = against((p) => (p.offers || []).filter((o) => o.condition === "new" || o.condition === ""), Math.min);
  const used = against((p) => (p.offers || []).filter((o) => o.condition === "used"), Math.min);
  const buyback = against((p) => p.buyback || [], Math.max);
  const mid = (list) => median(list.map((r) => r.ratio));
  const byRatio = [...fresh].sort((a, b) => b.ratio - a.ratio);
  const link = (m) => `<a href="../metal-build/${R.slug(m.name)}/">${esc(m.name)}</a>`;
  const out = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
  const usd = (n) => "US$" + Math.round(n);
  const { model, figures, series, record } = outlookModel();
  const seriesOrder = Object.keys(series).sort((a, b) => series[b].count - series[a].count);
  const effect = (key) => key ? ` <small>${R.signed(Math.exp(model.effects[key]) - 1)}</small>` : "";
  const group = (legend, name, options) => `<fieldset><legend>${legend}</legend><div class="segments">${options.map(([value, label, key]) =>
    `<label><input type="radio" name="${name}" value="${value}" autocomplete="off"><span>${label}${effect(key)}</span></label>`).join("")}</div></fieldset>`;

  // One order, landed in each country. Rates on price plus shipping.
  const example = manuals.find((m) => m.name === "Hi-ν Gundam");
  const cheapest = Math.min(...example.prices.offers.filter((o) => o.currency === "USD" && o.condition === "new").map((o) => o.amount));
  const before = cheapest + SHIPPING;
  const landed = COUNTRIES.map((c) => ({ ...c, total: before * (1 + (before > c.over ? c.duty : 0)) * (1 + c.vat) }));
  const most = Math.max(...landed.map((c) => c.total));
  const width = (n) => (n / most * 100).toFixed(1) + "%";

  const title = "Metal Build price insights: resale, shipping and import tax | Mechenable";
  const description = "What Metal Build figures cost today against their list price, what import tax adds in Chile and other countries, and a calculator for which figures hold their price.";
  const url = SITE + "insights/";
  const thumb = (m) => esc("../" + R.thumbUrl(m.image));
  const rows = (list) => list.map((r) => `            <tr><th scope="row"><span class="with-pic"><img src="${thumb(r.m)}" alt="" width="400" height="300" loading="lazy" decoding="async">${link(r.m)}</span></th><td>${R.signed(r.ratio)}</td></tr>`).join("\n");

  const body = `    <section class="tab-panel is-active" data-panel="insights">
      <div class="hero hero-slim has-pic">
        <img class="hero-pic" src="../assets/images/home/metal-build.webp" alt="" width="1200" height="995" decoding="async">
        <div class="container hero-inner">
          ${crumbs("Insights")}
          <h1>Price insights</h1>
          <p class="lead">What a Metal Build costs today, and what it could sell for.</p>
        </div>
      </div>

      <div class="section container insights">
        <dl class="insight-figures">
          <div><dt>${R.signed(mid(fresh))}</dt><dd>Buying new</dd></div>
          <div><dt>${R.signed(mid(used))}</dt><dd>Buying pre-owned</dd></div>
          <div><dt>${R.signed(mid(buyback))}</dt><dd>Selling to a shop</dd></div>
          <div class="is-note"><dd>${R.AFTER_TAG}<br>Against list price in Japan, <br>${R.dayLabel(info.checked)}</dd></div>
        </dl>

        <section id="calculator" class="needs-js">
          <h2>Up or down?</h2>
          <form class="outlook" id="outlook" data-model="${esc(JSON.stringify({ model, figures, series }))}">
            <div class="outlook-form">
              <div class="outlook-pick">
                <img data-pic src="../${esc(series.Seed.image)}" alt="" width="400" height="300" decoding="async">
                <div>
                  <label>Series<select class="select" name="series" autocomplete="off">
${seriesOrder.map((key) => `                    <option value="${esc(key)}"${key === "Seed" ? " selected" : ""}>${esc(seriesNames[key] || key)}</option>`).join("\n")}
                  </select></label>
                  <label>Release<select class="select" name="release" autocomplete="off"><option value="">Typical figure</option></select></label>
                </div>
              </div>
              <div class="outlook-row">
                <div class="outlook-pay">
                  <label for="outlook-pay">You pay (JP¥)</label>
                  <input class="select" id="outlook-pay" type="number" name="pay" min="1" step="any" inputmode="numeric" autocomplete="off">
                  <div class="pay-presets"><button type="button" data-pay="list">List price</button><button type="button" data-pay="today">Aftermarket</button></div>
                </div>
                <label>Ship to<select class="select" name="to" autocomplete="off">
                  <option value="">Not counted</option>
${COUNTRIES.map((c) => `                  <option>${c.name}</option>`).join("\n")}
                </select></label>
              </div>
              ${group("Sold at", "sold", [["shop", "Shops"], ["web", "Tamashii web", "web"], ["event", "Events only", "event"]])}
              ${group("Newer version or reissue", "newer", [["no", "No"], ["yes", "Yes", "newer"]])}
              <div class="outlook-row">
                <label class="outlook-range"><span>Years since release <strong data-years></strong></span><input type="range" name="years" min="0" max="${MAX_YEARS}" step="1" autocomplete="off"></label>
                <label class="outlook-range"><span>Years you keep it <strong data-keep>0</strong></span><input type="range" name="keep" min="0" max="5" step="1" value="0" autocomplete="off"></label>
              </div>
            </div>
            <div class="outlook-result" data-result aria-live="polite"></div>
          </form>
        </section>

        <section id="prices">
          <div class="insight-pair">
            <div>
              <h2>Most over list ${R.AFTER_TAG}</h2>
              <table><tbody>
${rows(byRatio.slice(0, 5))}
              </tbody></table>
            </div>
            <div>
              <h2>Closest to list ${R.AFTER_TAG}</h2>
              <table><tbody>
${rows(byRatio.slice(-5).reverse())}
              </tbody></table>
            </div>
          </div>
        </section>

        <section id="tax">
          <h2>With shipping and tax</h2>
          <div class="insight-tax">
            <div class="insight-example">
              <img src="${thumb(example)}" alt="" width="400" height="300" loading="lazy" decoding="async">
              <p>${link(example)}, new</p>
              <dl><div><dt>${R.AFTER_TAG}</dt><dd>${usd(cheapest)}</dd></div><div><dt>Shipping, assumed</dt><dd>${usd(SHIPPING)}</dd></div><div><dt>Before tax</dt><dd>${usd(before)}</dd></div></dl>
            </div>
            <table><tbody>
${landed.map((c) => `              <tr><th scope="row">${c.name}</th><td class="tax-total">${usd(c.total)}</td><td><svg class="tax-bar" width="100%" height="8" aria-hidden="true"><rect class="bar-track" width="${width(before)}" height="8"/><rect class="bar-tax" x="${width(before)}" width="${width(c.total - before)}" height="8"/></svg><span>${c.rule} · ${c.links.map(([u, l]) => out(u, l)).join(", ")}</span></td></tr>`).join("\n")}
            </tbody></table>
          </div>
        </section>

        <details class="insight-notes">
          <summary>How the numbers work</summary>
          <ul>
            <li>Prices are what shops asked, and what Netoff in Japan paid, on ${R.dayLabel(info.checked)}. They are not completed sales. Tax rates were read on ${R.dayLabel(TAX_READ)}. The UK and France use the top of the duty range. Courier fees are extra.</li>
            <li>The calculator is a rough guide. It learned from ${record.n} figures Netoff buys, and half of its shop estimates were off by more than ${record.miss}%. The private price is the middle between what a shop pays and the cheapest pre-owned one, before selling fees.</li>
            <li>Years add a little because older figures sell for more today. That may not repeat.</li>
            <li>Metal content, units made and demand are left out: I found no figures for them.</li>
          </ul>
        </details>
      </div>
    </section>`;

  const data = jsonLd({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", "@id": url + "#page", url, name: title.replace(" | Mechenable", ""), description, inLanguage: "en",
        isPartOf: { "@type": "WebSite", "@id": SITE + "#website", name: "Mechenable", url: SITE }, breadcrumb: { "@id": url + "#breadcrumb" } },
      { "@type": "BreadcrumbList", "@id": url + "#breadcrumb", itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: SITE },
        { "@type": "ListItem", position: 2, name: "Insights", item: url }
      ] }
    ]
  });
  return page({ path: "insights", title, description, body, data });
}

// ---------- sitemap, with the day each page last changed ----------
// The lock file remembers a hash of each page and the day that hash first
// appeared. A page whose content is unchanged keeps its date, which is what
// makes a rebuild on another day produce the same files.
const outputs = new Map([
  ["metal-build/index.html", metalBuild()],
  ["mb-alternatives/index.html", mbAlternatives()],
  ["insights/index.html", insights()]
]);
const releases = manuals.map(releasePage);
for (const r of releases) {
  const file = r.path + "/index.html";
  if (outputs.has(file)) throw new Error(`two releases would share the page ${r.path}/`);
  outputs.set(file, r.html);
}
const pages = [
  { loc: "", content: home, priority: "1.0" },
  { loc: "metal-build/", content: outputs.get("metal-build/index.html"), priority: "0.9" },
  { loc: "mb-alternatives/", content: outputs.get("mb-alternatives/index.html"), priority: "0.9" },
  { loc: "insights/", content: outputs.get("insights/index.html"), priority: "0.8" },
  ...releases.filter((r) => !r.noindex).map((r) => ({ loc: r.path + "/", content: r.facts, priority: "0.7" }))
];

const now = new Date();
const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
let oldLock = {};
try { oldLock = JSON.parse(read(LOCK)); } catch { oldLock = {}; }
const lock = {};
for (const p of pages) {
  const hash = createHash("sha256").update(p.content).digest("hex").slice(0, 16);
  const before = oldLock["/" + p.loc];
  p.lastmod = before && before.hash === hash ? before.lastmod : today;
  lock["/" + p.loc] = { hash, lastmod: p.lastmod };
}

outputs.set("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map((p) => `  <url>
    <loc>${SITE}${p.loc}</loc>
    <lastmod>${p.lastmod}</lastmod>
    <priority>${p.priority}</priority>
  </url>`).join("\n")}
</urlset>
`);
outputs.set(LOCK, JSON.stringify(lock, null, 2) + "\n");

// ---------- write, or compare ----------
let stale = 0;
for (const [file, content] of outputs) {
  const path = join(ROOT, file);
  const current = existsSync(path) ? readFileSync(path, "utf8") : null;
  if (current === content) { if (!/^metal-build\/./.test(file) || file === "metal-build/index.html") console.log("  ok   " + file); continue; }
  stale++;
  if (check) {
    console.log("  STALE " + file);
  } else {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
    console.log("  wrote " + file);
  }
}
// A release that was renamed or removed leaves its old page behind. Only files
// this script wrote are ever removed.
for (const entry of readdirSync(join(ROOT, "metal-build"), { withFileTypes: true })) {
  const file = `metal-build/${entry.name}/index.html`;
  if (!entry.isDirectory() || outputs.has(file) || !existsSync(join(ROOT, file))) continue;
  if (!read(file).includes("<!-- Generated by tools/build-pages.mjs")) continue;
  stale++;
  if (check) console.log("  STALE " + file);
  else { rmSync(join(ROOT, "metal-build", entry.name), { recursive: true }); console.log("  removed " + file); }
}
console.log(`  ${releases.length} release pages, ${releases.filter((r) => r.noindex).length} of them kept out of search`);
if (check && stale) {
  console.error('Generated pages are out of date. Run "make pages".');
  process.exit(1);
}
