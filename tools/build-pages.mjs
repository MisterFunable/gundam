#!/usr/bin/env node
// Writes the pages search engines (and readers without JavaScript) get:
//
//   metal-build/index.html       every release, manual link, date and list price
//   metal-build/<name>/index.html  one page per release: manual, date, price, matching parts
//   mb-alternatives/index.html   third-party expansion sets and replacement parts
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
for (const file of ["js/manuals-data.js", "js/prices-data.js", "js/alternatives-data.js", "js/brands-data.js", "js/render.js"]) {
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

${rebase(shared("scripts"), root)}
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
        <p class="subpanel-intro">Many designs come from a manga, a novel or a side story and were never in the anime. Open Origin on a release for a short preview and the wiki pages behind it.</p>
${sourcesHtml}
        </details>
        <div class="needs-js list-tools">
          <div class="controls">
            <label class="search">
              <input id="manuals-search" type="search" aria-label="Search manuals" placeholder="Search by name, series, or type…" autocomplete="off">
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
        <p class="rate-note" data-rate-note="msrp">List prices are Bandai's for Japan, tax included.</p>

        <div class="grid" id="manuals-grid">
${sorted.map((m) => "          " + R.manualCardHtml(m, ctx)).join("\n")}
        </div>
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
    ? `<button type="button" class="release-photo" data-zoom="${esc(root + m.image)}" data-zoom-name="${esc(m.name)}" aria-label="Zoom image of ${esc(m.name)}"><img src="${esc(root + large)}" data-full="${esc(root + m.image)}" alt="${esc(fullName)}" width="${width}" height="${height}" decoding="async" fetchpriority="high"></button>`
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
              <input id="alt-search" type="search" aria-label="Search MB Alternatives" placeholder="Try astray sword, dalin, DM048…" autocomplete="off" list="alt-words">
              <datalist id="alt-words"></datalist>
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
        </div>${makersSection()}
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

// ---------- sitemap, with the day each page last changed ----------
// The lock file remembers a hash of each page and the day that hash first
// appeared. A page whose content is unchanged keeps its date, which is what
// makes a rebuild on another day produce the same files.
const outputs = new Map([
  ["metal-build/index.html", metalBuild()],
  ["mb-alternatives/index.html", mbAlternatives()]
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
