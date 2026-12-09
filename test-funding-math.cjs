// Funding is a source of cash, not a replacement for the full acquisition expense.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const mod = { exports:{} };
new Function('module', html.match(/<script>([\s\S]*?)<\/script>/)[1])(mod);
const E = mod.exports;
const combined = { costModel:'combined', purchasePrice:100000, buildableSqft:2525,
  constructionCostPerSqft:180, constructionTotal:454500, salePerSqft:300, saleTotal:757500,
  buildUnit:'sqft', saleUnit:'sqft', holdingCosts:null, timelineMonths:14, useLoan:true,
  ltcPct:85, ratePct:11, pointsPct:2, sellingCostPct:6, hasPartner:false,
  fundingMode:'split', landDownUnit:'pct', landDownPct:20, landDownDollars:20000,
  constructionFundPct:85, otherCostFundPct:0, purchaseClosingCosts:null };
const itemized = { costModel:'detailed', purchasePrice:100000, buildableSqft:2525,
  buildCostPerSqft:180, salePerSqft:300, softCostPct:0, contingencyPct:0, permitFees:0,
  buyClosingPct:2, monthlyCarry:100, buildMonths:2, sellMonths:1, useLoan:true,
  ltcPct:100, maxLtvPct:100, ratePct:12, pointsPct:2, lenderFee:1000,
  interestMethod:'draw', sellingCostPct:6, hasPartner:false, includeCarryInBasis:false,
  fundingMode:'split', landDownUnit:'pct', landDownPct:20, landDownDollars:20000,
  constructionFundPct:85, otherCostFundPct:0 };
const near = (actual, expected, message = '') => {
  assert.equal(typeof actual, 'number', message + ' is numeric');
  assert.ok(Number.isFinite(actual), message + ' is finite');
  assert.ok(Math.abs(actual - expected) < 1e-6, `${message}: ${actual} ≠ ${expected}`);
};
const values = (actual, expected) => {
  for (const [key, value] of Object.entries(expected)) near(actual[key], value, key);
};
const sum = array => array.reduce((total, value) => total + value, 0);
const full = raw => E.combined({ ...combined, ...raw }, 'full');
const detail = raw => E.core(E.normalize({ ...itemized, ...raw }));

test('combined split funding keeps the full land expense and reconciles the illustrative down payment', () => {
  const r = full({});
  values(r, { baseCost:582225, construction:454500, holdingCosts:27725,
    landDownPayment:20000, landLoan:80000, constructionLoan:386325, otherLoan:0,
    loan:466325, points:9326.5, interest:59845.04166666667,
    financeCost:69171.54166666667, costBeforeSelling:651396.5416666667,
    sellingCosts:45450, profit:60653.45833333333, totalProjectCash:185071.5416666667 });
  near(r.baseCost - r.construction - r.holdingCosts, 100000, 'full land cost appears exactly once');
  near(r.landLoan + r.constructionLoan + r.otherLoan, r.loan, 'funding components reconcile');
  near(757500 - 45450 - r.loan - r.totalProjectCash, r.profit, 'exit cash minus contributed cash');
});

test('at zero financing cost a down payment changes cash funding, never project profit', () => {
  for (const [landDownPct, expectedLoan, expectedCash] of [[0,486325,95900], [20,466325,115900],
    [50,436325,145900], [100,386325,195900]]) {
    const r = full({ landDownPct, ratePct:0, pointsPct:0 });
    values(r, { landDownPayment:100000 * landDownPct / 100, loan:expectedLoan,
      baseCost:582225, totalProjectCash:expectedCash, profit:129825 });
  }
});

test('construction funding zero preserves the independently specified land advance', () => {
  const r = full({ constructionFundPct:0 });
  values(r, { landLoan:80000, constructionLoan:0, otherLoan:0, loan:80000,
    points:1600, interest:10266.66666666667, profit:117958.33333333333,
    totalProjectCash:514091.6666666667 });
});

test('turning financing off removes every funded component and every financing charge', () => {
  const r = full({ useLoan:false, constructionFundPct:100, otherCostFundPct:100 });
  values(r, { landLoan:0, constructionLoan:0, otherLoan:0, loan:0, landDownPayment:100000,
    points:0, interest:0, financeCost:0, profit:129825, totalProjectCash:582225 });
  const d = detail({ useLoan:false });
  values(d, { loan:0, t0Draw:0, drawPerMonth:0, allInCost:556900, profit:155150 });
  values(d.lines, { points:0, fee:0, interestTotal:0 });
});

test('other-cost funding is explicit and does not add the holding budget a second time', () => {
  const r = full({ otherCostFundPct:50 });
  values(r, { baseCost:582225, holdingCosts:27725, landLoan:80000, constructionLoan:386325,
    otherLoan:13862.5, loan:480187.5, points:9603.75, interest:61624.0625,
    profit:58597.1875, totalProjectCash:173265.3125 });
});

test('percentage and dollar down payments respond differently and predictably to land price changes', () => {
  values(full({ purchasePrice:150000, landDownUnit:'pct', landDownPct:20 }), {
    landDownPayment:30000, landLoan:120000 });
  values(full({ purchasePrice:150000, landDownUnit:'dollars', landDownDollars:20000 }), {
    landDownPayment:20000, landLoan:130000 });
  const pct = full({ landDownUnit:'pct', landDownPct:20 });
  const dollars = full({ landDownUnit:'dollars', landDownDollars:20000 });
  for (const key of ['loan', 'profit', 'totalProjectCash', 'landDownPayment']) near(pct[key], dollars[key], key);
});

test('down payments and funding percentages stay within cost and percentage boundaries', () => {
  for (const [landDownPct, down] of [[-10,0], [0,0], [100,100000], [150,100000]])
    values(full({ landDownPct }), { landDownPayment:down, landLoan:100000-down });
  for (const [landDownDollars, down] of [[-1,0], [0,0], [100000,100000], [250000,100000]])
    values(full({ landDownUnit:'dollars', landDownDollars }), { landDownPayment:down, landLoan:100000-down });
  const zero = full({ constructionFundPct:-10, otherCostFundPct:-10 });
  values(zero, { constructionLoan:0, otherLoan:0, loan:80000 });
  const all = full({ constructionFundPct:150, otherCostFundPct:150 });
  values(all, { constructionLoan:454500, otherLoan:27725, loan:562225 });
});

test('empty or malformed funding inputs normalize to finite, feasible amounts', () => {
  for (const value of ['', null, undefined, 'not-a-number']) {
    const raw = { landDownPct:value, landDownDollars:value, constructionFundPct:value,
      otherCostFundPct:value, purchaseClosingCosts:value };
    for (const landDownUnit of ['pct', 'dollars']) {
      const r = full({ ...raw, landDownUnit });
      for (const key of ['loan', 'landLoan', 'constructionLoan', 'otherLoan', 'landDownPayment',
        'profit', 'totalProjectCash']) assert.ok(Number.isFinite(r[key]), key + ' / ' + String(value));
      assert.ok(r.landDownPayment >= 0 && r.landDownPayment <= 100000);
      assert.ok(r.loan >= 0 && r.loan <= 582225);
      near(r.landDownPayment + r.landLoan, 100000);
    }
  }
});

test('known purchase-closing costs reclassify holding without increasing expense or total cash', () => {
  const unknown = full({});
  assert.equal(unknown.cashForLandClosing, null, 'unknown closing costs cannot imply a complete closing amount');
  for (const purchaseClosingCosts of [0,5000,27725,99999]) {
    const r = full({ purchaseClosingCosts });
    near(r.purchaseClosingCosts, Math.min(27725, purchaseClosingCosts));
    near(r.profit, unknown.profit); near(r.totalProjectCash, unknown.totalProjectCash);
    near(r.cashForLandClosing + r.laterProjectCash, r.totalProjectCash, 'cash timing reconciles');
  }
  const partlyFunded = full({ otherCostFundPct:50, purchaseClosingCosts:5000 });
  values(partlyFunded, { landClosingSubtotal:29603.75, cashForLandClosing:32103.75,
    laterProjectCash:141161.5625, totalProjectCash:173265.3125 });
});

test('zero area in total mode and zero sale value retain valid funding and loss accounting', () => {
  const r = full({ buildableSqft:0, buildUnit:'total', saleUnit:'total' });
  values(r, { construction:454500, arv:757500, landLoan:80000, loan:466325 });
  const zeroSale = full({ salePerSqft:0 });
  values(zeroSale, { arv:0, sellingCosts:0, loan:466325, cashShortfallAtSale:466325,
    profit:-651396.5416666667, totalProjectCash:651396.5416666667 });
  near(zeroSale.cashOnCash, -100);
  assert.equal(zeroSale.margin, null);
});

test('exit cash minus all contributed cash equals profit even when sale cannot repay the facility', () => {
  for (const salePerSqft of [0,100,180,300,400]) {
    const r = full({ salePerSqft }), netSale = salePerSqft * 2525 * 0.94;
    const returned = Math.max(0, netSale - r.loan);
    near(returned - r.totalProjectCash, r.profit);
    near(r.cashShortfallAtSale, Math.max(0, r.loan - netSale));
  }
});

test('legacy overall funding and Quick sample estimates do not change when split settings are edited', () => {
  const old = { ...combined }; delete old.fundingMode;
  const overall = E.combined(old, 'full');
  values(overall, { loan:494891.25, profit:56416.13125, totalProjectCash:160742.61875 });
  for (const fundingMode of ['overall', 'split']) {
    const r = E.combined({ ...combined, fundingMode, landDownPct:90, constructionFundPct:0,
      otherCostFundPct:100, useLoan:false }, 'quick');
    values(r, { loan:494891.25, profit:80335.875, totalProjectCash:136822.875 });
  }
  assert.equal(E.normalize({}).fundingMode, 'overall');
  assert.equal(E.normalize({ fundingMode:'invalid' }).fundingMode, 'overall');
});

test('itemized split draw accounting funds land at closing and construction over build months', () => {
  const r = detail({});
  values(r, { loan:466325, loanBasis:554900, t0Draw:80000, drawPerMonth:193162.5,
    closingMonthCash:32426.5, allInCost:579284.625, totalCost:624734.625,
    profit:132765.375, peakEquity:112959.625 });
  values(r.lines, { hard:454500, buildTotal:454500, buyClosing:2000, carryTotal:400,
    points:9326.5, fee:1000, interestTotal:12058.125 });
  values(r.funding, { landLoan:80000, constructionLoan:386325, otherLoan:0, landDownPayment:20000 });
  for (const [index, expected] of [2731.625,4663.25,4663.25].entries()) near(r.interestByMonth[index], expected);
  for (const [index, expected] of [-32426.5,-36919.125,-38850.75,-4763.25].entries()) near(r.opFlows[index], expected);
  near(r.t0Draw + r.drawPerMonth * 2, r.loan, 'draws exhaust only the facility');
  near(sum(r.flows), 132765.375, 'cashflows reconcile to project profit');
});

test('itemized split funds eligible carrying costs while purchase closing remains cash', () => {
  const r = detail({ otherCostFundPct:100, ratePct:0, pointsPct:0, lenderFee:0 });
  values(r, { loanBasis:554900, loan:466725, t0Draw:80000, drawPerMonth:193362.5,
    closingMonthCash:22100, allInCost:556900, profit:155150 });
  values(r.funding, { landLoan:80000, constructionLoan:386325, otherLoan:400 });
  near(r.t0Draw + r.drawPerMonth * 2, 466725);
  near(sum(r.flows), r.profit);
});

test('itemized LTC and value caps scale every split funding component proportionally', () => {
  const ltc = detail({ ltcPct:50 });
  values(ltc, { loan:277450, loanBasis:554900 });
  values(ltc.funding, { requestedLoan:466325, fundingShortfall:188875,
    landLoan:47597.705462928215, constructionLoan:229852.29453707178,
    otherLoan:0, landDownPayment:52402.294537071785 });
  near(ltc.t0Draw, 47597.705462928215);
  const ltv = detail({ maxLtvPct:40 });
  near(ltv.loan, 303000);
  near(ltv.funding.landLoan / ltv.funding.constructionLoan, 80000 / 386325);
  for (const r of [ltc, ltv]) {
    near(r.funding.landLoan + r.funding.constructionLoan + r.funding.otherLoan, r.loan);
    near(r.t0Draw + r.drawPerMonth * r.buildMonths, r.loan);
    near(sum(r.flows), r.profit);
    assert.ok(r.funding.landDownPayment > 20000, 'cap requires visibly more land cash');
  }
});

test('itemized demolition funding is part of construction, not a second land advance', () => {
  const r = detail({ dealType:'teardown', demoCost:20000, ratePct:0, pointsPct:0, lenderFee:0 });
  values(r, { loan:483325, t0Draw:97000, drawPerMonth:193162.5, closingMonthCash:25100,
    allInCost:576900, profit:135150 });
  values(r.funding, { landLoan:80000, constructionLoan:403325, otherLoan:0, landDownPayment:20000 });
  near(sum(r.flows), 135150);
});

test('legacy itemized funding retains its original basis and allocation when mode metadata is missing', () => {
  const legacy = { ...itemized }; delete legacy.fundingMode;
  const r = E.core(E.normalize(legacy));
  near(r.loanBasis, 554500, 'legacy carry exclusion remains intact');
  near(r.loan, 554500); near(r.t0Draw, 100000); near(r.drawPerMonth, 227250);
  near(sum(r.flows), r.profit);
});

test('fully funded decimal budgets cannot create fictitious equity or a cash return from roundoff', () => {
  for (const [purchasePrice, buildCostPerSqft, buildMonths] of [[0.03,0.31,3], [123456.78,234567.89,7]]) {
    const r = detail({ purchasePrice, buildableSqft:1, buildCostPerSqft, buildMonths, sellMonths:0,
      salePerSqft:1000000, buyClosingPct:0, monthlyCarry:0, ratePct:0, pointsPct:0,
      lenderFee:0, sellingCostPct:0, landDownPct:0, constructionFundPct:100, otherCostFundPct:100 });
    assert.ok(r.peakEquity === 0, 'no positive equity, including floating-point residue');
    assert.ok(r.cashInvested === 0);
    assert.equal(r.coc, null); assert.equal(r.irr, null);
    assert.ok(r.opFlows.every(value => value === 0), 'fully financed costs require no equity');
    near(r.t0Draw + r.drawPerMonth * buildMonths, r.loan);
    near(sum(r.flows), r.profit);
  }
});

test('combined fully funded decimal components require exactly zero cash in both funding modes', () => {
  const fixtures = [
    // Same construction scope with and without a separate demolition line must reconcile equally.
    [71430.77, 103506.56, 7495.42, 3460.62, 185893.37],
    [71430.77, 111001.98, 0, 3460.62, 185893.37],
    [70003.08, 34429.82, 8369.37, 9320.97, 122123.24],
    [62185.39, 261039.46, 6599.42, 3672.57, 333496.84]
  ];
  for (const fundingMode of ['overall', 'split']) {
    for (const [purchasePrice, constructionTotal, demoCost, holdingCosts, expectedCost] of fixtures) {
      const r = full({ fundingMode, purchasePrice, buildUnit:'total', constructionTotal,
        dealType:demoCost ? 'teardown' : 'lot', demoCost, holdingCosts,
        purchaseClosingCosts:holdingCosts, saleUnit:'total', saleTotal:1000000,
        ltcPct:100, landDownPct:0, constructionFundPct:100, otherCostFundPct:100,
        ratePct:0, pointsPct:0, sellingCostPct:0 });
      near(r.loan, expectedCost, fundingMode + ' funds the entire cost');
      near(r.profit, 1000000 - expectedCost, 'profit reconciles to sale less full costs');
      for (const key of ['landDownPayment', 'equityGap', 'equityAndPoints', 'cashBeforeSale',
        'cashShortfallAtSale', 'totalProjectCash', 'cashForLandClosing', 'laterProjectCash']) {
        assert.equal(r[key], 0, fundingMode + ' ' + key + ' must be exactly zero');
      }
      assert.equal(r.cashOnCash, null, 'no investment means cash-on-cash is unavailable');
      assert.equal(r.simpleAnnualReturn, null, 'no investment means annualized return is unavailable');
    }
  }
});

test('combined cash roundoff protection preserves a real one-cent funding gap', () => {
  const r = full({ fundingMode:'split', purchasePrice:71430.77, buildUnit:'total',
    constructionTotal:103506.56, dealType:'teardown', demoCost:7495.42, holdingCosts:3460.62,
    purchaseClosingCosts:3460.62, saleUnit:'total', saleTotal:1000000,
    landDownUnit:'dollars', landDownDollars:0.01, constructionFundPct:100, otherCostFundPct:100,
    ratePct:0, pointsPct:0, sellingCostPct:0 });
  near(r.totalProjectCash, 0.01, 'a genuine cent is retained');
  near(r.cashForLandClosing, 0.01, 'the genuine cash gap is due at land closing');
  near(r.laterProjectCash, 0);
  near(r.profit, 814106.63, 'funding allocation does not change profit');
  assert.ok(Number.isFinite(r.cashOnCash) && r.cashOnCash > 0);
});

test('combined closing-only cash cannot leave a negative later cash requirement from roundoff', () => {
  const r = full({ fundingMode:'split', purchasePrice:97347.77, buildUnit:'total',
    constructionTotal:100000, constructionFundPct:100, landDownPct:20,
    holdingCosts:8920.36, purchaseClosingCosts:8920.36, otherCostFundPct:61.31,
    saleUnit:'total', saleTotal:1000000, ratePct:0, pointsPct:0, sellingCostPct:0 });
  near(r.totalProjectCash, 22920.841284, 'land down plus unfunded closing costs');
  near(r.cashForLandClosing, 22920.841284, 'all required project cash is due at closing');
  assert.equal(r.laterProjectCash, 0, 'fully financed construction has exactly zero later cash need');
});
