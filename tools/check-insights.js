// Exercises the same comparisons and resale arithmetic as the static build and the browser.
const assert = require("node:assert/strict");
require("../js/render.js");
const R = globalThis.MechRender;
const check = globalThis.PRICE_CHECK = { checked: "2026-12-29", jpyPerUsd: 150.25 };
const release = { name: "A", series: "Series A", msrp: 10000, release: "2025-04" };
const unknown = { condition: "", currency: "JPY", amount: 100 };
const preorder = { condition: "preorder", currency: "JPY", amount: 200 };
const used = { condition: "used", currency: "JPY", amount: 8200 };
const offers = [unknown, preorder, used,
  { condition: "new", currency: "JPY", amount: 17000 },
  { condition: "new", currency: "USD", amount: 100 },
  { condition: "used", currency: "JPY", amount: 8500 }
];
const a = { ...release, prices: { offers, buyback: [{ amount: 4100 }, { amount: 6000 }] } };
const b = { ...release, name: "B", prices: { offers: [unknown, preorder, used] } };
const figures = R.insightFigures([
  a, b, { ...release, name: "C", release: "2026-12-29" }, { ...release, type: "Option Set" },
  { ...release, release: "2026-12-30" }, { ...release, release: "" }, { ...release, msrp: 0 }
], check);
assert.deepEqual(figures.map(f => [f.name, f.fresh, f.used, f.bid]), [
  ["A", 15025, 8200, 6000], ["B", null, 8200, null], ["C", null, null, null]
]);
assert.equal(R.marketGap(a).yen, figures[0].fresh);
assert.equal(R.marketGap(b).used, true);
assert.equal(R.marketGap({ ...release, prices: { offers: [unknown, preorder] } }), null);
assert.equal(R.quoteStats(figures, "fresh").count, 1);
assert.equal(R.quoteStats(figures.slice(1), "fresh"), null);

const samples = [{ list: 10000, bid: 15000 }, { list: 40000, bid: 50000 }, { list: 20000, bid: 10000 }];
assert.deepEqual(R.quoteStats(samples, "bid"), { count: 3, median: 0.25, change: 5000, low: -0.5, high: 0.5 });
assert.deepEqual(R.quoteStats(samples.slice(0, 2), "bid"), { count: 2, median: 0.375, change: 7500, low: 0.25, high: 0.5 });
assert.equal(R.signed(0), "0%");
assert.equal(R.seriesEstimate(10000, R.quoteStats(samples, "bid")), 12500);
assert.equal(R.seriesEstimate(10000, R.quoteStats(samples.slice(1), "bid")), null);
assert.equal(R.seriesEstimate(10000, null), null);

const model = { tax: { test: { over: 11000, duty: 0.05, vat: 0.2 } } };
const scenario = { pay: 10000, shipping: 1000, expenses: 100, fee: 10, sale: 15001 };
assert.deepEqual(R.outlook(model, scenario), { cost: 11000, tax: 0, fees: 1501, net: 13400, gain: 2400, breakEven: 12334 });
assert.equal(R.outlook(model, { ...scenario, to: "test" }).tax, 2200);
assert.equal(R.outlook(model, { ...scenario, to: "test", pay: 11000 }).tax, 3120);
for (const change of [{ fee: 100 }, { fee: -1 }, { sale: 0 }, { shipping: -1 }, { expenses: NaN }, { pay: 9.5 }]) {
  assert.equal(R.outlook(model, { ...scenario, ...change }), null);
}
for (const fee of [0, 0.01, 5, 10, 12.75, 99]) {
  for (const pay of [100, 10000, 15001, 38500, 999999999]) {
    const c = { ...scenario, to: "test", pay, fee };
    const { breakEven } = R.outlook(model, c);
    if (breakEven > 999999999) continue;
    assert.equal(R.outlook(model, { ...c, sale: breakEven }).gain, 0);
    assert.equal(R.outlook(model, { ...c, sale: breakEven - 1 }).gain, -1);
  }
}
console.log("  ok   quote selection, medians, import examples and break-even prices");
