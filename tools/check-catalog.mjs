import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.window = globalThis;
for (const name of ["manuals-data", "mechs-data", "prices-data", "render", "compare"]) await import("../js/" + name + ".js");
const { MANUALS: manuals, MechRender: R, MechCompare: compare } = globalThis;
const ids = new Set();
let extra = 0;
for (const m of manuals) {
  const id = R.itemNumber(m);
  if (id) assert.ok(m.ja?.trim(), m.name);
  for (const item of [id, ...(m.runs || []).map(run => String(run.item))].filter(Boolean)) {
    assert.ok(!ids.has(item), "Repeated Tamashii listing " + item);
    ids.add(item);
    const url = "https://tamashiiweb.com/item/" + item + "/";
    assert.deepEqual(manuals.filter(R.lookupRelease(url + "?lang=en")), [m]);
    assert.ok(R.releaseInfoHtml(m, { manuals }).includes(url), item);
  }
  for (const run of m.runs || []) {
    assert.ok(Number.isSafeInteger(run.item) && run.item > 0);
    assert.match(run.date, /^\d{4}-(0[1-9]|1[0-2])$/);
    extra++;
  }
  const jan = R.manualNumber(m);
  if (jan) {
    assert.equal([...jan].reduce((sum, d, i) => sum + Number(d) * (i % 2 ? 3 : 1), 0) % 10, 0);
    assert.ok(R.lookupRelease("JAN " + jan)(m));
  }
}
const dynames = manuals.find(m => m.name === "Gundam Dynames");
for (const q of ["16259", "Ｔａｍａｓｈｉｉ ＃１６２７２", "https://myfigurecollection.net/item/" + dynames.mfc]) {
  assert.deepEqual(manuals.filter(R.lookupRelease(q)), [dynames]);
}
assert.equal(R.lookupRelease("2027"), null);
assert.equal(R.lookupRelease("MFC 16259")(dynames), false);
assert.equal(R.scheduled("2027-01", "2027-01-31"), true);
assert.equal(R.scheduled("2027-01", "2027-02-01"), false);
assert.equal(R.scheduled("2027-01-07", "2027-01-08"), false);
assert.deepEqual(R.shippingSchedule([dynames], "2027-01-31").map(event => event.release), ["2027-01", "2027-02"]);
assert.deepEqual(R.shippingSchedule([dynames], "2027-02-01").map(event => event.item), [16272]);
const html = readFileSync(new URL("../compare/index.html", import.meta.url), "utf8");
const facts = JSON.parse(html.match(/data-facts="([^"]+)"/)[1].replaceAll("&quot;", '"').replaceAll("&amp;", "&"));
assert.equal(Object.keys(facts.editions).length, manuals.length);
for (const m of manuals) {
  const pair = compare.pair(R.slug(m.name), R.slug(m.name));
  assert.equal(pair[0], m);
  assert.ok(pair[1] && pair[1] !== m);
  const result = compare.markup(pair, facts, false);
  assert.doesNotMatch(result, /undefined|NaN|\[object Object\]/);
  assert.ok(result.includes(R.escapeHtml(m.name)));
}
const dynamesPair = compare.pair("gundam-dynames", "gundam-dynames-saga");
const diff = compare.markup(dynamesPair, facts, true);
assert.match(diff, /GN Arms Type-D Option Set/);
assert.match(diff, /item\/16272\//);
assert.doesNotMatch(diff, /<dt>Distribution<\/dt>/);
console.log("Checked " + manuals.length + " comparison pairs, product search and " + extra + " shipment listings.");
