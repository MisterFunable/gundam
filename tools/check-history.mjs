import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { marketHistory, pairedStats, sample, median, annualized, peerStats, shopReference } from "./market-history.mjs";
import { lineHistory } from "./line-history.mjs";
import "../js/render.js";

const R = globalThis.MechRender;
const days = ["2026-07-01", "2026-09-30", "2026-10-01", "2026-12-30"];
const periods = [
  { start: days[0], end: days[1], label: "Jul–Sep" },
  { start: days[2], end: days[3], label: "Oct–Dec" }
];
const rows = [
  [days[0], 100, "a1000000000"], [days[1], 500, "b1000000000"], [days[1], 130, "c1000000000"],
  [days[2], 100, "d1000000000"], [days[3], 200, "e1000000000"],
  [days[3], 210, "f1000000000", "used"], [days[3], 220, "g1000000000", "reference"]
];
assert.equal(median([]), null);
assert.equal(median([4,2,1,3]), 2.5);
assert.deepEqual(sample(rows, days[0], days[1]), { price: 130, n: 3 });
assert.deepEqual(sample(rows, days[2], days[3]), { price: null, n: 2 });
const changes = pairedStats([
  { from: 100, to: 150 }, { from: 1000, to: 750 }, { from: null, to: 100000 }, { from: 1, to: null }
]);
assert.equal(changes.count, 2);
assert.equal(changes.change, 0.125);
assert.equal(changes.yen, -100);
assert.equal(pairedStats([]).change, null);

const m = { name: "Test figure", release: "2026-07", series: "UC", prices: { buyback: [{ page: 123 }] } };
const data = { dates: days, periods, buybacks: { [m.name]: { page: 123, yen: [10,20,30,40] } }, auctions: { [m.name]: rows } };
const build = (item = m) => marketHistory([item], {}, R, data);
assert.match(build().release(m), /a1000000000/);
assert.match(build().insights(), /1 matched figure/);
assert.doesNotMatch(build({ ...m, type: "Option Set" }).insights(), /1 matched figure/);
assert.throws(() => build({ ...m, release: "2026-08" }), /Invalid buyback/);
const product = "https://example.org/price";
const first = { date: "2019-04", url: product, yen: 100, reissues: [{date: "2026-07", url: product, yen: 150}] };
const sheet = { date: "2020-01-02", shop: "Dealer", condition: "Unopened", url: product, prices: { [m.name]: 125 } };
const withArchive = (offers, launch = first) => marketHistory([{...m,msrp:150}], {}, R, {
  ...data, offers, launches: {[m.name]: launch}
});
const extended = withArchive([sheet]);
assert.equal(extended.records.get(m.name).launch.yen,100);
assert.match(extended.release(m), /Apr 2019/);
assert.match(extended.release(m), /Reissue price/);
assert.match(extended.release(m), /Dealer/);
assert.match(extended.release(m), /data-range="recent"/);
assert.match(extended.release(m), /data-range="first" hidden/);
assert.deepEqual(extended.records.get(m.name).recent, {price:null,n:2});
assert.throws(() => withArchive([sheet,sheet]), /duplicate archived/);
assert.throws(() => withArchive([{...sheet, date:"2019-03-30"}]), /archived offer/);
assert.throws(() => withArchive([{...sheet, prices:{Other:1}}]), /archived offer/);
assert.throws(() => withArchive([{...sheet, url:"javascript:void(0)"}]), /archive source/);
assert.throws(() => withArchive([], {...first, date:"2027-02"}), /launch record/);
assert.throws(() => withArchive([], {...first, reissues:[{...first}]}), /reissue/);
assert.equal(annualized(100,121,11),null);
assert.ok(Math.abs(annualized(100,121,24) - .1) < 1e-9);
assert.equal(annualized(100,50,12),-.5);

const bids = [["2026-09-01",999],["2026-10-01",100],["2026-11-01",150],["2026-12-01",200],
  ["2026-12-02",200],["2026-12-03",200],["2026-12-04",200]];
assert.equal(shopReference(bids,periods[1]),150);
assert.equal(shopReference(bids.slice(3),periods[1]),null);
assert.equal(shopReference(bids.slice(0,3),periods[1]),null);
const figure = (name, price, reference, series="UC", type="Mech") =>
  ({m:{ name,series,type },launch:{date:"2021-01"},recent:{price},reference});
const self = figure("self", 9999, 125);
const others = [self,figure("A",100,100),figure("B",300,200),figure("C",1000,100),
  figure("D",null,100),figure("E",999,100,"Seed"),figure("F",500,100,"UC","Option Set")];
assert.equal(peerStats(self,others.slice(0,3),R),null);
assert.equal(peerStats({...self,reference:null},others,R),null);
const estimate = peerStats(self,others,R);
assert.equal(estimate.price,188);
assert.deepEqual(estimate.names,["A","B","C"]);

const sale = {id:"123456789012", date:days[2], amount:231.59, currency:"USD", condition:"new"};
const shipped = [100, 200, 900].map((yen,i) => ({id:"m1234567890"+i, yen}));
const salesHistory = (intl, jp) => marketHistory([{...m,msrp:100,product}], {}, R, {
  ...data, ebay: {[m.name]:intl}, mercari: {[m.name]:jp}
});
const crossMarket = salesHistory([sale], shipped);
const report = crossMarket.release(m);
assert.match(report, /ebay\.com\/itm\/123456789012/);
assert.match(report, /US\$231\.59<\/td><td>—/);
assert.match(report, /Winning bid · Used, no obvious marks · JP¥210/);
assert.match(report, /Jul–Sep · 3 comparable bids · JP¥100 – JP¥500/);
assert.match(report, /mercari\.com\/item\/m12345678900/);
assert.match(report, /3 sales · JP¥200 median · Undated/);
assert.equal(crossMarket.records.get(m.name).mercariPrice, 200);
assert.equal(salesHistory([],shipped.slice(0,2)).records.get(m.name).mercariPrice, null);
// The two late eligible yen auctions cannot reach the threshold via a
// foreign sale or an undated shipped order. Neither adds a yen chart dot.
assert.deepEqual(crossMarket.records.get(m.name).recent, {price:null,n:2});
assert.equal(report.match(/class="plot-dot/g)?.length, build({...m,msrp:100,product}).release(m).match(/class="plot-dot/g)?.length);
for (const override of [{date:"2026-06-30"}, {date:"2026-12-31"}, {date:"2026-09-31"},
  {currency:"JPY"}, {amount:0}, {amount:12.345}, {condition:"unknown"}, {id:"bad"}]) {
  assert.throws(() => salesHistory([{...sale,...override}],[]), /Invalid or duplicate ebay/);
}
assert.throws(() => salesHistory([sale,sale],[]), /duplicate ebay/);
assert.throws(() => salesHistory([],shipped.concat(shipped[0])), /duplicate mercari/);
assert.throws(() => salesHistory([],[{...shipped[0],date:days[3]}]), /Invalid or duplicate mercari/);
assert.throws(() => salesHistory([],[{...shipped[0],yen:-10}]), /Invalid or duplicate mercari/);
const historic = {date:"2019-04-02",yen:225,bids:4,condition:"unknown",
  url:"https://kougaction.xii.jp/items/show/4/2019-04?page=2"};
const inPeriod = {...historic,date:days[2],url:"https://auc.yamato-gp.net/list/detail.php?date=2026-10-01&ids=101&pages=1"};
const oldSales = entries => marketHistory([m],{},R,{
  ...data, launches:{[m.name]:first}, archivedAuctions:{[m.name]:entries}
});
const withSales = oldSales([historic,inPeriod]);
assert.deepEqual(withSales.records.get(m.name).recent, {price:null,n:2});
assert.match(withSales.release(m),/data-range="first" hidden/);
assert.match(withSales.release(m),/Kougaction · 4 bids · Condition unknown/);
assert.match(withSales.release(m),/Launch month · Apr 2, 2019/);
assert.match(withSales.release(m),/Toys King/);
assert.match(withSales.insights(),/Before 2022/);
assert.throws(()=>oldSales([historic,historic]),/duplicate archived bid/);
for (const override of [{date:"2019-03-01",url:"https://kougaction.xii.jp/items/show/4/2019-03/"},
  {date:"2019-05-01"},{yen:0},{bids:0},{condition:"unclear"},{url:"javascript:void(0)"}]) {
  assert.throws(()=>oldSales([{...historic,...override}]),/Invalid or duplicate archived bid/);
}
rows.push(rows[0]);
assert.throws(() => build(), /duplicate auction/);
console.log("  ok   auction periods, exclusions, matched releases and deduplication");
console.log("  ok   eBay currencies, Mercari medians and separation from dated yen comparisons");
console.log("  ok   archived quotes, launch prices, annualization and series estimates");
console.log("  ok   auction archive sources, dates, bid counts and isolation from estimates");

// Withhold each edition's auctions. Report typical errors for the current
// snapshot as a diagnostic, without assuming a fixed level of accuracy.
globalThis.window = globalThis;
await import("../js/manuals-data.js");
await import("../js/mechs-data.js");
await import("../js/prices-data.js");
const history = marketHistory(globalThis.MANUALS, {}, R);
const { records } = history;
const checked = globalThis.PRICE_CHECK.checked;
const timeline = lineHistory({ records, R, checked, seriesNames: globalThis.MANUAL_SERIES_NAMES });
assert.equal(new Set(timeline.items).size, records.size);
assert.equal(timeline.items[0].name, "00 Gundam Seven Sword");
const seven = records.get("00 Gundam Seven Sword").m;
assert.equal(seven.manualPhotos.pages.length, 5);
assert.equal(seven.manualPhotos.pages[0].label, "Parts list");
const overview = R.releaseMoreHtml(seven, { manuals: globalThis.MANUALS, alternatives: [], seriesNames: {} }).split("</section>")[0];
assert.ok(overview.includes('href="' + R.escapeHtml(seven.manualPhotos.pages[0].url) + '"'));
assert.match(overview, /GN Sword II × 2/);
assert.equal(records.get(timeline.items[0].name).launch.yen, 14490);
assert.equal(records.get("00 Gundam (Trans-Am Raiser)").launch.date, "2011-11-25");
assert.equal(records.get("Destiny Gundam (Heine Custom)").launch.date, "2015-10-30");
// Store, event and web runs often share a name. A follow-up shipment
// should stay in the price history without moving the first release.
for (const [name, first, later] of [
  ["Caletvwlch Option Set", "2019-12", "2022-09"],
  ["Flight Unit Option Set (Alternative Strike Ver.)", "2020-01", "2022-09"],
  ["Sword Striker (Metal Build 10th Ver.)", "2022-08", "2023-02"],
  ["Freedom Gundam Concept 2 (Snow Sparkle Ver.)", "2023-11-14", "2024-05"],
  ["00 Qan[T] Full Saber", "2024-11-13", "2025-06"],
  ["God Gundam & God Gundam II (Second)", "2025-08", "2025-10"],
  ["Evangelion Unit-02 30th with the Spear of Cassius", "2026-05", "2026-06"],
  ["3 Spears Set for Evangelion 30th (Another Color)", "2026-05", "2026-06"],
  ["Evangelion Unit-00 & Unit-00 Kai 30th with the Spear of Longinus", "2026-06", "2026-07"],
  ["Gundam Barbatos (4th Form) + Boomerang Mace", "2026-06", "2026-07"]
]) {
  const { m: item, launch } = records.get(name);
  assert.equal(item.release, first, name);
  assert.equal(launch.date, first, name);
  const shipment = launch.reissues.find(r => r.date === later);
  assert.ok(shipment && history.release(item).includes(shipment.url), name);
}
for (const [name, date, yen, id] of [
  ["0 Raiser + GN Sword III", "2011-07", 5040, 66439],
  ["Gundam Avalanche Exia (Weapon Plus Pack)", "2014-12-24", 21600, 234945],
  ["Sword Striker (Store Limited Edition)", "2026-03-27", 11000, 856897]
]) {
  const { m: item, launch } = records.get(name);
  assert.deepEqual([launch.date, launch.yen, item.mfc], [date, yen, id], name);
}
assert.ok(R.relatedReleases(records.get("00 Gundam Seven Sword").m, globalThis.MANUALS)
  .sets.some(set => set.name === "0 Raiser + GN Sword III"));
const section2016 = timeline.body.split('id="year-2016"')[1].split("</section>")[0];
assert.match(section2016, /laevatein\/\?year=2016#history/);
assert.match(section2016, /strike-freedom-gundam\/\?year=2016#history/);
assert.doesNotMatch(section2016, /period=2016#sales/);
let previous = "";
for (const figure of timeline.items) {
  const { launch } = records.get(figure.name);
  assert.ok(previous <= launch.date);
  previous = launch.date;
  const fragment = R.isFuture(launch.date, checked) ? "announced" : "year-" + launch.date.slice(0,4);
  const section = timeline.body.split('id="' + fragment + '"')[1]?.split("</section>")[0];
  assert.ok(section?.includes('datetime="' + launch.date + '"'), figure.name);
  assert.ok(section?.includes('href="../' + R.manualUrl(figure.name, {}) + '"'), figure.name);
  const html = R.releaseInfoHtml(figure, { seriesNames: {}, launch, manuals: globalThis.MANUALS });
  const status = R.manualStatus(figure, checked);
  const card = R.manualCardHtml(figure, { today: checked });
  if (figure.pdf) {
    assert.equal(status, "has", figure.name);
    assert.ok(html.includes(figure.pdf) && card.includes(figure.pdf), figure.name);
  } else if (figure.manualPhotos) {
    assert.equal(status, "has", figure.name);
    assert.match(card, /#manual"/);
    assert.match(html, /id="manual"/);
    const { pages, source, credit, cover } = figure.manualPhotos;
    for (const page of pages) {
      assert.ok(html.includes('href="' + R.escapeHtml(page.url) + '"'), figure.name);
      assert.ok(html.includes('<span>' + R.escapeHtml(page.label) + '</span>'), figure.name);
    }
    for (const value of [source, credit, ...(cover ? [cover.url, cover.source, cover.credit] : [])]) {
      assert.ok(html.includes(R.escapeHtml(value)), figure.name);
    }
  } else {
    assert.equal(status, R.isFuture(figure.release, checked) ? "upcoming" : "missing", figure.name);
    assert.doesNotMatch(card, /Manual PDF/);
    if (figure.guide?.manuals) {
      assert.match(html, /Related manual/);
      for (const name of figure.guide.manuals) assert.ok(html.includes(records.get(name).m.pdf), figure.name);
    }
    if (figure.guide?.url) {
      assert.ok(html.includes(R.escapeHtml(figure.guide.url)), figure.name);
      assert.ok(html.includes(R.escapeHtml(figure.guide.source)), figure.name);
    }
  }
  const links = [...html.matchAll(/href="(https:\/\/myfigurecollection\.net\/[^"]*)"/g)].map(match => match[1]);
  assert.deepEqual(links, figure.mfc ? ["https://myfigurecollection.net/item/" + figure.mfc] : [], figure.name);
}
for (const [name, date, yen] of [["Laevatein","2016-09-21",11000], ["Strike Freedom Gundam","2016-09-09",31000]]) {
  const record = records.get(name);
  assert.ok(record.archived.some(([d,v]) => d === date && v === yen));
  assert.ok(!record.sales.some(([d,v]) => d === date && v === yen));
}
console.log("  ok   line chronology, release links, MyFigureCollection destinations and 2016 offers");
const snapshot = JSON.parse(readFileSync(new URL("./price-history.json", import.meta.url), "utf8"));
for (const [i, period] of snapshot.periods.entries()) {
  const figures = [...history.records.values()].filter(r => !R.isOptionSet(r.m)).map(r => ({
    ...r, recent: i === 0 ? r.early : r.recent, reference: shopReference(r.bids,period)
  }));
  const errors = [];
  for (const f of figures) {
    if (!f.recent.price) continue;
    const prediction = peerStats(f,figures,R);
    if (!prediction) continue;
    assert.ok(!prediction.names.includes(f.m.name));
    assert.ok(prediction.names.length >= 3);
    errors.push(Math.abs(prediction.price / f.recent.price - 1));
  }
  if (errors.length) console.log(`  ok   ${period.label} median absolute error ${(median(errors)*100).toFixed(1)}% across ${errors.length} held-out figures`);
}
