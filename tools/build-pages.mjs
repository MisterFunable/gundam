#!/usr/bin/env node
// Writes the pages search engines (and readers without JavaScript) get:
//
//   metal-build/index.html       every release, manual link, date and list price
//   metal-build/<name>/index.html  one page per release: manual, date, price, matching parts
//   mb-alternatives/index.html   third-party expansion sets and replacement parts
//   insights/index.html          resale scenarios, series comparisons and import examples
//   history/index.html           line milestones and every first Japanese release by year
//   revealed-chronicle/index.html   Gundam 00 story chapters and related releases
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
import { marketHistory, median, peerStats } from "./market-history.mjs";
import { lineHistory } from "./line-history.mjs";
import { chronicleLink, revealedChronicle } from "./revealed-chronicle.mjs";
import { productions } from "../stage/productions.mjs";
import { parse as parseStageCues, pairTracks, toSrt, toVtt } from "../stage/subtitles.mjs";
import { indexSources } from "./manual-sources.mjs";
import { indexProductVideos, indexAnnouncements, releaseMedia } from "./product-videos.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://mechenable.com/";
const LOCK = "tools/pages.lock.json";
const check = process.argv.includes("--check");

const read = (file) => readFileSync(join(ROOT, file), "utf8");

// ---------- data and renderer, loaded the way a browser would ----------
const sandbox = { window: {} };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const file of ["js/manuals-data.js", "js/mechs-data.js", "js/prices-data.js", "js/alternatives-data.js", "js/brands-data.js", "js/render.js", "js/compare.js"]) {
  vm.runInContext(read(file), sandbox, { filename: file });
}
const { MANUALS: manuals = [], ALTERNATIVES: alternatives = [], MANUAL_ALT_LINKS: altLinks = {},
  MANUAL_SOURCES: sources = [], MANUAL_SERIES_NAMES: seriesNames = {}, BRANDS: brands = [], MechRender: R } = sandbox.window;
const esc = R.escapeHtml;
const releaseSlugs = new Set(manuals.map(m => R.slug(m.name)));
const collectorSources = indexSources(releaseSlugs);
const productVideos = indexProductVideos(releaseSlugs, JSON.parse(read("sources/videos.json")));
const announcements = indexAnnouncements(releaseSlugs, JSON.parse(read("sources/announcements.json")));
const videoReleases = new Set([...collectorSources].filter(([, links]) => links.some(s => s.at)).map(([slug]) => slug));
const history = marketHistory(manuals, seriesNames, R);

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
  let head = rebase(shared("head"), root);
  // Only the chapter guide embeds video, and only after a click.
  if (key === "revealed-chronicle") {
    head = head.replace("default-src 'none';", "default-src 'none'; frame-src https://v.qq.com/txp/iframe/player.html https://www.youtube-nocookie.com/embed/;")
      .replace("and the exchange rates may load.", "and the exchange rates load by default. Tencent Video and YouTube load on request.");
  }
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

${head}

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

${["release", "compare"].includes(key) ? `  <script src="${root}js/mechs-data.js"></script>\n` : ""}${rebase(shared("scripts"), root)}${key === "compare" ? `\n  <script src="${root}js/compare.js"></script>` : ""}
</body>
</html>
`;
}

const crumbs = (name) =>
  `<nav class="crumbs" aria-label="Breadcrumb"><a href="../">Home</a> <span aria-hidden="true">/</span> <span aria-current="page">${esc(name)}</span></nav>`;

const currencySelect = '<select class="select select-sm" data-currency aria-label="Show prices in"></select>';

// Keep both catalogs in step. Only the primary filter and the extra menus differ.
function catalogTools({ id, count, info, filters, sort, primary, quickLabel }) {
  const isManual = id === "manuals";
  const sortLabel = isManual ? "Sort releases" : "Sort parts";
  return `        <div class="needs-js list-tools">
          <div class="controls">
            <label class="search">
              <input id="${id}-search" type="search" aria-label="Search releases and parts" placeholder="Name or link" autocomplete="off">
            </label>
            ${primary}
            <button type="button" class="btn filter-toggle" data-filter-toggle aria-expanded="false" aria-controls="${id}-selects">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4m4 0h10M3 17h10m4 0h4"/><circle cx="9" cy="7" r="2.5"/><circle cx="15" cy="17" r="2.5"/></svg>
              Filters<span class="filter-n" hidden></span>
            </button>
            <div class="results-tools">
              <select class="select" id="${id}-sort" aria-label="${sortLabel}">
                ${sort}
                <option value="name">Name A–Z</option>
                <option value="price-asc">Price low to high</option>
                <option value="price-desc">Price high to low</option>
              </select>
              ${currencySelect}
            </div>
            <div class="selects" id="${id}-selects">
              ${filters}
            </div>
          </div>
        </div>

        <div class="results-bar">
          <div class="chips needs-js" id="${id}-filters" role="group" aria-label="${quickLabel}"></div>
          <button type="button" class="text-btn" data-clear="${isManual ? "manuals" : "alternatives"}" id="${id}-clear" hidden>Clear all</button>
          <div class="result-summary">
            <div class="results-count" id="${id}-count" role="status">${esc(count)}</div>
            <details class="list-about">
              <summary aria-label="About ${isManual ? "Metal Build manuals" : "MB Alternatives"} and prices" title="About this list and prices">
                <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.5"/></svg>
              </summary>
              <div class="list-info">${info}
              </div>
            </details>
          </div>
          <div class="view-toggle needs-js" role="group" aria-label="Product layout">
            <button type="button" data-view="grid" aria-label="Grid view" title="Grid view" aria-pressed="true">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/></svg>
            </button>
            <button type="button" data-view="list" aria-label="List view" title="List view" aria-pressed="false">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5h2m4 0h12M3 12h2m4 0h12M3 19h2m4 0h12"/></svg>
            </button>
          </div>
        </div>
        <div id="applied-filters"></div>
        <p class="search-note" id="${id}-search-note" role="status" hidden></p>`;
}

// ---------- /metal-build/ ----------
function comparison() {
  const channels = JSON.parse(read("tools/sold-at.json"));
  const distribution = new Map();
  for (const [key, label] of [["shop", "Retail"], ["web", "Tamashii Web Shop"], ["event", "Event or store"]]) {
    for (const name of channels[key]) distribution.set(name, label);
  }
  const data = { period: history.recentLabel, editions: {} };
  for (const m of manuals) {
    const { launch, recent } = history.records.get(m.name);
    const id = R.slug(m.name);
    data.editions[id] = {
      date: launch.date, yen: launch.yen, channel: distribution.get(m.name), recent,
      scheduled: R.isFuture(launch.date, sandbox.window.PRICE_CHECK.checked), video: videoReleases.has(id)
    };
  }
  const compare = sandbox.window.MechCompare;
  const defaults = compare.pair();
  const selector = (i) => {
    const options = R.sortManuals(manuals, "name").map(m =>
      `<option value="${R.slug(m.name)}"${m === defaults[i] ? " selected" : ""}>${esc(m.name)} · ${m.release.slice(0,4)}</option>`);
    return `<select class="select" data-edition="${i}" aria-label="${i ? "Second" : "First"} release">${options.join("")}</select>`;
  };
  const title = "Compare Metal Build releases | Mechenable";
  const description = "Compare two Metal Build figures or option sets by release date, launch price, auction results, included weapons and manuals.";
  const body = `    <section class="pair-page container">
      ${crumbs("Compare")}
      <div class="section-head">
        <h1 class="slash-title">Compare releases</h1>
        <button type="button" class="text-btn needs-js" id="share-pair">Copy comparison link</button>
      </div>
      <div class="pair-controls needs-js">
        ${selector(0)}
        <button id="swap-pair" aria-label="Swap releases" title="Swap releases" type="button">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h16l-4-4M20 16H4l4 4"/></svg>
        </button>
        ${selector(1)}
      </div>
      <div class="pair-options needs-js">
        <label><input type="checkbox" id="different"> Differences only</label>
        <output id="pair-status" role="status"></output>
      </div>
      <div id="pair-view" data-facts="${esc(JSON.stringify(data))}">${compare.markup(defaults, data, false)}</div>
    </section>`;
  return page({ path: "compare", title, description, body,
    data: jsonLd({ "@context": "https://schema.org", "@type": "WebPage", name: title, description, url: SITE + "compare/" }) });
}

function metalBuild() {
  // today: null keeps "Upcoming" out of the file, so it does not change by the day.
  const ctx = { root: "../", today: null, altLinks, seriesNames, money: null, videoReleases };
  const featuredVideos = Object.fromEntries([...productVideos].map(([slug, [first]]) =>
    [slug, { url: first.url, label: first.cardLabel, platform: videoPlatform(first) }]));
  const sorted = R.sortManuals(manuals, "newest");
  const available = manuals.filter(R.hasManual).length;
  const allHave = available === manuals.length;
  const count = R.plural(manuals.length, "release");
  const title = "Metal Build instruction manuals and release list | Mechenable";
  const description = allHave
    ? `All ${manuals.length} Bandai Metal Build instruction manuals in one searchable list, with release dates and Japanese list prices.`
    : `Every Bandai Metal Build release I know of (${manuals.length}), with the ${available} instruction manuals found so far, release dates and Japanese list prices.`;

  const sourcesHtml = sources.length ? `
        <details class="sources" id="sources">
          <summary>Manual sources</summary>
          <ul id="sources-list">
${sources.map((s) => `            <li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer"><strong>${esc(s.label)}</strong></a>${s.note ? ` <span>${esc(s.note)}</span>` : ""}</li>`).join("\n")}
          </ul>
        </details>
` : "";

  const tools = catalogTools({
    id: "manuals", count, quickLabel: "Releases, manuals and videos",
    primary: '<select class="select primary-filter" id="manuals-series" aria-label="Filter by series"></select>',
    filters: `<select class="select" id="manuals-type" aria-label="Filter by type"></select>
              <select class="select" id="manuals-origin" aria-label="Filter by design origin"></select>`,
    sort: `<option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>`,
    info: `
                <h2>Manuals and videos</h2>
                <p>“With manual” includes ${manuals.filter(m => m.pdf).length} PDFs and ${R.plural(manuals.filter(m => m.manualPhotos).length, "photographed manual")}. Manual clips show individual pages. Releases with only excerpts still appear under “Missing manual”.</p>
                <p>Search by English or Japanese name, Tamashii product link, MyFigureCollection link or the JAN printed in a Bandai archive PDF address.</p>
                <p>Product videos include trailers, reveals, demos, previews, event footage and hands-on videos. Open a release for credits and additional sources. <a href="https://github.com/MisterFunable/gundam/blob/main/CONTRIBUTING.md">Contribute a source</a></p>
                <p data-rate-note="msrp">Japanese list prices include tax. Aftermarket prices are shop listings from ${R.dayLabel(sandbox.window.PRICE_CHECK.checked)}.</p>${sourcesHtml}`
  });
  const body = `    <section class="tab-panel is-active catalog" data-panel="metal-build">
      <div class="hero hero-slim has-pic">
        <img class="hero-pic" src="../assets/images/home/metal-build.webp" alt="" width="1200" height="995" decoding="async">
        <div class="container hero-inner">
          ${crumbs("Metal Build")}
          <h1 class="slash-title">Metal Build releases</h1>
          <div class="browse-links"><a class="line-catalog-link" href="../compare/">Compare editions →</a>
          <a class="line-catalog-link" href="../history/">Timeline since 2011 →</a></div>
        </div>
      </div>

      <div class="section container">
${tools}

        <a class="chronicle-catalog" href="../revealed-chronicle/" hidden>Gundam 00 Revealed Chronicle · Watch all three chapters →</a>
        <div class="grid" id="manuals-grid" data-video-releases="${[...videoReleases].join(" ")}"
          data-product-videos="${esc(JSON.stringify(featuredVideos))}">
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
const { body: historyBody, items: byDate } = lineHistory({
  records: history.records, checked: sandbox.window.PRICE_CHECK.checked, R, seriesNames
});

function historyPage() {
  const title = "Metal Build history and releases by year | Mechenable";
  const description = "Explore Metal Build from 2011 to today. Browse milestones, figures and option sets by year with Japanese launch prices and links to individual price histories.";
  return page({
    path: "history", title, description, body: historyBody,
    data: structuredData({
      url: SITE + "history/", title, description, crumb: "Metal Build history",
      listName: "Metal Build releases in chronological order",
      items: byDate.map(m => ({ name: m.name, url: releaseUrl(m) }))
    })
  });
}

// An older release with no origin preview, no manual, no parts and no sibling
// has nothing the list does not already say. Its page works, but search engines
// are told to skip it until the data gives it something. Tamashii may still post
// newer manuals.
function isThin(m) {
  if (m.origin && m.origin.about) return false;
  const related = R.relatedReleases(m, manuals);
  return !R.hasManual(m) && !m.guide && R.beforeTamashiiManuals(m) && !R.partsFor(m, alternatives, altLinks).length &&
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

function videoPlatform(video) {
  return video.bilibili ? "Bilibili" : "YouTube";
}

function productVideoLink(video) {
  const time = video.at ? "From " + video.at : video.duration;
  return `<a class="product-video" href="${esc(video.url)}" target="_blank" rel="noopener noreferrer">
            <svg width="30" height="22" viewBox="0 0 30 22" aria-hidden="true"><rect width="30" height="22" rx="6" fill="${video.bilibili ? "#007da8" : "#e31824"}"/><path d="M12 6l9 5-9 5z" fill="#fff"/></svg>
            <span>${esc(video.label)}<small>${videoPlatform(video)} · ${esc(video.channel)}</small></span>
            <span class="video-time">${esc(time)}</span>${R.ICON_OPEN}
          </a>`;
}

function announcementLink(article) {
  const label = article.issuer ? article.issuer + " press release" : "Read announcement";
  return `<a class="release-announcement" href="${esc(article.url)}" target="_blank" rel="noopener noreferrer">
            <svg width="30" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8m-8 4h8m-8 4h5"/></svg>
            <span>${esc(label)}<small>${esc(article.publisher)} · ${esc(article.language)}</small></span>${R.ICON_OPEN}
          </a>`;
}

const chronicle = revealedChronicle(manuals, R);
function chroniclePage() {
  const title = "Mobile Suit Gundam 00 Revealed Chronicle | Mechenable";
  const description = "Watch all three Gundam 00 Revealed Chronicle chapters. Read GN Arms and Astraea II in English and Japanese with optional furigana, or download the subtitles.";
  const { body, items } = chronicle;
  return page({
    path: "revealed-chronicle", section: "metal-build", title, description, body,
    data: structuredData({
      url: SITE + "revealed-chronicle/", title, description, crumb: "Revealed Chronicle",
      listName: "Gundam 00 Revealed Chronicle episodes", items
    })
  });
}

function releasePage(m) {
  const root = "../../";
  const slug = R.slug(m.name);
  const media = releaseMedia(productVideos.get(slug), announcements.get(slug));
  const guide = chronicleLink(slug);
  const mediaLinks = media.map(link => link.publisher ? announcementLink(link) : productVideoLink(link)).join("");
  // today: null for the same reason as in the list.
  const references = collectorSources.get(slug);
  const sourceAttr = references ? ` data-manual-sources="${esc(JSON.stringify(references))}"` : "";
  const ctx = { root, today: null, altLinks, seriesNames, money: null, manuals, alternatives, references };
  const url = releaseUrl(m);
  const series = seriesNames[m.series] || m.series;
  const parts = R.partsFor(m, alternatives, altLinks);
  const launch = history.records.get(m.name).launch;
  const planned = R.isFuture(launch.date, sandbox.window.PRICE_CHECK.checked);
  const date = R.releaseLabel(launch.date);
  const price = R.priceView(launch.yen, "JPY", false, null);
  const fullName = "Metal Build " + m.name;
  const title = `${fullName}: ${R.hasManual(m) ? "manual, release date and price" : "release date and price"} | Mechenable`;
  const format = m.manualPhotos ? "photos" : "PDF";
  const description = `${R.hasManual(m) ? `Instruction manual (${format}), release date and list price` : "Release date and list price"} for the ${fullName}` +
    ` (${series}).${date ? ` ${planned ? "Scheduled for" : "First released"} ${date}.` : ""}${price ? ` Japanese launch price ${price.original}.` : ""}` +
    (parts.length ? ` Plus ${R.plural(parts.length, "part")} from other makers.` : "");

  const large = m.image ? R.largeUrl(m.image) : "";
  const imageUrl = large ? SITE + large.split("/").map(encodeURIComponent).join("/") : "";
  const [width, height] = m.image ? webpSize(R.thumbUrl(m.image)) : [];
  const photo = m.image
    ? `<button type="button" class="release-photo" data-zoom="${esc(root + m.image)}" data-zoom-name="${esc(m.name)}" aria-label="Zoom image of ${esc(m.name)}"><img src="${esc(root + large)}" data-full="${esc(root + m.image)}" alt="${esc(fullName)}" width="${width}" height="${height}" decoding="async" fetchpriority="high"><span class="zoom-btn" aria-hidden="true">${R.ICON_ZOOM}<span>Zoom</span></span></button>`
    : '<div class="release-photo no-image" aria-hidden="true">No photo yet</div>';

  const at = byDate.indexOf(m);
  const year = launch.date.slice(0, 4);
  const launchAttrs = launch.date !== m.release || launch.yen !== m.msrp
    ? ` data-launch-date="${launch.date}" data-launch-yen="${launch.yen}"` : "";
  const step = (o, label, side) => o
    ? `<a class="${side}" href="${esc(R.manualUrl(o.name, { root }))}"><span>${label}</span> ${esc(o.name)}</a>` : "<span></span>";

  const related = R.relatedReleases(m, manuals);
  const jumps = [
    '<a href="#overview">Overview</a>',
    '<a href="#history">Price history</a>',
    m.prices && '<a href="#prices">Shop prices</a>',
    parts.length && `<a href="#parts">Parts (${parts.length})</a>`,
    related.sets.length && '<a href="#option-sets">Option sets</a>',
    related.figures.length && '<a href="#figures">Figures</a>',
    related.versions.length && '<a href="#versions">Versions</a>'
  ].filter(Boolean);

  const body = `    <article class="tab-panel is-active" data-panel="release">
      <div class="hero hero-slim">
        <div class="container hero-inner">
          <nav class="crumbs" aria-label="Breadcrumb"><a href="${root}">Home</a> <span aria-hidden="true">/</span> <a href="../" id="back-to-catalog">Metal Build</a></nav>
          <div class="release-heading">
            <h1 class="release-title">${esc(m.name)}</h1>
            ${R.saveButtonHtml(m.name, false)}
          </div>${jumps.length > 1 ? `
          <nav class="release-jumps" aria-label="On this page">${jumps.join("")}</nav>` : ""}
        </div>
      </div>

      <div class="section container">
        <div class="release">
          ${mediaLinks || guide ? `<div class="release-media">${photo}${mediaLinks}${guide}</div>` : photo}
          <div class="release-side">
            <div id="release-info"${launchAttrs}${sourceAttr}>${R.releaseInfoHtml(m, { ...ctx, launch })}</div>
            <a class="line-back" href="../../compare/?a=${R.slug(m.name)}">Compare this release →</a>
            <a class="line-back" href="../../history/#${planned ? "announced" : "year-" + year}">${planned ? "Upcoming releases" : "Explore the " + year + " lineup"} →</a>
            <div class="release-money needs-js">
              ${currencySelect}
              <details class="price-info">
                <summary>About prices</summary>
                <p class="rate-note" data-rate-note="msrp"></p>
              </details>
            </div>
          </div>
        </div>
        ${history.release(m)}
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
  const noindex = !references && isThin(m);
  return {
    path, noindex,
    // What the sitemap date follows: this release's own facts, not the shared
    // nav or a neighbour's card.
    facts: JSON.stringify([title, description, m, parts, history.records.get(m.name), ...(references || []), ...media, ...(guide ? [guide] : [])]),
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
          <div class="section-head"><h2 id="makers-title">Browse by maker</h2></div>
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

  const tools = catalogTools({
    id: "alt", count: R.plural(alternatives.length, "part"), quickLabel: "Part category",
    primary: '<select class="select primary-filter" id="alt-figure" aria-label="Filter by figure"></select>',
    filters: `<select class="select" id="alt-for" aria-label="Sold for">
                <option value="all">All platforms</option>
                <option value="metal-build">For Metal Build</option>
                <option value="kit">For 1/100 kits</option>
              </select>
              <select class="select" id="alt-maker" aria-label="Filter by maker"></select>
              <select class="select" id="alt-status" aria-label="Filter by fit status"></select>
              <select class="select" id="alt-group" aria-label="Group parts">
                <option value="none">No grouping</option>
                <option value="type">Group by type</option>
                <option value="brand">Group by brand</option>
                <option value="figure">Group by figure</option>
              </select>`,
    sort: '<option value="default">As listed</option>',
    info: `
                <h2>Fit and prices</h2>
                <p>These third-party parts are sold for Metal Build figures or 1/100 kits. Unverified parts have no confirmed fit. Check kit compatibility before buying.</p>
                <p data-rate-note="shop">Prices reflect past listings. Check the shop for today’s price.</p>
                <a href="#makers-title">Browse by maker →</a>`
  });
  const body = `    <section class="tab-panel is-active catalog" data-panel="mb-alternatives">
      <div class="hero hero-slim has-pic">
        <img class="hero-pic" src="../assets/images/home/proud-defender.jpg" alt="" width="1800" height="1286" decoding="async">
        <div class="container hero-inner">
          ${crumbs("MB Alternatives")}
          <h1 class="slash-title">MB Alternatives</h1>
        </div>
      </div>

      <div class="section container">
${tools}

        <div class="grid" id="alt-grid">
${R.alternativesHtml(alternatives, "none", ctx, brands)}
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
function insights() {
  const info = sandbox.window.PRICE_CHECK;
  const figures = R.insightFigures(manuals, info);
  const released = figures.map(f => history.records.get(f.name));
  for (const f of figures) {
    const record = history.records.get(f.name);
    const { recent, launch } = record;
    f.launch = launch.yen;
    f.debut = Number(launch.date.slice(0,4));
    f.peers = peerStats(record, released, R);
    f.mercari = record.mercariPrice && Math.round(record.mercariPrice);
    f.mercariCount = record.mercari.length;
    f.sold = recent.price === null ? null : Math.round(recent.price);
    f.sales = recent.n;
  }
  const fresh = R.quoteStats(figures, "fresh"), used = R.quoteStats(figures, "used"), buyback = R.quoteStats(figures, "bid");
  const byRatio = figures.filter((f) => f.fresh).map((f) => ({ m: f, ratio: f.fresh / f.list - 1 })).sort((a, b) => b.ratio - a.ratio);
  const link = (m) => `<a href="../metal-build/${R.slug(m.name)}/">${esc(m.name)}</a>`;
  const out = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  const usd = (n) => "US$" + Math.round(n);
  const toYen = (n) => Math.round(n * info.jpyPerUsd);
  const model = { shipping: toYen(SHIPPING), tax: Object.fromEntries(COUNTRIES.map((c) => [
    c.name, { over: toYen(c.over), duty: c.duty, vat: c.vat }
  ])) };
  const series = {};
  for (const key of new Set(figures.map((f) => f.series))) {
    const own = figures.filter((f) => f.series === key);
    const errors = own.filter(f => f.peers && f.sold).map(f =>
      Math.abs(f.peers.price / history.records.get(f.name).recent.price - 1));
    series[key] = { name: seriesNames[key] || key,
      accuracy: errors.length >= 3 ? { n: errors.length, error: median(errors) } : null,
      sold: R.quoteStats(own, "sold"),
      fresh: R.quoteStats(own, "fresh"), used: R.quoteStats(own, "used"), bid: R.quoteStats(own, "bid") };
  }
  const seriesOrder = Object.keys(series).sort((a, b) => series[a].name.localeCompare(series[b].name, "en"));
  const initial = figures.find((f) => f.name === "Strike Freedom Gundam (Revival Ver.)") || figures[0];
  const channels = JSON.parse(read("tools/sold-at.json"));
  const byName = new Map(manuals.map((m) => [m.name, m]));
  const debut = f => history.records.get(f.name).launch.date.slice(0, 7);
  function newer(f) {
    const m = byName.get(f.name);
    return figures.some((o) => {
      const other = byName.get(o.name);
      return m.design && other.design === m.design && debut(other) > debut(m);
    });
  }
  function older(f) {
    const [y, month] = debut(f).split("-").map(Number);
    const [year, now] = info.checked.split("-").map(Number);
    return (year - y) * 12 + now - month >= 60;
  }
  function factor(label, groups) {
    return `<div><h3>${label}</h3><dl>${groups.map(([text, filter]) => {
      const stats = R.quoteStats(figures.filter(filter), "bid");
      return `<div><dt>${text} <small>(${stats?.count || 0})</small></dt><dd>${stats ? R.signed(stats.median) : "—"}</dd></div>`;
    }).join("")}</dl></div>`;
  }
  const comparisons = [
    factor("Original distribution", [["Retail", (f) => channels.shop.includes(f.name)], ["Web exclusive", (f) => channels.web.includes(f.name)], ["Event or store debut", (f) => channels.event.includes(f.name)]]),
    factor("Same design", [["Later release exists", newer], ["No later release", (f) => !newer(f)]]),
    factor("Time since release", [["Under 5 years", (f) => !older(f)], ["5 years or more", older]])
  ].join("");

  // One order, landed in each country. Rates on price plus shipping.
  const example = manuals.find((m) => m.name === "Hi-ν Gundam");
  const cheapest = Math.min(...example.prices.offers.filter((o) => o.currency === "USD" && o.condition === "new").map((o) => o.amount));
  const before = cheapest + SHIPPING;
  const landed = COUNTRIES.map((c) => ({ ...c, total: R.importTotal(cheapest, SHIPPING, c) }));
  const most = Math.max(...landed.map((c) => c.total));
  const width = (n) => (n / most * 100).toFixed(1) + "%";

  const title = "Metal Build price insights: resale, shipping and import tax | Mechenable";
  const description = "Track Metal Build auction results and buyback offers over time. Compare price changes by series and test resale scenarios with fees, shipping and import costs.";
  const url = SITE + "insights/";
  const thumb = (m) => esc("../" + (m === example ? R.thumbUrl(m.image) : m.image));
  const rows = (list) => list.map((r) => `            <tr><th scope="row"><span class="with-pic"><img src="${thumb(r.m)}" alt="" width="400" height="300" loading="lazy" decoding="async">${link(r.m)}</span></th><td>${R.signed(r.ratio)}</td></tr>`).join("\n");

  const body = `    <section class="tab-panel is-active" data-panel="insights">
      <div class="hero hero-slim has-pic">
        <img class="hero-pic" src="../assets/images/home/metal-build.webp" alt="" width="1200" height="995" decoding="async">
        <div class="container hero-inner">
          ${crumbs("Insights")}
          <h1 class="slash-title">Price insights</h1>
        </div>
      </div>

      <div class="section container insights">
        <nav class="insight-nav" aria-label="Price insights">
          <a href="#history">Price history</a>
          <a href="#sales" class="needs-js">Sold prices</a>
          <a href="#calculator" class="needs-js">Resale calculator</a>
          <a href="#by-series">Vs. list price</a>
          <a href="#drivers">Speculation</a>
          <a href="#prices">Top premiums</a>
          <a href="#tax">Import costs</a>
        </nav>
        <dl class="insight-figures">
          <div class="is-note"><dt class="sr-only">Price comparison</dt><dd>Median vs. Japanese list price<br><time datetime="${info.checked}">${R.dayLabel(info.checked)}</time></dd></div>
          ${[[fresh, "New asking price"], [used, "Used asking price"], [buyback, "Shop buyback"]].map(([stats, label]) =>
            `<div><dt>${R.signed(stats.median)}</dt><dd>${label}<span>${stats.count} figures</span></dd></div>`).join("")}
        </dl>

        ${history.insights()}

        <section id="calculator" class="needs-js">
          <div class="insight-heading">
            <div>
              <h2>Resale calculator</h2>
              <p>Try a resale price and see what you’d keep after costs. Auction estimates use ${history.recentLabel} winning bids.</p>
            </div>
            ${currencySelect}
          </div>
          <form class="outlook" id="outlook" data-model="${esc(JSON.stringify({ model, figures, series, initial: initial.name }))}">
            <div class="outlook-form">
              <div class="outlook-pick">
                <a data-release-link href="../metal-build/${R.slug(initial.name)}/"><img data-pic src="../${esc(initial.image)}" alt="${esc(initial.name)}" width="400" height="300" decoding="async"></a>
                <div>
                  <label>Series / universe<select class="select" name="series" autocomplete="off">
${seriesOrder.map((key) => `                    <option value="${esc(key)}"${key === initial.series ? " selected" : ""}>${esc(series[key].name)}</option>`).join("\n")}
                  </select></label>
                  <label>Release<select class="select" name="release" autocomplete="off"></select></label>
                </div>
              </div>
              <div class="outlook-row">
                <div>
                  <label>You pay (JP¥)<input class="select" type="number" name="pay" required min="1" max="999999999" inputmode="numeric" autocomplete="off"></label>
                  <div class="pay-presets"><button type="button" data-pay="launch">Launch</button><button type="button" data-pay="list">List</button><button type="button" data-pay="fresh">New ask</button><button type="button" data-pay="used">Used ask</button></div>
                </div>
                <div>
                  <label>Resale price (JP¥)<input class="select" type="number" name="sale" required min="1" max="999999999" inputmode="numeric" autocomplete="off"></label>
                  <div class="pay-presets"><button type="button" data-sale="sold">Auction median</button><button type="button" data-sale="mercari" hidden></button><button type="button" data-sale="list">List</button><button type="button" data-sale="fresh">New ask</button><button type="button" data-sale="used">Used ask</button></div>
                </div>
              </div>
              <div class="scenario-slider">
                <label for="premium">Resale vs. list price <strong data-premium></strong></label>
                <input type="range" name="premium" id="premium" min="-90" max="250" step="1" autocomplete="off">
                <p data-benchmark></p>
                <div class="series-presets">
                  <button type="button" data-sale="peers" hidden></button>
                  <button type="button" data-sale="seriesSold" hidden></button>
                  <button type="button" data-sale="seriesNew" hidden></button>
                  <button type="button" data-sale="seriesUsed" hidden></button>
                </div>
                <details class="peer-info" hidden>
                  <summary>How the series estimate works</summary>
                  <p data-peer-method></p>
                  <p data-peer-check></p>
                  <ul></ul>
                </details>
                <p data-preview></p>
              </div>
              <div class="outlook-row">
                <label>Selling fee (%)<input class="select" type="number" name="fee" required min="0" max="99" step="0.01" value="10" inputmode="decimal" autocomplete="off"></label>
                <label>Other selling costs (JP¥)<input class="select" name="expenses" type="number" min="0" max="999999999" value="0" required inputmode="numeric" autocomplete="off"></label>
              </div>
              <div class="outlook-row">
                <label>Import tax example<select class="select" name="to" autocomplete="off">
                  <option value="">No tax added</option>
${COUNTRIES.map((c) => `                  <option>${c.name}</option>`).join("\n")}
                </select></label>
                <label>Shipping to you (JP¥)<input class="select" name="shipping" type="number" required min="0" max="999999999" value="0" inputmode="numeric" autocomplete="off"></label>
              </div>
              <div class="outlook-foot"><span>10% is an example fee. <a href="#tax">Import assumptions</a></span><button type="button" class="text-btn" data-reset>Reset</button></div>
            </div>
            <div class="outlook-result" data-result aria-live="polite" aria-atomic="true"></div>
          </form>
          <details class="outlook-steps">
            <summary>Compare gains and losses at different resale prices</summary>
            <p class="insight-caption" data-scenario-caption></p>
            <table>
              <thead><tr><th scope="col">Vs. list</th><th scope="col">Sale price</th><th scope="col">Net gain or loss</th><th scope="col">Return on cost</th></tr></thead>
              <tbody id="scenario-rows"></tbody>
            </table>
          </details>
        </section>

        <section id="by-series">
          <div class="insight-heading">
            <div>
              <h2>Series vs. list price</h2>
              <p>Compare current Japanese list prices with shop quotes from ${R.dayLabel(info.checked)} or median winning bids from ${history.recentLabel}. <a href="#history">Compare launch prices</a> for the original figures.</p>
            </div>
            <div class="series-tools needs-js">
              <select class="select select-sm" id="quote-kind" aria-label="Price comparison">
                <option value="fresh">New asking prices</option><option value="sold">Winning bids</option><option value="used">Used asking prices</option><option value="bid">Shop buybacks</option>
              </select>
              <select class="select select-sm" id="series-sort" aria-label="Sort series">
                <option value="desc">Highest change</option><option value="asc">Lowest change</option><option value="count">Most quotes</option><option value="name">Series A–Z</option>
              </select>
            </div>
          </div>
          <div class="series-table">
            <table>
              <caption class="sr-only" id="series-caption">New asking prices compared with list price by series</caption>
              <thead><tr><th scope="col">Series</th><th scope="col">Figures</th><th scope="col">Median %</th><th scope="col">Median JP¥</th><th scope="col">Observed range</th></tr></thead>
              <tbody id="series-rows">${R.seriesRowsHtml(series, "fresh", "desc", "../")}</tbody>
            </table>
          </div>
          <p class="insight-caption">The range shows the smallest and largest differences from list. Yen and percentage differences have separate medians. Each figure needs three auctions to enter the winning bid comparison.</p>
        </section>

        <section id="drivers">
          <div class="insight-heading"><div>
            <h2>What collectors speculate on</h2>
            <p>Collectors may bet on limited supply, a long wait for a reissue or demand for an older design. Compare median shop buyback quotes against list price across ${buyback.count} figures.</p>
          </div></div>
          <div class="drivers">${comparisons}</div>
          <p class="insight-caption">Counts in parentheses show how many figures had a quote. Groups overlap. These differences can also reflect which designs were released.</p>
        </section>

        <section id="prices">
          <div class="insight-pair">
            <div>
              <h2>Highest new premiums</h2>
              <table><tbody>
${rows(byRatio.slice(0, 5))}
              </tbody></table>
            </div>
            <div>
              <h2>Closest to list, new</h2>
              <table><tbody>
${rows([...byRatio].sort((a, b) => Math.abs(a.ratio) - Math.abs(b.ratio)).slice(0, 5))}
              </tbody></table>
            </div>
          </div>
        </section>

        <section id="tax">
          <h2>Import cost examples</h2>
          <p class="insight-caption">Illustrative rates from ${R.dayLabel(TAX_READ)}, with US$${SHIPPING} shipping. Check local rules and courier fees before ordering.</p>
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
            <li>Winning bids come from a sample of closed Yahoo! Japan auctions for new, unused or unopened items. Prices exclude separate shipping charges. An auction result does not confirm payment or delivery. Each release page lists dates and sources.</li>
            <li>Earlier results include <a href="https://kougaction.xii.jp/items/about/">Kougaction’s high-price archive</a> and <a href="https://auc.yamato-gp.net/top.php">Toys King’s sales archive</a>. These samples are selective. They appear in price histories only, with the original bid count. Shipping and condition may be unknown.</li>
            <li>eBay sales use the displayed sold price in the original currency, excluding separate shipping. Hidden accepted offers are excluded. Mercari Japan prices include delivery and have no verified sale date. The optional Mercari preset uses at least three new or unused sold items. Neither source enters the timed Yahoo! Japan estimates.</li>
            <li>Launch prices use the first Japanese release of each edition. Reissue prices and tax changes can affect the current catalog list. Archived buybacks are separate snapshots from different shops. Each figure contributes one percentage change. Netoff histories follow one listing per release, even when other printings have different quotes.</li>
            <li>Shop quotes come from ${R.dayLabel(info.checked)}. The snapshot uses JP¥${info.jpyPerUsd} per US dollar. Converted display amounts use the site’s exchange rates.</li>
            <li>Only released figures with list prices count. Option sets, preorders and listings with unknown condition are excluded. Each figure contributes its lowest new or used ask and highest buyback offer where available.</li>
            <li>The purchase price starts at the catalog list price. Select Launch to use the original price when it differs. Resale starts at the median of three or more recent winning bids. Where that’s missing, it uses the series estimate within the sample’s release years, then the lowest used ask or list price.</li>
            <li>The series estimate uses the typical ratio of winning bids to Netoff buybacks for at least three other figures in the same series and quarter. The other presets apply median differences to today’s list price. Past results can’t predict future sales.</li>
            <li>Break-even covers purchase, shipping, estimated tax and other selling costs after the percentage selling fee. Fees and break-even round up to whole yen. Annualized rates describe the change between two prices. Years without records stay blank.</li>
            <li>Import examples apply any modeled duty to price plus shipping, then VAT to that total including duty. The examples use the upper duty rate for the UK and France.</li>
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
// Edit the English and furigana VTTs on the continuous timeline. Derive
// every other download from those two sources, including both split clocks.
const stageFiles = new Map();
let stageContent = "";
function stageDownloads(stem, english, readings, split = false) {
  const japanese = parseStageCues(toVtt(readings, { readings: true }));
  if (split) {
    stageFiles.set(stem + ".en.vtt", toVtt(english));
    stageFiles.set(stem + ".ja-ruby.vtt", toVtt(readings, { readings: true }));
  }
  stageFiles.set(stem + ".en.srt", toSrt(english));
  stageFiles.set(stem + ".ja.srt", toSrt(japanese));
  stageFiles.set(stem + ".ja.vtt", toVtt(japanese));
}
for (const { id, bundled, splitAt } of productions) {
  if (!bundled) continue;
  const stem = "stage/subtitles/hunter-" + id;
  const en = read(stem + ".en.vtt"), ja = read(stem + ".ja-ruby.vtt");
  stageContent += en + ja;
  const english = parseStageCues(en), readings = parseStageCues(ja, { readings: true });
  pairTracks(english, readings);
  stageDownloads(stem, english, readings);
  if (!splitAt) continue;
  if (english.some(row => row.start < splitAt && row.end > splitAt)) throw new Error("Cue crosses the " + id + " cut");
  const first = rows => rows.filter(row => row.end <= splitAt);
  const second = rows => rows.filter(row => row.start >= splitAt).map(({start, end, line}) =>
    ({ start: start - splitAt, end: end - splitAt, line }));
  stageDownloads(stem + "-part-1", first(english), first(readings), true);
  stageDownloads(stem + "-part-2", second(english), second(readings), true);
}

// The lock file remembers a hash of each page and the day that hash first
// appeared. A page whose content is unchanged keeps its date, which is what
// makes a rebuild on another day produce the same files.
const outputs = new Map([
  ["metal-build/index.html", metalBuild()],
  ["compare/index.html", comparison()],
  ["history/index.html", historyPage()],
  ["revealed-chronicle/index.html", chroniclePage()],
  ...chronicle.files,
  ...stageFiles,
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
  { loc: "compare/", content: outputs.get("compare/index.html"), priority: "0.8" },
  { loc: "history/", content: outputs.get("history/index.html"), priority: "0.8" },
  { loc: "revealed-chronicle/", content: outputs.get("revealed-chronicle/index.html"), priority: "0.7" },
  { loc: "stage/", content: read("stage/index.html") + read("stage/clips.mjs") + read("stage/productions.mjs") + stageContent, priority: "0.6" },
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
