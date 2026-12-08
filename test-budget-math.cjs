const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const mod = { exports: {} };
const source = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
new Function('module', source)(mod);
const E = mod.exports;
const deal = { purchasePrice: 100000, buildableSqft: 2525, allInCostPerSqft: 185,
  buildCostPerSqft: 185, salePerSqft: 300, sellingCostPct: 6, targetMarginPct: 10,
  buildMonths: 6, sellMonths: 3 };
const close = (actual, expected, label) => assert.ok(Math.abs(actual - expected) < 1e-7,
  `${label}: expected ${expected}, got ${actual}`);

test('all-in project quote adds only selling costs and reconciles the screenshot', () => {
  const r = E.allInBudget(deal);
  assert.equal(r.preSaleBudget, 467125);
  assert.equal(r.revenue, 757500);
  assert.equal(r.sellingCosts, 45450);
  assert.equal(r.totalCost, 512575);
  assert.equal(r.profit, 244925);
  close(r.margin, 32.333333333333336, 'net margin');
  close(r.breakEvenSalePerSqft, 196.8085106382979, 'break-even sale per sqft');
  assert.equal(r.invalidBudget, false);
  assert.equal(r.otherBudget, 367125);
  assert.equal(r.maxLandForMargin, 269175);
  for (const key of ['irr', 'myIrr', 'peakEquity', 'myCash']) assert.equal(key in r, false);
});

test('budget break-even and land ceiling reach their targets without double-counting land', () => {
  const r = E.allInBudget(deal);
  close(E.allInBudget({ ...deal, salePerSqft: r.breakEvenSalePerSqft }).profit, 0, 'break-even profit');
  const atCeiling = E.allInBudget({ ...deal, purchasePrice: r.maxLandForMargin,
    allInCostPerSqft: (r.otherBudget + r.maxLandForMargin) / deal.buildableSqft });
  close(atCeiling.margin, 10, 'target margin');
  close(atCeiling.profit, 75750, 'target profit');
  assert.equal(E.allInBudget({ ...deal, purchasePrice: 200000 }).preSaleBudget, 467125);
});

test('all-in budget ignores detailed construction, financing and partner assumptions', () => {
  const changed = E.allInBudget({ ...deal, dealType: 'teardown', demoCost: 1e6,
    buildCostPerSqft: 900, softCostPct: 90, contingencyPct: 90, permitFees: 1e6,
    buyClosingPct: 20, monthlyCarry: 1e5, useLoan: false, ratePct: 30, pointsPct: 10,
    lenderFee: 1e6, buildMonths: 60, sellMonths: 24, hasPartner: true, myProfitShare: 10 });
  const expected = E.allInBudget(deal);
  for (const key of Object.keys(expected).filter(key => key !== 'inputs'))
    assert.equal(changed[key], expected[key], key);
});

test('budget below included land, zero revenue and impossible targets have no land ceiling', () => {
  const invalid = E.allInBudget({ ...deal, allInCostPerSqft: 20 });
  assert.equal(invalid.invalidBudget, true);
  assert.equal(invalid.maxLandForMargin, null);
  const noSale = E.allInBudget({ ...deal, salePerSqft: 0 });
  assert.equal(noSale.margin, null);
  assert.equal(noSale.profit, -467125);
  assert.equal(noSale.maxLandForMargin, null);
  assert.equal(E.allInBudget({ ...deal, targetMarginPct: 100 }).maxLandForMargin, null);
  const zero = E.allInBudget({ ...deal, purchasePrice: 0, allInCostPerSqft: 0, salePerSqft: 0 });
  assert.equal(zero.profit, 0);
  assert.equal(zero.breakEvenSalePerSqft, 0);
  assert.equal(zero.invalidBudget, false);
});

test('budget input keeps legacy nulls and clamps negative, non-finite and oversized inputs', () => {
  for (const value of [undefined, null, '']) {
    assert.equal(E.normalize({ allInCostPerSqft: value }).allInCostPerSqft, null);
    assert.equal(E.allInBudget({ ...deal, allInCostPerSqft: value }).budgetPerSqft, 185);
  }
  for (const value of [-1, Infinity, -Infinity, NaN, 'bad'])
    assert.equal(E.normalize({ allInCostPerSqft: value }).allInCostPerSqft, 0);
  assert.equal(E.normalize({ allInCostPerSqft: '185.25' }).allInCostPerSqft, 185.25);
  assert.equal(E.normalize({ allInCostPerSqft: 2e6 }).allInCostPerSqft, 1e6);
  const capped = E.allInBudget({ purchasePrice: 0, buildableSqft: 1e7, allInCostPerSqft: 0,
    salePerSqft: 1e6, sellingCostPct: 0, targetMarginPct: 0 });
  assert.equal(capped.maxLandForMargin, E.MAX_LAND);
});

test('detailed underwriting retains its original hard-cost calculation', () => {
  const r = E.run(deal);
  close(r.profit, -8040.22905, 'detailed profit');
  close(r.totalCost, 765540.22905, 'detailed total cost');
  close(r.peakEquity, 192278.46905, 'detailed cash required');
  const legacy = E.run({ ...deal, allInCostPerSqft: null });
  delete r.inputs.allInCostPerSqft;
  delete legacy.inputs.allInCostPerSqft;
  assert.deepEqual(r, legacy);
});
