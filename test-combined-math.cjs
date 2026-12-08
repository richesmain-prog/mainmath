// Independent reference-workflow fixtures. Expected dollars are hand-derived, not E.run outputs.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const mod = { exports:{} };
new Function('module', html.match(/<script>([\s\S]*?)<\/script>/)[1])(mod);
const E = mod.exports;
const fixture = { costModel:'combined', purchasePrice:100000, buildableSqft:2525,
  constructionCostPerSqft:180, constructionTotal:454500, salePerSqft:300, saleTotal:757500,
  buildUnit:'sqft', saleUnit:'sqft', dealType:'lot', demoCost:60000, holdingCosts:null,
  timelineMonths:14, useLoan:true, ltcPct:85, ratePct:11, pointsPct:2, sellingCostPct:6,
  hasPartner:true, myProfitShare:20, landBudgetPct:20 };
function near(actual, expected, label = '') {
  assert.equal(typeof actual, 'number', label + ' is numeric');
  assert.ok(Number.isFinite(actual), label + ' is finite');
  assert.ok(Math.abs(actual - expected) < 1e-7, `${label}: ${actual} ≠ ${expected}`);
}
function dollars(result, expected) {
  for (const [key, value] of Object.entries(expected)) near(result[key], value, key);
}

test('combined Quick independently reconciles every cost, loan, cash and profit dollar', () => {
  const r = E.combined(fixture, 'quick');
  dollars(r, { construction:454500, demo:0, holdingCosts:27725, baseCost:582225,
    arv:757500, loan:494891.25, points:9897.825, financeCost:49489.125,
    costBeforeSelling:631714.125, sellingCosts:45450, totalCost:677164.125,
    profit:80335.875, equityGap:87333.75, equityAndPoints:97231.575,
    remainingFinanceCash:39591.3, totalProjectCash:136822.875,
    myProfit:16067.175, partnerProfit:64268.7 });
  near(r.margin, 10.60539603960396, 'profit margin');
  near(r.cashOnCash, 58.7152367613968, 'return on all modeled cash');
  near(r.totalProjectCash + r.loan + r.sellingCosts + r.profit, 757500, 'sources / sale proceeds');
  assert.notEqual(r.totalProjectCash, r.equityAndPoints, 'closing equity alone omits later financing cash');
});

test('combined Full uses 14 months of full-balance 11% interest plus two points', () => {
  const r = E.combined(fixture, 'full');
  dollars(r, { construction:454500, holdingCosts:27725, baseCost:582225, arv:757500,
    loan:494891.25, points:9897.825, interest:63511.04375, financeCost:73408.86875,
    costBeforeSelling:655633.86875, sellingCosts:45450, totalCost:701083.86875,
    profit:56416.13125, equityGap:87333.75, equityAndPoints:97231.575,
    remainingFinanceCash:63511.04375, totalProjectCash:160742.61875,
    myProfit:11283.22625, partnerProfit:45132.905, months:14 });
  near(r.margin, 7.44767409240924, 'profit margin');
  near(r.cashOnCash, 35.09718311715635, 'whole-project cash return');
  near(r.simpleAnnualReturn, 30.08329981470544, 'simple annual return');
  near(r.totalProjectCash + r.loan + r.sellingCosts + r.profit, 757500, 'sale reconciliation');
});

test('the combined construction budget does not stack detailed-only costs or an implicit LTV cap', () => {
  const contaminated = { ...fixture, buildCostPerSqft:999, softCostPct:90, contingencyPct:90,
    permitFees:900000, buyClosingPct:40, monthlyCarry:90000, lenderFee:800000,
    maxLtvPct:1, buildMonths:99, sellMonths:99 };
  for (const mode of ['quick', 'full']) {
    const a = E.combined(fixture, mode), b = E.combined(contaminated, mode);
    for (const key of ['construction', 'holdingCosts', 'baseCost', 'loan', 'financeCost',
      'costBeforeSelling', 'sellingCosts', 'profit', 'totalProjectCash', 'cashOnCash'])
      near(b[key], a[key], mode + ' ignores detailed-only ' + key);
  }
  near(E.combined(fixture, 'full').loan / 757500, 0.6533217821782178, 'informational LTV');
});

test('Quick uses sample assumptions without mutating saved Full overrides', () => {
  const raw = { ...fixture, holdingCosts:10000, timelineMonths:21, useLoan:false,
    ltcPct:70, ratePct:8, pointsPct:1, sellingCostPct:5, demoCost:80000 };
  const before = structuredClone(raw);
  dollars(E.combined(raw, 'quick'), { holdingCosts:27725, loan:494891.25,
    sellingCosts:45450, financeCost:49489.125, profit:80335.875 });
  assert.deepEqual(raw, before, 'Quick cannot overwrite Full settings');
  dollars(E.combined(raw, 'full'), { holdingCosts:10000, loan:0, points:0, interest:0,
    financeCost:0, baseCost:564500, costBeforeSelling:564500, sellingCosts:37875,
    profit:155125, totalProjectCash:564500 });
});

test('cash-only Full includes the whole budget and zero financing exactly once', () => {
  const r = E.combined({ ...fixture, useLoan:false }, 'full');
  dollars(r, { loan:0, points:0, interest:0, financeCost:0, remainingFinanceCash:0,
    baseCost:582225, costBeforeSelling:582225, sellingCosts:45450, totalCost:627675,
    profit:129825, equityGap:582225, equityAndPoints:582225, totalProjectCash:582225 });
  near(r.cashOnCash, 129825 / 582225 * 100, 'cash-only return');
});

test('demolition is separate from construction and excluded from the 5% holding calculation', () => {
  dollars(E.combined({ ...fixture, dealType:'teardown', demoCost:80000 }, 'quick'), {
    construction:454500, demo:60000, holdingCosts:27725, baseCost:642225,
    loan:545891.25, financeCost:54589.125, costBeforeSelling:696814.125,
    totalCost:742264.125, profit:15235.875, totalProjectCash:150922.875 });
  dollars(E.combined({ ...fixture, dealType:'teardown', demoCost:80000, useLoan:false }, 'full'), {
    demo:80000, holdingCosts:27725, baseCost:662225, profit:49825, totalProjectCash:662225 });
  near(E.combined({ ...fixture, dealType:'lot', demoCost:80000 }, 'full').demo, 0);
});

test('explicit zero holding, rate, points and selling values are preserved in Full', () => {
  const r = E.combined({ ...fixture, holdingCosts:0, ratePct:0, pointsPct:0, sellingCostPct:0 }, 'full');
  dollars(r, { holdingCosts:0, baseCost:554500, loan:471325, points:0, interest:0,
    financeCost:0, sellingCosts:0, costBeforeSelling:554500, totalCost:554500,
    profit:203000, totalProjectCash:83175 });
});

test('unit selection uses the selected amount and total inputs do not change when area changes', () => {
  const total = { ...fixture, buildUnit:'total', saleUnit:'total', constructionTotal:454500,
    saleTotal:757500, constructionCostPerSqft:999, salePerSqft:999 };
  for (const buildableSqft of [0, 1, 2525, 10000]) {
    const r = E.combined({ ...total, buildableSqft }, 'full');
    dollars(r, { construction:454500, arv:757500, profit:56416.13125, totalProjectCash:160742.61875 });
  }
  const mixed = E.combined({ ...fixture, buildUnit:'total', constructionTotal:400000,
    saleUnit:'sqft', buildableSqft:2000, salePerSqft:350 }, 'quick');
  dollars(mixed, { construction:400000, arv:700000, holdingCosts:25000,
    baseCost:525000, loan:446250, financeCost:44625, sellingCosts:42000, profit:88375 });
});

test('empty input stays finite and unavailable return ratios are null instead of a false 0%', () => {
  const zero = { ...fixture, purchasePrice:0, buildableSqft:0, constructionCostPerSqft:0,
    constructionTotal:0, salePerSqft:0, saleTotal:0, holdingCosts:0, timelineMonths:0 };
  for (const mode of ['quick', 'full']) {
    const r = E.combined(zero, mode);
    for (const [key, value] of Object.entries(r))
      if (typeof value === 'number') assert.ok(Number.isFinite(value), mode + ' ' + key);
    dollars(r, { arv:0, construction:0, baseCost:0, loan:0, totalCost:0, profit:0, totalProjectCash:0 });
    assert.equal(r.cashOnCash, null);
    assert.equal(r.simpleAnnualReturn, null);
    assert.equal(r.margin, null);
  }
  const noMonths = E.combined({ ...fixture, timelineMonths:0 }, 'full');
  assert.equal(noMonths.simpleAnnualReturn, null);
  assert.ok(Number.isFinite(noMonths.cashOnCash));
  const noEquity = E.combined({ ...fixture, ltcPct:100, ratePct:0, pointsPct:0 }, 'full');
  near(noEquity.totalProjectCash, 0);
  assert.equal(noEquity.cashOnCash, null);
  assert.equal(noEquity.simpleAnnualReturn, null);
});

test('loan-to-cost bounds prevent borrowing over 100% or generating negative required cash', () => {
  for (const [ltcPct, loan] of [[-10, 0], [0, 0], [100, 582225], [150, 582225]]) {
    const r = E.combined({ ...fixture, ltcPct, ratePct:0, pointsPct:0 }, 'full');
    near(r.loan, loan, 'LTC ' + ltcPct);
    assert.ok(r.totalProjectCash >= 0);
  }
});

test('cash includes the extra funds needed when net sale proceeds cannot repay the loan', () => {
  const r = E.combined({ ...fixture, salePerSqft:100 }, 'full');
  // Net sale 237,350 leaves 257,541.25 of the 494,891.25 loan unpaid.
  dollars(r, { arv:252500, sellingCosts:15150, loan:494891.25,
    profit:-418283.86875, cashBeforeSale:160742.61875,
    cashShortfallAtSale:257541.25, totalProjectCash:418283.86875 });
  near(r.cashOnCash, -100, 'all invested cash is lost in the shortfall case');
});

test('a loss is retained, and the profit-share slider changes only allocation', () => {
  const raw = { ...fixture, useLoan:false, salePerSqft:100 };
  const total = E.combined(raw, 'full');
  dollars(total, { arv:252500, sellingCosts:15150, totalCost:597375, profit:-344875 });
  assert.ok(total.cashOnCash < 0);
  for (const myProfitShare of [0, 20, 50, 100]) {
    const r = E.combined({ ...raw, myProfitShare }, 'full');
    near(r.myProfit, -344875 * myProfitShare / 100);
    near(r.myProfit + r.partnerProfit, -344875);
    near(r.totalProjectCash, total.totalProjectCash);
    near(r.cashOnCash, total.cashOnCash);
  }
  const alone = E.combined({ ...raw, hasPartner:false, myProfitShare:20 }, 'full');
  near(alone.myProfit, -344875); near(alone.partnerProfit, 0);
});

test('new-model metadata is explicit while legacy normalization remains detailed', () => {
  assert.equal(E.COMBINED_DEFAULTS.costModel, 'combined');
  assert.equal(E.normalize({}).costModel, 'detailed');
  assert.equal(E.normalize({ purchasePrice:100000, buildCostPerSqft:185 }).costModel, 'detailed');
  assert.equal(E.normalize({ costModel:'invalid' }).costModel, 'detailed');
  const raw = { ...fixture, buildUnit:'total', saleUnit:'total', constructionTotal:400000,
    saleTotal:800000, holdingCosts:0, timelineMonths:0, useLoan:false };
  const normalized = E.normalize(raw);
  for (const key of ['costModel', 'buildUnit', 'saleUnit', 'constructionTotal', 'saleTotal',
    'constructionCostPerSqft', 'holdingCosts', 'timelineMonths', 'useLoan'])
    assert.equal(normalized[key], raw[key], key);
});

test('land budget 0–50% is independent of the entered land price and profit', () => {
  const before = structuredClone(fixture);
  for (const landBudgetPct of [0, 15, 20, 30, 50]) {
    const raw = { ...fixture, landBudgetPct }, r = E.combined(raw, 'quick');
    near(r.profit, 80335.875);
    assert.equal(raw.purchasePrice, 100000);
    const guide = E.landPriceGuide(raw);
    near(guide.selectedPrice, 757500 * landBudgetPct / 100);
    near(guide.high, 151500);
  }
  assert.deepEqual(fixture, before);
});
