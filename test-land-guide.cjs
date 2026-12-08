const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const mod = { exports: {} };
new Function('module', fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1])(mod);
const E = mod.exports;
const deal = { purchasePrice: 100000, buildableSqft: 2525, buildCostPerSqft: 185,
  allInCostPerSqft: 185, salePerSqft: 300, buildMonths: 6, sellMonths: 3, targetMarginPct: 10 };
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-7,
  `expected ${expected}, got ${actual}`);

test('land guide uses 15–20% of the gross home sale and allows a cheaper entered lot', () => {
  const input = { ...deal }, guide = E.landPriceGuide(input);
  assert.equal(guide.saleValue, 757500);
  assert.equal(guide.low, 113625);
  assert.equal(guide.high, 151500);
  close(guide.askingPct, 13.2013201320132);
  assert.deepEqual(input, deal);
});

test('land guide scales with home size or sale rate, independently of cost and loan settings', () => {
  for (const change of [{ buildableSqft: 5050 }, { salePerSqft: 600 }]) {
    const r = E.landPriceGuide({ ...deal, ...change });
    assert.equal(r.saleValue, 1515000);
    assert.equal(r.low, 227250);
    assert.equal(r.high, 303000);
    close(r.askingPct, 6.6006600660066);
  }
  assert.deepEqual(E.landPriceGuide({ ...deal, buildCostPerSqft: 900, allInCostPerSqft: 1000,
    sellingCostPct: 20, targetMarginPct: 50, targetIrrPct: 100, monthlyCarry: 10000,
    softCostPct: 90, contingencyPct: 90, permitFees: 1e6, useLoan: false,
    maxLtvPct: 0, ltcPct: 0, ratePct: 30, pointsPct: 10, hasPartner: true }), E.landPriceGuide(deal));
});

test('decimal values preserve cents and asking prices above the guide remain visible', () => {
  const r = E.landPriceGuide({ buildableSqft: 2500.5, salePerSqft: 300.25, purchasePrice: 160000.25 });
  close(r.saleValue, 750775.125);
  close(r.low, 112616.26875);
  close(r.high, 150155.025);
  assert.ok(r.askingPct > 20);
  assert.equal(E.landPriceGuide({ ...deal, purchasePrice: 0 }).askingPct, 0);
});

test('zero sale and unsupported inputs use existing normalization without invented percentages', () => {
  for (const salePerSqft of [0, -1, Infinity, NaN, 'bad'])
    assert.deepEqual(E.landPriceGuide({ ...deal, salePerSqft }), { saleValue: 0, low: 0, high: 0, selectedPct: 20, selectedPrice: 0, askingPct: null });
  assert.deepEqual(E.landPriceGuide({ buildableSqft: 0, salePerSqft: 300, purchasePrice: -1 }),
    { saleValue: 300, low: 45, high: 60, selectedPct: 20, selectedPrice: 60, askingPct: 0 });
  const max = E.landPriceGuide({ buildableSqft: 1e9, salePerSqft: 1e9, purchasePrice: 1e13 });
  assert.equal(max.saleValue, 1e13);
  assert.equal(max.low, 1.5e12);
  assert.equal(max.high, 2e12);
  assert.equal(max.askingPct, 0.01);
});

test('land allocation guide leaves separate profit targets and actual project profit unchanged', () => {
  const detailed = E.run(deal), budget = E.allInBudget(deal);
  E.landPriceGuide(deal);
  close(E.maxLandForMargin(deal, 10), 23409.297029250658);
  assert.equal(E.allInBudget(deal).maxLandForMargin, 269175);
  assert.equal(E.allInBudget(deal).profit, 244925);
  assert.deepEqual(E.run(deal), detailed);
  assert.deepEqual(E.allInBudget(deal), budget);
});
