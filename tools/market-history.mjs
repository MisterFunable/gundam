// Build-time only. Each row refers to one edition. Buybacks are dated Netoff
// offers in yen. Auctions are [closing day, winning bid, auction ID, optional exclusion].
import { readFileSync } from "node:fs";
const load = name => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"));
const month = date => Number(date.slice(0,4)) * 12 + Number(date.slice(5,7));

// Month precision works for both retail release days and preorder shipping months.
// This is the equivalent compound rate between endpoints, never a forecast.
export function annualized(from, to, months) {
  return months >= 12 && from > 0 && to > 0 ? (to / from) ** (12 / months) - 1 : null;
}

// Netoff publishes more points near the end of the chart. Weight months equally.
export function shopReference(bids, {start, end}) {
  const months = new Map();
  let n = 0;
  for (const [date, price] of bids) {
    if (date < start || date > end) continue;
    const key = date.slice(0,7);
    if (!months.has(key)) months.set(key, []);
    months.get(key).push(price);
    n++;
  }
  return n >= 3 && months.size >= 2 ? median([...months.values()].map(median)) : null;
}

// Estimate a contemporary auction from this edition's own buyback history.
// Exclude its own sales even when displaying the estimate next to a known price.
export function peerStats(target, records, R) {
  if (!target.reference || R.isOptionSet(target.m)) return null;
  const peers = records.filter(r => r.m.series === target.m.series && r.m.name !== target.m.name &&
    !R.isOptionSet(r.m) && r.recent.price && r.reference);
  if (peers.length < 3) return null;
  const ratio = median(peers.map(r => r.recent.price / r.reference));
  const years = peers.map(r => +r.launch.date.slice(0,4));
  return { reference: target.reference, ratio, price: Math.round(target.reference * ratio),
    first: Math.min(...years), last: Math.max(...years), names: peers.map(r => r.m.name) };
}

export function median(numbers) {
  if (!numbers.length) return null;
  const n = numbers.slice().sort((a, b) => a - b);
  return (n[Math.floor((n.length - 1) / 2)] + n[Math.floor(n.length / 2)]) / 2;
}

function eligiblePrices(auctions, start, end) {
  return auctions.filter(([date,,, exclusion]) => !exclusion && date >= start && date <= end).map(([, price]) => price);
}

export function sample(auctions, start, end) {
  const amounts = eligiblePrices(auctions, start, end);
  return { n: amounts.length, price: amounts.length >= 3 ? median(amounts) : null };
}

// Each figure gets one vote, even if one edition trades much more frequently.
// Only matched pairs enter a change calculation. Compare like with like.
export function pairedStats(rows) {
  const pairs = rows.filter(r => r.from > 0 && r.to > 0);
  const change = median(pairs.map(r => r.to / r.from - 1));
  return { count: pairs.length, change, yen: median(pairs.map(r => r.to - r.from)), pairs };
}

export function marketHistory(manuals, seriesNames, R, data = {
  ...load("./price-history.json"), ...load("./price-archive.json"), ...load("./marketplace-sales.json"),
  ...load("./auction-archive.json")
}) {
  const { dates, buybacks, auctions, periods, launches = {}, offers = [], ebay = {}, mercari = {} } = data;
  const { archivedAuctions = {} } = data;
  const ids = new Set();
  const names = new Map(manuals.map(m => [m.name, m]));
  const esc = R.escapeHtml;
  const money = n => R.formatMoney(Math.round(n), "JPY");
  const delta = n => (n > 0 ? "+" : n < 0 ? "−" : "") + money(Math.abs(n));
  const day = R.dayLabel;
  const color = n => n > 0 ? "is-up" : n < 0 ? "is-down" : "";
  const title = k => esc(seriesNames[k] || k);
  const dateOK = d => Number.isFinite(Date.parse(d)) && /^\d{4}-\d{2}-\d{2}$/.test(d) && new Date(d).toISOString().slice(0, 10) === d;
  const priceOK = p => Number.isSafeInteger(p) && p > 0;
  const end = dates[dates.length - 1];
  const [first, second] = periods;
  if (!dates.length || dates.some((d,i) => !dateOK(d) || i && d <= dates[i-1]) ||
      ![first.start,first.end,second.start,second.end].every(dateOK) ||
      !(first.start < first.end && first.end < second.start && second.start < second.end && second.end <= end)) {
    throw Error("Invalid price history dates");
  }
  const validURL = url => typeof url === "string" && /^https:\/\/[^/]+\//.test(url);
  const issueDateOK = d => typeof d === "string" && dateOK(d.length === 7 ? d + "-01" : d);
  const launchFor = m => ({ date: m.release, yen: m.msrp, url: m.product, ...launches[m.name] });
  for (const [name, entry] of Object.entries(launches)) {
    const m = names.get(name);
    if (!m || !priceOK(entry.yen) || !validURL(entry.url) || (entry.date !== undefined &&
      (!issueDateOK(entry.date) || entry.date > m.release))) {
      throw Error("Invalid launch record for " + name);
    }
    let previous = entry.date || m.release;
    for (const issue of entry.reissues || []) {
      if (!issueDateOK(issue.date) || issue.date <= previous || issue.date > end ||
          !validURL(issue.url) || !priceOK(issue.yen)) throw Error("Invalid reissue for " + name);
      previous = issue.date;
    }
  }
  const archive = new Map();
  for (const {date, shop, url, condition, prices} of offers) {
    if (!dateOK(date) || date > end || !shop || !condition || !validURL(url)) throw Error("Invalid archive source " + shop);
    for (const [name, yen] of Object.entries(prices)) {
      const m = names.get(name), rows = archive.get(name) || [];
      if (!m || !priceOK(yen) || date < launchFor(m).date || rows.some(([d,,o]) => d === date && o.shop === shop)) {
        throw Error("Invalid or duplicate archived offer for " + name + " at " + shop);
      }
      rows.push([date, yen, {shop, url, condition}]);
      archive.set(name, rows);
    }
  }
  // eBay shows a sold day and original currency. Mercari Japan shows a
  // shipped order and shipping-inclusive total, but no reliable sale date.
  // Neither feeds the timed, yen-only Yahoo Japan comparisons.
  const listings = new Set();
  for (const [market, byName] of Object.entries({ ebay, mercari })) {
    for (const [name, sales] of Object.entries(byName)) {
      const m = names.get(name);
      if (!m || launchFor(m).date > end) throw Error("Unknown or upcoming release in " + market + ": " + name);
      for (const sale of sales) {
        const {id, date, amount, currency, condition} = sale;
        const ok = market === "ebay"
          ? /^\d{12}$/.test(id) && dateOK(date) && date >= launchFor(m).date && date <= end &&
            ["USD","CAD"].includes(currency) && ["new","used"].includes(condition) &&
            Number.isFinite(amount) && amount > 0 && Number(amount.toFixed(2)) === amount
          : /^m\d{11}$/.test(id) && priceOK(sale.yen) && date === undefined;
        if (!ok || typeof id !== "string" || listings.has(id)) throw Error("Invalid or duplicate " + market + " sale " + id);
        listings.add(id);
      }
    }
  }
  for (const name of new Set([...Object.keys(buybacks), ...Object.keys(auctions)])) {
    const m = names.get(name);
    if (!m) throw Error("Unknown release in price history: " + name);
    const b = buybacks[name];
    if (b && (!m.prices?.buyback?.some(q => q.page === b.page) || b.yen.length !== dates.length ||
      b.yen.some((price,i) => price !== null && (!priceOK(price) || dates[i] < launchFor(m).date)))) {
      throw Error("Invalid buyback history for " + name);
    }
    for (const [d, price, id, exclusion] of auctions[name] || []) {
      if (!dateOK(d) || d < launchFor(m).date || d > end || !priceOK(price) || !/^[a-z]?\d{9,11}$/.test(id) || ids.has(id) ||
          ![undefined, "like-new", "used", "wear", "reference"].includes(exclusion)) {
        throw Error("Invalid or duplicate auction " + id + " for " + name);
      }
      ids.add(id);
    }
  }
  // Archived bids can come from high-price lists or a single seller. Keep
  // the exclusions even if a future comparison period covers these dates.
  const oldBids = new Map(), signatures = new Set();
  const conditionLabels = { new: "New or unopened", good: "Listed in good condition", used: "Used", asis: "As is", unknown: "Condition unknown" };
  for (const [name, entries] of Object.entries(archivedAuctions)) {
    const m = names.get(name);
    if (!m) throw Error("Unknown release in auction archive: " + name);
    oldBids.set(name, entries.map(({date, yen, bids, condition, url}) => {
      const koug = /^https:\/\/kougaction\.xii\.jp\/items\/show\/\d+\/(\d{4}-\d{2})(?:\/|\?[a-z0-9=&]+)$/.exec(url);
      const toy = /^https:\/\/(?:www\.)?auc\.yamato-gp\.net\/list\/detail\.php\?date=([\d-]+)&ids=(\d+)&pages=\d+$/.exec(url);
      const key = [name,date,yen,bids].join("/");
      if (!dateOK(date) || date < launchFor(m).date || date > end || !priceOK(yen) || !priceOK(bids) ||
          !Object.hasOwn(conditionLabels,condition) || (koug ? koug[1] !== date.slice(0,7) : toy?.[1] !== date) ||
          signatures.has(key) || (toy && signatures.has(toy[2])) ||
          auctions[name]?.some(([d,price]) => date === d && yen === price)) {
        throw Error("Invalid or duplicate archived bid for " + name + " on " + date);
      }
      signatures.add(key);
      if (toy) signatures.add(toy[2]);
      const detail = bids + (bids === 1 ? " bid" : " bids") + " · " + conditionLabels[condition];
      return [date, yen, null, "archive", { url, market: koug ? "koug" : "toys", detail }];
    }));
  }
  const records = new Map(manuals.map(m => {
    const b = buybacks[m.name];
    const bids = b ? dates.flatMap((d,i) => b.yen[i] ? [[d,b.yen[i]]] : []) : [];
    const sales = [...(auctions[m.name] || []), ...(oldBids.get(m.name) || [])].sort((a,b) => a[0].localeCompare(b[0]));
    const early = sample(sales,first.start,first.end);
    const recent = sample(sales,second.start,second.end);
    const launch = launchFor(m);
    const archived = (archive.get(m.name) || []).sort((a,b) => a[0].localeCompare(b[0]));
    const months = recent.price ? median(sales.filter(([d,,,flag]) => !flag && d >= second.start && d <= second.end)
      .map(([d]) => month(d) - month(launch.date))) : null;
    const rate = annualized(launch.yen, recent.price, months);
    const reference = shopReference(bids, second);
    const jp = mercari[m.name] || [], international = ebay[m.name] || [];
    const mercariPrice = jp.length >= 3 ? median(jp.map(s => s.yen)) : null;
    return [m.name,{ m, page: b?.page, launch, archived, bids, sales, early, recent, rate, reference,
      ebay: international, mercari: jp, mercariPrice }];
  }));
  const items = [...records.values()];
  const index = items.filter(r => r.sales.length || r.bids.length || r.archived.length || r.ebay.length || r.mercari.length)
    .sort((a,b) => a.m.name.localeCompare(b.m.name,"en"));
  const auctionCount = items.reduce((n,r) => n + r.sales.length,0);
  const buybackCount = items.reduce((n,r) => n + r.bids.length + r.archived.length,0);
  const source = (href,label) => `<a href="${esc(href)}" rel="noopener noreferrer nofollow" target="_blank">${label} ↗</a>`;
  const internationalPrice = s => (s.currency === "CAD" ? "CA$" : "US$") + s.amount.toFixed(2);
  const excluded = { "like-new": "Used, like new", used: "Used, no obvious marks", wear: "Used, some wear", reference: "Unused, price-filtered sample" };
  const markets = {
    yahoo: ["Yahoo! Japan", "https://auctions.yahoo.co.jp/jp/auction/"],
    koug: ["Kougaction", ""],
    toys: ["Toys King", ""],
    ebay: ["eBay", "https://www.ebay.com/itm/"],
    mercari: ["Mercari Japan", "https://jp.mercari.com/item/"]
  };

  function priceRange(values) {
    const low = Math.min(...values), high = Math.max(...values);
    return money(low) + (high > low ? " – " + money(high) : "");
  }

  function firstArchiveNote(sales, launch) {
    const firstDay = sales.find(s => s[4])?.[0];
    if (!firstDay) return "";
    const amounts = sales.filter(s => s[4] && s[0] === firstDay).map(s => s[1]);
    const when = firstDay === launch.date ? "Launch day" :
      firstDay.startsWith(launch.date) ? "Launch month" : "First archived result";
    return `<p class="history-note first-bid"><strong>${when} · ${day(firstDay)}</strong> ${amounts.length} winning ${amounts.length === 1 ? "bid" : "bids"} · ${priceRange(amounts)}</p>`;
  }

  function mercariSummary({mercari, mercariPrice}) {
    if (!mercari.length) return "";
    const values = mercari.map(s => s.yen);
    const range = priceRange(values);
    return `<details class="history-details mercari-sales">
      <summary>Mercari Japan · ${values.length} ${values.length === 1 ? "sale" : "sales"} · ${mercariPrice ? money(mercariPrice) + " median" : range} · Undated</summary>
      <p class="history-note">New or unused items marked sold and shipped, including domestic delivery. Sale dates are unavailable.${mercariPrice ? " Range " + range + "." : ""}</p>
      <div class="market-links">${mercari.map(s => source(markets.mercari[1]+s.id,money(s.yen))).join("")}</div>
    </details>`;
  }

  const rateLabel = r => (r > 0 ? "+" : r < 0 ? "−" : "") + (Math.abs(r) * 100).toFixed(1) + "%/yr";

  function chart({ bids, sales, archived, launch }, range = "launch") {
    const recentOnly = range === "recent";
    const yearAgo = new Date(end);
    yearAgo.setUTCFullYear(yearAgo.getUTCFullYear() - 1);
    const cutoff = yearAgo.toISOString().slice(0,10);
    let reissues = (launch.reissues || []).map(r => [r.date,r.yen,r.label]);
    if (range !== "launch") {
      if (launch.date >= cutoff) return "";
      const anniversary = new Date(launch.date);
      anniversary.setUTCFullYear(anniversary.getUTCFullYear() + 1);
      const inRange = ([d]) => recentOnly ? d > cutoff : Date.parse(d) < anniversary.getTime();
      bids = bids.filter(inRange);
      sales = sales.filter(inRange);
      archived = archived.filter(inRange);
      reissues = reissues.filter(inRange);
      // The launch point can be paired with a dated dealer offer or second
      // shipment even when no comparable first-year auction survived.
    }
    const points = [...bids, ...sales, ...archived, ...reissues];
    if (!recentOnly && launch.yen) points.push([launch.date,launch.yen]);
    if (points.length < 2) return "";
    const times = points.map(([d]) => Date.parse(d));
    const min = Math.min(...times), max = Math.max(...times);
    if (min === max) return "";
    const top = Math.ceil(Math.max(...points.map(([,v]) => v), launch.yen || 0) / 2000) * 2000;
    const x = d => (100 * (Date.parse(d) - min) / (max - min)).toFixed(3);
    const y = v => (100 - 100 * v / top).toFixed(3);
    const tick = v => `<line class="plot-guide" x2="100%" y1="${y(v)}%" y2="${y(v)}%"/><text x="-9" y="${y(v)}%" dy=".35em" text-anchor="end">${money(v)}</text>`;
    // Only connect adjacent observations of the very same Netoff listing.
    const lines = [];
    for (const [d,v] of bids) {
      const i = dates.indexOf(d), prev = lines.at(-1)?.at(-1);
      if (!prev || prev[0] !== dates[i-1] || Date.parse(d) - Date.parse(prev[0]) > 31 * 86400000) lines.push([]);
      lines.at(-1).push([d,v]);
    }
    function dot([d,v], cls, label) {
      return `<circle class="plot-dot ${cls}" cx="${x(d)}%" cy="${y(v)}%" r="${cls === "is-buyback" ? 3 : 5}"><title>${R.releaseLabel(d)} · ${esc(label)} · ${money(v)}</title></circle>`;
    }
    const from = new Date(min).toISOString().slice(0,10), to = new Date(max).toISOString().slice(0,10);
    const span = month(to) - month(from);
    const years = [];
    for (let yr = +from.slice(0,4)+1; yr < +to.slice(0,4); yr++) {
      const pos = x(yr + "-01-01");
      if (pos > 13 && pos < 87 && (span < 72 || yr % Math.ceil(span/72) === 0)) {
        years.push(`<text class="plot-year" x="${pos}%" y="100%" dy="1.75em" text-anchor="middle">${yr}</text>`);
      }
    }
    return `<div class="history-plot" aria-hidden="true" data-range="${range}"${range === "launch" ? "" : " hidden"}>
        <svg width="100%" height="100%">
        ${tick(0)}${tick(top/2)}${tick(top)}
        ${launch.yen ? `<line class="plot-list" x2="100%" y1="${y(launch.yen)}%" y2="${y(launch.yen)}%"/>` : ""}
        <svg width="100%" height="100%" viewBox="0 0 100 100" preserveAspectRatio="none">${lines.filter(l => l.length > 1).map(line =>
          `<polyline vector-effect="non-scaling-stroke" points="${line.map(([d,v]) => x(d) + "," + y(v)).join(" ")}"/>`).join("")}</svg>
        ${!recentOnly && launch.yen ? dot([launch.date,launch.yen],"is-launch","Japanese launch price") : ""}
        ${reissues.map(p => dot(p,"is-reissue",p[2] || "Japanese reissue price")).join("")}
        ${archived.map(p => dot(p,"is-archive",p[2].shop + " buyback")).join("")}
        ${bids.map(p => dot(p,"is-buyback","Netoff buyback")).join("")}
        ${sales.map(p => p[4] ? dot(p,"is-oldbid",markets[p[4].market][0] + " · " + p[4].detail)
          : dot(p,"is-sale","Winning bid · " + (excluded[p[3]] || "New or unopened"))).join("")}
        ${years.join("")}
        </svg>
        <span class="plot-dates"><span>${recentOnly ? day(from) : R.releaseLabel(launch.date)}</span><span>${day(to)}</span></span>
      </div>`;
  }

  function release(m) {
    const rec = records.get(m.name);
    const { bids, sales, archived, launch, page, early, recent, rate } = rec;
    const start = bids[0], last = bids.at(-1);
    if (!bids.length && !sales.length && !archived.length && !rec.ebay.length && !rec.mercari.length) {
      return `<section class="release-section" id="history"><h2>Price history</h2><p class="history-note">${m.release > end ? "This release was still upcoming" : "No verified auction or buyback history was available"} on ${day(end)}.</p></section>`;
    }
    const issued = R.releaseLabel(launch.date);
    const metric = (label, amount, detail, base) => `<div><dt>${label}</dt><dd>${money(amount)}${base ? ` <strong class="${color(amount-base)}">${R.signed(amount/base-1)}</strong>` : ""}</dd><dd>${detail}</dd></div>`;
    const rows = [
      ...archived.map(([d,v,o]) => [d, v, source(o.url,esc(o.shop)) + `<small>Buyback · ${esc(o.condition)}</small>`]),
      ...sales.map(([d,v,id,flag,old]) => [d, v, old
        ? source(old.url, markets[old.market][0]) + `<small>${old.detail}</small>`
        : source(markets.yahoo[1] + id, excluded[flag] || "Winning bid")]),
      ...rec.ebay.map(s => [s.date, null, source(markets.ebay[1]+s.id, "eBay · " + s.condition), internationalPrice(s)]),
      ...bids.map(([d,v]) => [d, v, "Netoff buyback"])
    ];
    const firstRecord = rows.map(([d]) => d).sort()[0];
    for (const issue of launch.reissues || []) rows.push([issue.date, issue.yen, source(issue.url, esc(issue.label || "Reissue price"))]);
    rows.sort((a,b) => a[0].localeCompare(b[0]));
    if (launch.yen) rows.unshift([launch.date, launch.yen, source(launch.url, "Launch price")]);
    const direct = sales.filter(s => !s[4]);
    const note = !direct.length ? "" : direct.some(s => s[3])
      ? "Used and price-filtered Yahoo! Japan results are excluded from estimates."
      : "Yahoo! Japan bids cover new, unused or unopened items, excluding separate shipping.";
    const auction = recent.price ? recent : early.price ? early : null;
    const period = recent.price ? second : first;
    const since = launch.yen && auction ? delta(auction.price-launch.yen) + " vs. launch" : "";
    const recentChart = chart(rec,"recent");
    const firstChart = chart(rec,"first");
    const netoff = page && source("https://www.netoff.co.jp/moetaku/detail/" + page, "Netoff");
    const sources = [
      auction && period.label + " · " + auction.n + " comparable bids · " + priceRange(eligiblePrices(sales,period.start,period.end)) + ".",
      note,
      bids.length && "Buybacks show what " + netoff + (archived.length ? " and other shops" : "") + " offered to pay.",
      m.prices?.buyback?.length > 1 && "This chart tracks one listing. The catalog uses the highest offer across listings."
    ].filter(Boolean).join(" ");
    const notes = [
      sales.some(s => s[4]) && "Archived bids are for reference only." +
        (sales.some(s => s[4]?.market === "koug") ? " Kougaction selects high prices." : ""),
      firstRecord && month(firstRecord) - month(launch.date) > 3 && "First dated market record on " + day(firstRecord) + ".",
      early.price && recent.price && "Median bids changed " + R.signed(recent.price/early.price-1) + " from " +
        money(early.price) + " in " + first.label + " (" + early.n + " auctions).",
      !R.isOptionSet(m) && `<a class="needs-js" href="../../insights/?figure=${R.slug(m.name)}#calculator">Try in calculator →</a>`
    ].filter(Boolean).join(" ");
    const years = [...new Set(rows.map(([d]) => d.slice(0,4)))];
    const laterIssue = launch.reissues?.find(r => r.date === m.release);
    return `<section class="release-section" id="history">
      <div class="section-head"><h2>Price history</h2><a href="../../insights/#history">Compare series →</a></div>
      <div class="history-card">
        <dl class="history-metrics">
          ${launch.yen ? metric("Japanese launch price",launch.yen,issued + (launch.date !== m.release ? " · " + esc(laterIssue?.label || "Reissued") + " " + R.releaseLabel(m.release) : "")) : ""}
          ${auction ? metric("Median winning bid · " + period.label,auction.price,
            auction.n + " auctions · " + since + (rate !== null ? " · " + rateLabel(rate) : ""),launch.yen)
            : sales.length === 1 ? metric("Winning bid",sales[0][1],day(sales[0][0]) + " · " + (sales[0][4]?.detail || excluded[sales[0][3]] || "Single auction"))
            : sales.length ? `<div><dt>Winning bids</dt><dd>${sales.length} auctions</dd><dd>Too few comparable results for a median</dd></div>` : ""}
          ${last ? metric("Netoff buyback · " + day(last[0]),last[1],
            (launch.yen ? delta(last[1]-launch.yen) + " vs. launch" : "") +
            (bids.length > 1 ? " · " + R.signed(last[1]/start[1]-1) + " since " + day(start[0]) : ""),launch.yen) : ""}
        </dl>
        <div class="plot-toolbar">
          <div class="plot-key">
            ${launch.yen ? '<span class="key-list">Launch price</span>' : ""}
            ${launch.reissues?.length ? '<span class="key-reissue">Later issue</span>' : ""}
            ${archived.length ? '<span class="key-archive">Other shop offers</span>' : ""}
            ${bids.length ? '<span class="key-buyback">Netoff buyback</span>' : ""}
            ${direct.length ? '<span class="key-sale">Winning bid</span>' : ""}
            ${sales.some(s => s[4]) ? '<span class="key-oldbid">Archived bid</span>' : ""}
          </div>
          ${recentChart || firstChart ? `<div class="plot-range needs-js" role="group" aria-label="Chart range"><button type="button" aria-pressed="true" data-show="launch">Since launch</button>${firstChart ? '<button type="button" aria-pressed="false" data-show="first">First year</button>' : ""}${recentChart ? '<button type="button" aria-pressed="false" data-show="recent">Last 12 months</button>' : ""}</div>` : ""}
        </div>
        ${chart(rec)}${firstChart}${recentChart}
        ${firstArchiveNote(sales,launch)}
        ${notes ? `<p class="history-note">${notes}</p>` : ""}
        ${rec.ebay.map(s => `<p class="history-note">${source(markets.ebay[1]+s.id, "eBay · " + day(s.date) + " · " + internationalPrice(s) + " (" + s.condition + ")")}</p>`).join("")}
        <details class="history-details"><summary>Dates, prices and sources (${rows.length})</summary>
          <p class="history-note">${sources}</p>
          ${years.length > 1 ? `<select class="select select-sm needs-js" aria-label="Price history year"><option value="">All years</option>${years.map(yr => `<option>${yr}</option>`).join("")}</select>` : ""}
          <div class="history-scroll"><table><thead><tr><th>Date</th><th>Source</th><th>Price</th><th>Vs. launch</th></tr></thead>
          <tbody>${rows.map(([d,v,s,foreign],i) => `<tr data-year="${d.slice(0,4)}"><th scope="row">${R.releaseLabel(d)}</th><td>${s}</td><td>${foreign || money(v)}</td><td>${i && v && launch.yen ? R.signed(v/launch.yen-1) : "—"}</td></tr>`).join("")}</tbody></table></div>
        </details>
        ${mercariSummary(rec)}
      </div>
    </section>`.replace(/ +$/gm, "");
  }

  function comparison({ mode, fromLabel, toLabel, note, pair, annual = false, sold = false, launch = false }) {
    const groups = new Map();
    for (const r of items) {
      const {m} = r;
      if (R.isOptionSet(m)) continue;
      const [from,to] = pair(r);
      if (!from || !to) continue;
      if (!groups.has(m.series)) groups.set(m.series, []);
      groups.get(m.series).push({ ...r, from, to });
    }
    const stats = [...groups].map(([key, rows]) => ({ key, ...pairedStats(rows) })).sort((a,b) => b.count-a.count || b.change-a.change);
    const count = stats.reduce((a,s) => a + s.count,0);
    const salesCount = n => sold || mode === "mercari" ? ` <small>(${n})</small>` : "";
    const perYear = r => r == null ? "" : `<small class="year-rate">${rateLabel(r)}</small>`;
    return `<div data-period="${mode}">
        <p class="insight-caption">${note}</p>
        <div class="history-groups">
          <div class="group-labels"><span>${count} matched ${count === 1 ? "figure" : "figures"}</span><span>Median change</span><span>Median JP¥</span></div>
          ${stats.map(({key,count,change,yen,pairs}) => {
            const rates = pairs.map(r => r.rate).filter(rate => rate !== null);
            return `<details>
            <summary><span>${title(key)} <small>${count} ${count === 1 ? "figure" : "figures"}</small></span>
              <strong class="${color(change)}">${R.signed(change)}</strong><span>${delta(yen)}</span></summary>
            <div class="history-scroll">
              <table><thead><tr><th>Release</th><th>${fromLabel}</th><th>${toLabel}</th><th>Change</th></tr></thead><tbody>
              ${pairs.sort((a,b) => b.to/b.from - a.to/a.from).map(({m,from,to,early,recent,rate,launch: debut,mercari}) => `<tr>
                <th scope="row"><a href="../metal-build/${R.slug(m.name)}/#history">${esc(m.name)}</a>${launch ? ` <small>${R.releaseLabel(debut.date)}</small>` : ""}</th>
                <td>${money(from)}${launch ? "" : salesCount(early.n)}</td>
                <td>${money(to)}${salesCount(mode === "mercari" ? mercari.length : recent.n)}</td>
                <td class="${color(to-from)}">${R.signed(to/from-1)}${annual ? perYear(rate) : ""}</td>
              </tr>`).join("")}</tbody></table>
            </div>
            ${annual && rates.length >= 3 ? `<p class="group-rate">Median annualized change · ${rateLabel(median(rates))} across ${rates.length} figures at least a year old</p>` : ""}
          </details>`;
          }).join("")}
        </div>
        <p class="insight-caption">${annual ? "Annualized rates use the months from launch to the median auction month. Shown after 12 months, with at least three eligible figures for a series rate. " : ""}${sold ? "Auction counts appear in parentheses. " : mode === "mercari" ? "Sale counts appear in parentheses. " : ""}Small samples can vary widely.</p>
      </div>`;
  }

  function saleBrowser() {
    const records = index.map(r => ({
      name: r.m.name, series: seriesNames[r.m.series] || r.m.series,
      yahoo: r.sales, ebay: r.ebay, mercari: r.mercari
    }));
    const years = [...new Set(index.flatMap(r =>
      [...r.sales.map(([date]) => date.slice(0,4)), ...r.ebay.map(s => s.date.slice(0,4))]))].sort();
    const data = esc(JSON.stringify({records, markets, excluded, cutoff: first.start}));
    return `<details id="sales" class="history-card sale-browser needs-js" data-transactions="${data}">
      <summary>Browse winning bids and sold prices</summary>
      <div class="sale-tools">
        <input class="select" type="search" aria-label="Search sold prices" placeholder="Figure or series" autocomplete="off">
        <select class="select" aria-label="Sales source" autocomplete="off"><option value="">All sources</option>
          ${Object.entries(markets).map(([key,[name]]) => `<option value="${key}">${name}</option>`).join("")}
        </select>
        <select class="select" aria-label="Sale period" autocomplete="off"><option value="">All years</option>
          <option value="earlier">Before ${R.releaseLabel(first.start.slice(0,7))}</option>
          <option value="before-2022">Before 2022</option>
          ${years.map(y => `<option>${y}</option>`).join("")}
          <option value="unknown">Undated</option>
        </select>
      </div>
      <p class="history-note" role="status"></p>
      <div class="history-scroll"><table><thead><tr><th>Release</th><th>Sold</th><th>Source</th><th>Price</th></tr></thead><tbody></tbody></table></div>
    </details>`;
  }

  function insights() {
    // Compare each archived price sheet to launch separately. Mixing shops or
    // membership across periods would make dealer differences look like growth.
    const sheets = new Map();
    for (const o of offers) {
      const key = o.date + "/" + o.shop;
      if (!sheets.has(key)) sheets.set(key, { ...o, prices: {} });
      Object.assign(sheets.get(key).prices,o.prices);
    }
    const views = [
      {mode: "launch", label: "Launch → winning bids", launch: true, sold: true, annual: true,
        fromLabel: "Launch", toLabel: second.label, pair: r => [r.launch.yen, r.recent.price],
        note: `Japanese launch price vs. median winning bid in ${second.label}. Each figure needs three or more new, unused or unopened auctions.`},
      {mode: "sales", label: "Winning bids · Q3 to Q4", sold: true,
        fromLabel: first.label, toLabel: second.label, pair: r => [r.early.price,r.recent.price],
        note: `Median winning bids in ${first.label} and ${second.label}. Each figure needs three comparable auctions in each period.`},
      {mode: "mercari", label: "Mercari Japan · undated", launch: true,
        fromLabel: "Launch", toLabel: "Mercari", pair: r => [r.launch.yen,r.mercariPrice],
        note: "Launch price vs. median of at least three new or unused items sold and shipped on Mercari Japan. Prices include shipping. Sale dates are unavailable, so this view cannot show changes over time."},
      {mode: "bids", label: "Buybacks · Jan to Dec",
        fromLabel: day(dates[0]), toLabel: day(end), pair: r => {
          const q = buybacks[r.m.name]?.yen;
          return [q?.[0], q?.at(-1)];
        }, note: `Netoff’s buyback offer for the same figure on ${day(dates[0])} and ${day(end)}.`},
      {mode: "netoff", label: "Launch → " + end.slice(0,4) + " buybacks", launch: true,
        fromLabel: "Launch", toLabel: day(end), pair: r => [r.launch.yen, buybacks[r.m.name]?.yen.at(-1)],
        note: `Japanese launch price vs. Netoff’s offer to buy the figure on ${day(end)}. Shop offers can differ from resale prices.`},
      ...[...sheets.values()].filter(o => Object.keys(o.prices).length >= 3).sort((a,b) => b.date.localeCompare(a.date))
        .map(({date,shop,prices,url},i) => ({
          mode: "sheet-" + i, label: "Launch → " + date.slice(0,4) + " buybacks", launch: true,
          fromLabel: "Launch", toLabel: day(date), pair: r => [r.launch.yen,prices[r.m.name]],
          note: `Japanese launch price vs. ${source(url,esc(shop))} buyback offers on ${day(date)}. Shops, conditions and figures vary between years.`
        }))
    ];
    const years = r => [...new Set([...r.archived,...r.bids,...r.sales,...r.ebay.map(s => [s.date])].map(([d]) => d.slice(0,4)))].sort().join(", ");
    const count = market => index.reduce((n,r) => n+r[market].length,0);
    return `<section id="history">
      <div class="insight-heading"><div><h2>Price history by series</h2>
        <p>${auctionCount.toLocaleString("en")} winning bids, ${count("ebay")} eBay sales, ${count("mercari")} Mercari sales and ${buybackCount.toLocaleString("en")} buyback quotes across ${index.length} releases. <a class="needs-js" href="?period=before-2022#sales">Before 2022 →</a></p></div>
        <select id="history-kind" class="select needs-js" aria-label="Historical price comparison">
          ${views.map(v => `<option value="${v.mode}">${v.label}</option>`).join("")}
        </select>
      </div>
      ${views.map(v => `<noscript><h3>${v.label}</h3></noscript>${comparison(v)}`).join("")}
      ${saleBrowser()}
      <details class="history-picker history-card">
        <summary>Browse all ${index.length} release histories</summary>
        <input type="search" aria-label="Search price history by figure or series" placeholder="Search by figure or series" class="needs-js" autocomplete="off">
        <div class="history-scroll"><table><thead><tr><th>Release</th><th>Sales</th><th>Buybacks</th></tr></thead>
        <tbody>${index.map(r => `<tr><th scope="row"><a href="../metal-build/${R.slug(r.m.name)}/#history">${esc(r.m.name)}</a> <small>${title(r.m.series)} · Launched ${r.launch.date.slice(0,4)}<br>Market records in ${years(r)}</small></th><td>${r.sales.length+r.ebay.length+r.mercari.length}</td><td>${r.bids.length+r.archived.length}</td></tr>`).join("")}</tbody>
        </table><p hidden>No matching releases.</p></div>
      </details>
    </section>`.replace(/ +$/gm, "");
  }
  return { records, release, insights, recentLabel: second.label };
}
