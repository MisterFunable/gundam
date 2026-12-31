// Checks the catalog files against each other and against the files on disk.
// Run with: make check
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const sandbox = { window: {} };
for (const file of ["js/manuals-data.js", "js/mechs-data.js", "js/prices-data.js", "js/alternatives-data.js", "js/brands-data.js"]) {
  vm.runInNewContext(fs.readFileSync(path.join(root, file), "utf8"), sandbox);
}
const { MANUALS, MANUAL_DESIGNS, MANUAL_SOURCES, ALTERNATIVES, ALT_CATEGORIES, MANUAL_ALT_LINKS, BRANDS, PRICES, PRICE_CHECK, MECHS, SET_CONTENTS } = sandbox.window;

const problems = [];
const report = (name, text) => problems.push(`${name}: ${text}`);

function checkFile(name, file) {
  if (!fs.existsSync(path.join(root, file))) report(name, `missing file ${file}`);
}
function checkImage(name, image, sizes) {
  if (/^https?:/i.test(image)) return report(name, `image must be a local file: ${image}`);
  checkFile(name, image);
  for (const size of sizes) {
    checkFile(name, image.replace(/\/([^/]+)\.(png|jpe?g)$/i, `/${size}/$1.webp`));
  }
}
function checkLink(name, url, localAllowed) {
  if (/^https:\/\//.test(url)) return;
  if (localAllowed && !/^[a-z]+:/i.test(url)) return checkFile(name, url.replace(/^\//, ""));
  report(name, `link must start with https:// (${url})`);
}
function checkUnique(list) {
  const seen = new Set();
  for (const { name } of list) {
    if (seen.has(name)) report(name, "name is used twice");
    seen.add(name);
  }
  return seen;
}

const manualNames = checkUnique(MANUALS);
const manualPdfs = new Set();
const mfcItems = new Set();
// MFC lists these editions as separate releases under a single item.
// Keep the exceptions narrow so an accidental copy still fails the build.
const sharedMfcItems = new Map([
  [978198, ["Aile Striker", "Aile Striker (Metal Build 10th Ver.)", "Aile Striker (Store Limited Edition)"]],
  [856898, ["Launcher Striker", "Launcher Striker (Metal Build 10th Ver.)", "Launcher Striker (Store Limited Edition)"]],
  [856897, ["Sword Striker", "Sword Striker (Metal Build 10th Ver.)", "Sword Striker (Store Limited Edition)"]],
  [1703433, ["Kämpfer", "Kämpfer (Metal Build Expo)"]]
]);
const partNames = checkUnique(ALTERNATIVES);
const categories = new Set(ALT_CATEGORIES.map((c) => c.key));

for (const m of MANUALS) {
  for (const field of ["series", "type", "release"]) {
    if (!m[field]) report(m.name, `no ${field}`);
  }
  if (m.image) checkImage(m.name, m.image, /\.png$/i.test(m.image) ? ["thumbs", "large"] : ["thumbs"]);
  if (m.pdf) {
    checkLink(m.name, m.pdf, true);
    if (manualPdfs.has(m.pdf)) report(m.name, "duplicate PDF, use a related manual for other editions");
    manualPdfs.add(m.pdf);
  }
  if ([m.pdf, m.manualPhotos, m.guide].filter(Boolean).length > 1) report(m.name, "choose one type of manual or guide");
  if (m.manualPhotos) {
    const { pages, source, credit, cover } = m.manualPhotos;
    if (!credit || (cover && !cover.credit)) report(m.name, "missing manual photo credit");
    checkLink(m.name, source);
    if (cover) {
      checkLink(m.name, cover.source);
      checkLink(m.name, cover.url);
    }
    if (!Array.isArray(pages) || pages.length < 2) report(m.name, "manual photos need at least two instruction images");
    const labels = new Set(), images = new Set();
    for (const { label, url } of Array.isArray(pages) ? pages : []) {
      checkLink(m.name, url);
      if (!label?.trim() || labels.has(label)) report(m.name, "missing or duplicate manual page label");
      if (images.has(url) || url === cover?.url) report(m.name, "duplicate manual photo");
      labels.add(label);
      images.add(url);
    }
  }
  if (m.guide) {
    const { note, manuals, url, source } = m.guide;
    if (!note || (!manuals && !url)) report(m.name, "guide needs a note and related manuals or a review");
    if (manuals) {
      if (!manuals.length) report(m.name, "no related manuals");
      for (const name of manuals) {
        if (!MANUALS.some(item => item.name === name && item.pdf)) report(m.name, `no related PDF for ${name}`);
      }
    }
    if (url || source) {
      if (!source) report(m.name, "missing review credit");
      checkLink(m.name, url);
    }
  }
  if (m.product) checkLink(m.name, m.product);
  if (m.forFigure && !MANUALS.some(f => f.name === m.forFigure && f.type === "Mech" && f.series === m.series)) report(m.name, "unknown base figure");
  if (m.mfc !== undefined) {
    const shared = sharedMfcItems.get(m.mfc);
    if (!Number.isSafeInteger(m.mfc) || m.mfc < 1 || (shared ? !shared.includes(m.name) : mfcItems.has(m.mfc))) {
      report(m.name, "invalid or duplicate MyFigureCollection item ID");
    }
    mfcItems.add(m.mfc);
  }
  if (!/^\d{4}-\d{2}(-\d{2})?$/.test(m.release)) report(m.name, `release is not YYYY-MM or YYYY-MM-DD (${m.release})`);
}
const kinds = ["Anime", "Manga", "Novel", "Original design", "Live action", "Software"];
const usedDesigns = new Set(MANUALS.map((m) => m.design));
for (const m of MANUALS) if (!Object.hasOwn(MANUAL_DESIGNS, m.design)) report(m.name, `unknown design ${m.design}`);
for (const [key, d] of Object.entries(MANUAL_DESIGNS)) {
  const name = `design ${key}`;
  if (!usedDesigns.has(key)) report(name, "no release uses it");
  if (!kinds.includes(d.kind)) report(name, `unknown kind ${d.kind}`);
  if (![true, false, null].includes(d.inAnime)) report(name, "inAnime must be true, false or null");
  if (!d.from || !d.about) report(name, "needs from and about");
  if (!d.logo || !d.logo.image) report(name, "missing origin logo");
  else checkFile(name, d.logo.image);
  if (!d.links || !d.links.length) report(name, "no source links");
  for (const l of d.links || []) checkLink(name, l.url);
}
for (const key of Object.keys(MECHS)) if (!Object.hasOwn(MANUAL_DESIGNS, key)) report("MECHS", `unknown design ${key}`);
for (const key of Object.keys(MANUAL_DESIGNS)) if (!MECHS[key] || !MECHS[key].intro) report("MECHS", `no intro for ${key}`);
for (const name of Object.keys(SET_CONTENTS)) if (!manualNames.has(name)) report("SET_CONTENTS", `unknown release ${name}`);
for (const m of MANUALS) {
  const set = SET_CONTENTS[m.name], mech = MECHS[m.design];
  if (!set) { report(m.name, "no entry in SET_CONTENTS"); continue; }
  if (set.url) checkLink(m.name, set.url);
  if (!mech || set.table === false) continue;
  const weapons = typeof mech.weapons === "string" ? (MECHS[mech.weapons] || {}).weapons || [] : mech.weapons;
  if (!["page", "manual", "photos"].includes(set.from)) report(m.name, `unknown contents source ${set.from}`);
  if (set.from === "manual" ? !m.pdf && !m.manualPhotos : !m.product) report(m.name, `contents come from the ${set.from}, but there is no link to it`);
  for (const w of [...(set.has || []), ...(set.parts || []), ...(set.unsure || [])]) if (!weapons.includes(w)) report(m.name, `weapon not listed for ${m.design}: ${w}`);
  for (const [mode, part] of Object.entries(set.modes || {})) {
    if (!(set.has || []).includes(part)) report(m.name, `${mode} requires an unlisted part: ${part}`);
  }
  for (const [w, sold] of Object.entries(set.separate || {})) {
    if (!weapons.includes(w)) report(m.name, `weapon not listed for ${m.design}: ${w}`);
    const other = SET_CONTENTS[sold];
    if (!manualNames.has(sold) || !other) report(m.name, `${w}: unknown release ${sold}`);
    else if (![...(other.has || []), ...(other.also || []), ...Object.keys(other.modes || {})].includes(w)) report(m.name, `${sold} does not list ${w}`);
  }
  if (!weapons.length && !(set.also || []).length) report(m.name, "nothing to put in the weapons table");
}
const isAmount = (n) => typeof n === "number" && n > 0;
if (!/^\d{4}-\d{2}-\d{2}$/.test(PRICE_CHECK.checked) || !isAmount(PRICE_CHECK.jpyPerUsd)) report("PRICE_CHECK", "needs checked (YYYY-MM-DD) and jpyPerUsd");
for (const [name, p] of Object.entries(PRICES)) {
  if (!manualNames.has(name)) report("PRICES", `unknown release ${name}`);
  for (const o of p.offers || []) {
    if (!PRICE_CHECK.shops[o.shop]) report(name, `unknown shop ${o.shop}`);
    if (!["new", "used", "preorder", ""].includes(o.condition)) report(name, `unknown condition ${o.condition}`);
    if (!["USD", "JPY"].includes(o.currency) || !isAmount(o.amount) || !o.page) report(name, "an offer needs amount, currency (USD or JPY) and page");
  }
  for (const b of p.buyback || []) if (!isAmount(b.amount) || !b.page) report(name, "a buyback price needs amount and page");
}
for (const s of MANUAL_SOURCES) checkLink(s.label, s.url);
for (const a of ALTERNATIVES) {
  if (!categories.has(a.category)) report(a.name, `unknown category ${a.category}`);
  if (a.url) checkLink(a.name, a.url);
  if (a.madeFor !== "metal-build" && a.madeFor !== "kit") report(a.name, `madeFor must be metal-build or kit (${a.madeFor})`);
  if (!a.figures || !a.figures.length) report(a.name, "no figures");
  if (a.sourceUrl) checkLink(a.name, a.sourceUrl);
  for (const image of new Set([a.image, ...(a.gallery || [])].filter(Boolean))) checkImage(a.name, image, ["thumbs"]);
  for (const name of a.compatibleWith || []) if (!manualNames.has(name)) report(a.name, `unknown manual ${name}`);
}
for (const [manual, parts] of Object.entries(MANUAL_ALT_LINKS)) {
  if (!manualNames.has(manual)) report("MANUAL_ALT_LINKS", `unknown manual ${manual}`);
  for (const part of parts) if (!partNames.has(part)) report("MANUAL_ALT_LINKS", `unknown part ${part}`);
}

for (const b of BRANDS) if (b.site) checkLink(b.name, b.site);
const noImage = MANUALS.filter((m) => !m.image).map((m) => m.name);
if (noImage.length) console.log(`  note no image yet: ${noImage.join(", ")}`);

if (problems.length) {
  problems.forEach((p) => console.error(`  FAIL ${p}`));
  process.exit(1);
}
console.log(`  ok   ${MANUALS.length} releases, ${manualPdfs.size} PDFs, ${MANUALS.filter(m => m.manualPhotos).length} photographed manuals, ${ALTERNATIVES.length} parts`);
const linked = MANUALS.filter(m => m.mfc).length;
console.log(`  ok   MyFigureCollection links on ${linked}/${MANUALS.length} releases, ${mfcItems.size} distinct entries`);
