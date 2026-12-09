// Funding workflow tests exercise visible controls, displayed results and saved JSON.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const amount = text => Number(String(text).replace(/[^0-9.+-]/g, ''));
const fixture = { _name:'Funding regression sample', costModel:'combined', purchasePrice:100000,
  buildableSqft:2525, constructionCostPerSqft:180, constructionTotal:454500,
  salePerSqft:300, saleTotal:757500, buildUnit:'sqft', saleUnit:'sqft', holdingCosts:null,
  timelineMonths:14, useLoan:true, ltcPct:85, ratePct:11, pointsPct:2,
  sellingCostPct:6, hasPartner:false, fundingMode:'split', landDownUnit:'pct',
  landDownPct:20, landDownDollars:20000, constructionFundPct:85, otherCostFundPct:0,
  purchaseClosingCosts:null };
const detailed = { ...fixture, costModel:'detailed', buildCostPerSqft:180,
  softCostPct:0, contingencyPct:0, permitFees:0, buyClosingPct:2, monthlyCarry:100,
  buildMonths:2, sellMonths:1, ltcPct:100, maxLtvPct:100, ratePct:12, pointsPct:2,
  lenderFee:1000, interestMethod:'draw', includeCarryInBasis:false };

function boot(t, { input = fixture, mode = 'full', local = {} } = {}) {
  const errors = [], blobs = [], copied = [], vc = new VirtualConsole();
  vc.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM(html, { url:'https://math.therichmain.com/', runScripts:'dangerously',
    pretendToBeVisual:true, virtualConsole:vc, beforeParse(w) {
      if (input !== null) w.localStorage.setItem('dmp_last_v1', JSON.stringify(input));
      w.localStorage.setItem('dmp_mode_v1', mode);
      for (const [key, value] of Object.entries(local)) w.localStorage.setItem(key, value);
      w.fetch = () => { throw new Error('External requests forbidden in funding tests'); };
      w.HTMLElement.prototype.scrollIntoView = () => {};
      w.HTMLCanvasElement.prototype.getContext = () => null;
      w.HTMLDialogElement.prototype.showModal = function() { this.setAttribute('open', ''); };
      w.HTMLDialogElement.prototype.close = function() { this.removeAttribute('open'); };
      w.HTMLAnchorElement.prototype.click = () => {};
      w.URL.createObjectURL = blob => { blobs.push(blob); return 'blob:funding-' + blobs.length; };
      w.URL.revokeObjectURL = () => {};
      Object.defineProperty(w.navigator, 'clipboard', { value:{ writeText:async text => copied.push(text) } });
    } });
  const w = dom.window, doc = w.document;
  const get = id => { const el = doc.getElementById(id); assert.ok(el, id + ' exists'); return el; };
  t.after(() => { w.close(); assert.deepEqual(errors, [], 'no unhandled page errors'); });
  const inputValue = (id, value) => {
    const el = get(id); el.focus(); el.value = String(value);
    el.dispatchEvent(new w.Event('input', { bubbles:true }));
    if (doc.activeElement === el) el.blur(); else el.dispatchEvent(new w.Event('blur'));
  };
  const selectValue = (id, value) => {
    const el = get(id); el.value = value;
    el.dispatchEvent(new w.Event('change', { bubbles:true }));
  };
  const choose = selector => { const el = doc.querySelector(selector); assert.ok(el, selector); el.click(); };
  const visible = el => {
    for (let current = el; current; current = current.parentElement)
      if (current.hidden || w.getComputedStyle(current).display === 'none') return false;
    return Boolean(el);
  };
  const imported = async data => {
    Object.defineProperty(get('importFile'), 'files', { configurable:true,
      value:[new w.File([JSON.stringify(data)], 'funding.json', { type:'application/json' })] });
    get('importFile').dispatchEvent(new w.Event('change')); await pause(30);
  };
  const exported = async () => {
    get('btnExport').click();
    return new Promise((resolve, reject) => {
      const reader = new w.FileReader(); reader.onerror = reject;
      reader.onload = () => resolve(JSON.parse(reader.result)); reader.readAsText(blobs.at(-1));
    });
  };
  return { w, doc, get, input:inputValue, select:selectValue, visible, copied, imported, exported,
    click:id => get(id).click(), value:id => amount(get(id).value), money:id => amount(get(id).textContent),
    checked:(id, value) => { if (get(id).checked !== value) get(id).click(); },
    mode:value => choose('#segMode [data-mode="' + value + '"]'),
    model:value => choose('#segCostModel [data-cost-model="' + value + '"]'),
    unit:(kind, value) => choose('#cb' + kind + 'Unit [data-unit="' + value + '"]'),
    tab:value => choose('#segTab [data-tab="' + value + '"]'),
    storage:() => Object.fromEntries(Object.keys(w.localStorage).map(key => [key, w.localStorage.getItem(key)])),
    draft:() => JSON.parse(w.localStorage.getItem('dmp_last_v1')) };
}

test('split funding shows land down payment separately from whole-project cash and profit', t => {
  const b = boot(t);
  assert.equal(b.get('cbFundingMode').value, 'split');
  assert.equal(b.value('cbLandDown'), 20);
  assert.equal(b.money('cbLandDownPayment'), 20000);
  assert.equal(b.money('cbLandLoan'), 80000);
  assert.equal(b.money('cbProfit'), 60653);
  assert.equal(b.money('cbCash'), 185072);
  assert.match(b.get('cbFundingBreakdown').textContent, /386,325/);
  assert.match(b.get('cbCashForLandClosing').textContent, /unknown|—|not known/i);
  assert.doesNotMatch(b.get('cbFundingBreakdown').textContent, /NaN|Infinity|undefined/);
});

test('first split selection carries over the existing overall financing assumptions', t => {
  const legacy = { ...fixture, fundingMode:'overall', fundingConfigured:false };
  const b = boot(t, { input:legacy });
  assert.equal(b.money('cbProfit'), 56416); assert.equal(b.money('cbCash'), 160743);
  b.select('cbFundingMode', 'split');
  assert.equal(b.value('cbLandDown'), 15);
  assert.equal(b.value('cbConstructionFundPct'), 85); assert.equal(b.value('cbOtherCostFundPct'), 85);
  assert.equal(b.money('cbProfit'), 56416); assert.equal(b.money('cbCash'), 160743);
  b.input('cbLandDown', 20); b.input('cbOtherCostFundPct', 0);
  assert.equal(b.money('cbLandDownPayment'), 20000); assert.equal(b.money('cbProfit'), 60653);
});

test('down-payment unit conversion preserves cash and subsequent price edits honor the selected unit', t => {
  const b = boot(t), profit = b.money('cbProfit');
  b.select('cbLandDownUnit', 'dollars'); assert.equal(b.value('cbLandDown'), 20000);
  assert.equal(b.money('cbProfit'), profit);
  b.input('cbPurchasePrice', 150000);
  assert.equal(b.money('cbLandDownPayment'), 20000); assert.equal(b.money('cbLandLoan'), 130000);
  b.select('cbLandDownUnit', 'pct');
  assert.ok(Math.abs(b.value('cbLandDown') - 13.3333333333333) < 0.01);
  assert.equal(b.money('cbLandDownPayment'), 20000);
  b.input('cbLandDown', 20);
  assert.equal(b.money('cbLandDownPayment'), 30000); assert.equal(b.money('cbLandLoan'), 120000);
  b.input('cbPurchasePrice', 100000);
  assert.equal(b.money('cbLandDownPayment'), 20000); assert.equal(b.money('cbLandLoan'), 80000);
});

test('cash construction does not silently erase land financing; financing off removes both', t => {
  const b = boot(t); b.input('cbConstructionFundPct', 0);
  assert.equal(b.money('cbLandLoan'), 80000);
  assert.equal(b.money('cbProfit'), 117958); assert.equal(b.money('cbCash'), 514092);
  b.checked('cbUseLoan', false);
  assert.equal(b.money('cbLandLoan'), 0); assert.equal(b.money('cbLandDownPayment'), 100000);
  assert.equal(b.money('cbProfit'), 129825); assert.equal(b.money('cbCash'), 582225);
  b.checked('cbUseLoan', true);
  assert.equal(b.value('cbConstructionFundPct'), 0); assert.equal(b.value('cbLandDown'), 20);
  assert.equal(b.money('cbLandLoan'), 80000); assert.equal(b.money('cbCash'), 514092);
});

test('known closing costs are a holding allocation, not a second expense or the total project cash', t => {
  const b = boot(t), profit = b.money('cbProfit'), cash = b.money('cbCash');
  b.input('cbPurchaseClosingCosts', 0);
  assert.equal(b.money('cbCashForLandClosing'), 29327);
  b.input('cbPurchaseClosingCosts', 5000);
  assert.equal(b.money('cbCashForLandClosing'), 34327);
  assert.equal(b.money('cbLaterProjectCash'), 150745);
  assert.equal(b.money('cbProfit'), profit); assert.equal(b.money('cbCash'), cash);
  b.input('cbOtherCostFundPct', 50);
  assert.equal(b.money('cbCashForLandClosing'), 32104); assert.equal(b.money('cbLaterProjectCash'), 141162);
  assert.equal(b.money('cbCash'), 173265);
  b.input('cbPurchaseClosingCosts', 99999);
  assert.equal(b.value('cbPurchaseClosingCosts'), 27725, 'allocation visibly limited to the budget containing it');
  b.input('cbPurchaseClosingCosts', '');
  assert.match(b.get('cbCashForLandClosing').textContent, /unknown|—|not known/i);
});

test('Full split settings survive Quick, mode and construction-unit roundtrips', t => {
  const b = boot(t); b.select('cbLandDownUnit', 'dollars'); b.input('cbLandDown', 25000);
  b.input('cbConstructionFundPct', 70); b.input('cbOtherCostFundPct', 25);
  b.input('cbPurchaseClosingCosts', 5000);
  const profit = b.money('cbProfit'), cash = b.money('cbCash');
  b.mode('quick'); assert.equal(b.money('cbProfit'), 80336); assert.equal(b.money('cbCash'), 136823);
  b.mode('full');
  assert.equal(b.get('cbFundingMode').value, 'split'); assert.equal(b.get('cbLandDownUnit').value, 'dollars');
  assert.equal(b.value('cbLandDown'), 25000); assert.equal(b.value('cbConstructionFundPct'), 70);
  assert.equal(b.value('cbOtherCostFundPct'), 25); assert.equal(b.value('cbPurchaseClosingCosts'), 5000);
  assert.equal(b.money('cbProfit'), profit); assert.equal(b.money('cbCash'), cash);
  b.unit('Build', 'total'); b.unit('Sale', 'total');
  assert.equal(b.money('cbProfit'), profit); assert.equal(b.money('cbCash'), cash);
  b.unit('Build', 'sqft'); b.unit('Sale', 'sqft');
  assert.equal(b.money('cbProfit'), profit);
  b.mode('budget'); b.mode('full');
  assert.equal(b.money('cbProfit'), profit); assert.equal(b.money('cbCash'), cash);
});

test('funding metadata and calculated snapshots survive draft, saved deals, export and import', async t => {
  const b = boot(t); b.select('cbLandDownUnit', 'dollars'); b.input('cbPurchaseClosingCosts', 5000);
  const verify = state => {
    for (const [key, value] of Object.entries({ fundingMode:'split', landDownUnit:'dollars',
      landDownDollars:20000, constructionFundPct:85, otherCostFundPct:0, purchaseClosingCosts:5000 }))
      assert.equal(state[key], value, key);
  };
  verify(b.draft());
  const reload = boot(t, { local:b.storage() }); verify(reload.draft());
  assert.equal(reload.money('cbLandDownPayment'), 20000); assert.equal(reload.money('cbCashForLandClosing'), 34327);
  b.click('btnSave');
  const saved = JSON.parse(b.w.localStorage.getItem('dmp_deals_v1'))[0]; verify(saved.inputs);
  assert.ok(Math.abs(saved.snap.profit - 60653.45833333333) < 1e-6);
  assert.ok(Math.abs(saved.snap.cash - 185071.5416666667) < 1e-6);
  const exported = await b.exported(); verify(exported.inputs);
  b.input('cbLandDown', 80000); b.select('cbFundingMode', 'overall');
  b.click('btnSaved'); b.get('savedList').querySelector('[data-load]').click();
  verify(b.draft()); assert.equal(b.money('cbLandDownPayment'), 20000);
  b.click('btnReset'); await b.imported(exported); verify(b.draft());
  assert.equal(b.money('cbProfit'), 60653); assert.equal(b.money('cbCashForLandClosing'), 34327);
});

test('legacy data and reset use overall financing without assigning an illustrative down payment as fact', async t => {
  const legacy = { ...fixture };
  for (const key of ['fundingMode','fundingConfigured','landDownUnit','landDownPct','landDownDollars',
    'constructionFundPct','otherCostFundPct','purchaseClosingCosts']) delete legacy[key];
  const b = boot(t, { input:legacy });
  assert.equal(b.get('cbFundingMode').value, 'overall');
  assert.equal(b.money('cbProfit'), 56416); assert.equal(b.money('cbCash'), 160743);
  b.select('cbFundingMode', 'split'); b.input('cbLandDown', 20);
  await b.imported({ version:2, mode:'full', inputs:legacy });
  assert.equal(b.get('cbFundingMode').value, 'overall'); assert.equal(b.money('cbProfit'), 56416);
  b.click('btnReset'); b.mode('full'); assert.equal(b.get('cbFundingMode').value, 'overall');
  assert.match(b.get('cbCashForLandClosing').textContent, /unknown|—|not known/i);
});

test('funding boundary corrections are visible and an empty input cannot silently change the calculation', t => {
  const b = boot(t);
  b.input('cbLandDown', -10); assert.equal(b.value('cbLandDown'), 0); assert.equal(b.money('cbLandDownPayment'), 0);
  b.input('cbLandDown', 150); assert.equal(b.value('cbLandDown'), 100); assert.equal(b.money('cbLandDownPayment'), 100000);
  b.select('cbLandDownUnit', 'dollars'); b.input('cbLandDown', 200000);
  assert.equal(b.value('cbLandDown'), 100000); assert.equal(b.money('cbLandLoan'), 0);
  b.input('cbLandDown', 20000); const cash = b.money('cbCash'); b.input('cbLandDown', '');
  assert.equal(b.value('cbLandDown'), 20000); assert.equal(b.money('cbCash'), cash);
  b.input('cbConstructionFundPct', -1); assert.equal(b.value('cbConstructionFundPct'), 0);
  b.input('cbOtherCostFundPct', 200); assert.equal(b.value('cbOtherCostFundPct'), 100);
  assert.doesNotMatch(b.get('combinedView').textContent, /NaN|Infinity|undefined/);
});

test('zero land and total-mode zero area cannot manufacture a down payment or invalid ratio', t => {
  const b = boot(t); b.unit('Build', 'total'); b.unit('Sale', 'total');
  b.input('cbPurchasePrice', 0); b.input('cbSqft', 0);
  assert.equal(b.money('cbLandDownPayment'), 0); assert.equal(b.money('cbLandLoan'), 0);
  b.select('cbLandDownUnit', 'dollars'); b.input('cbLandDown', 20000);
  assert.equal(b.value('cbLandDown'), 0); assert.equal(b.money('cbLandDownPayment'), 0);
  assert.doesNotMatch(b.get('combinedView').textContent, /NaN|Infinity|undefined/);
  b.select('cbLandDownUnit', 'pct');
  assert.ok(Number.isFinite(b.value('cbLandDown')));
});

test('itemized split funding shows the real closing month cash and additional cash caused by caps', t => {
  const b = boot(t, { input:detailed });
  assert.equal(b.get('fundingMode').value, 'split'); assert.equal(b.value('landDown'), 20);
  assert.equal(b.money('closingMonthCash'), 32427); assert.equal(b.money('kProfit'), 132765);
  for (const amount of ['20,000','80,000','386,325']) assert.ok(b.get('fundingBreakdown').textContent.includes(amount));
  b.input('ltcPct', 50);
  assert.match(b.get('fundingBreakdown').textContent, /52,402/);
  assert.match(b.get('fundingBreakdown').textContent, /cap|limit|additional|shortfall/i);
  b.select('landDownUnit', 'dollars'); assert.equal(b.value('landDown'), 20000, 'requested amount stays separate from capped actual cash');
  b.input('purchasePrice', 150000); assert.equal(b.value('landDown'), 20000);
  assert.doesNotMatch(b.get('fundingBreakdown').textContent, /NaN|Infinity|undefined/);
});

test('itemized funding fields persist across modes and preserve all existing downstream scopes', async t => {
  const b = boot(t, { input:detailed });
  b.select('landDownUnit', 'dollars'); b.input('landDown', 25000);
  b.input('constructionFundPct', 70); b.input('otherCostFundPct', 25);
  const profit = b.money('kProfit'), closing = b.money('closingMonthCash');
  b.mode('quick'); b.mode('full');
  assert.equal(b.get('fundingMode').value, 'split'); assert.equal(b.value('landDown'), 25000);
  assert.equal(b.value('constructionFundPct'), 70); assert.equal(b.value('otherCostFundPct'), 25);
  assert.equal(b.money('kProfit'), profit); assert.equal(b.money('closingMonthCash'), closing);
  b.click('btnSave'); const exported = await b.exported();
  b.click('btnReset'); await b.imported(exported);
  assert.equal(b.money('kProfit'), profit); assert.equal(b.money('closingMonthCash'), closing);
  b.tab('loi'); assert.equal(b.value('oPrice'), 100000, 'loan funding is never the offer price');
  b.tab('contract'); assert.ok(b.visible(b.get('contractView')));
  b.tab('lender'); assert.ok(b.visible(b.get('lenderView')));
});

test('land-budget comparison does not rewrite down payment, purchase price or financing', t => {
  const b = boot(t), profit = b.money('cbProfit'), cash = b.money('cbCash');
  for (const percentage of [0,15,20,50]) {
    b.input('cbLandSlider', percentage);
    assert.equal(b.money('cbLandDownPayment'), 20000); assert.equal(b.money('cbLandLoan'), 80000);
    assert.equal(b.value('cbPurchasePrice'), 100000); assert.equal(b.money('cbProfit'), profit);
    assert.equal(b.money('cbCash'), cash);
  }
});

test('copied summary states land funding and total project cash as separate amounts', async t => {
  const b = boot(t); b.input('cbPurchaseClosingCosts', 5000); b.click('btnCopy'); await pause(0);
  const text = b.copied.at(-1);
  for (const value of ['$20,000','$80,000','$60,653','$185,072','$34,327'])
    assert.ok(text.includes(value), 'summary includes ' + value);
  assert.match(text, /land.*(?:down|cash)|(?:down|cash).*land/i);
  assert.match(text, /total project cash/i);
  assert.doesNotMatch(text, /NaN|Infinity|undefined/);
});

test('itemized partner summary distinguishes personal peak cash from whole-project closing cash', async t => {
  const b = boot(t, { input:{ ...detailed, hasPartner:true, myCashShare:20, myProfitShare:20 } });
  b.click('btnCopy'); await pause(0);
  const personal = b.copied.at(-1);
  assert.match(personal, /Your estimated peak cash \$22,592/);
  assert.match(personal, /Whole-project closing month cash \$32,427/);
  assert.doesNotMatch(personal, /Estimated peak project cash \$22,592/);
  b.click('swPartner'); b.click('btnCopy'); await pause(0);
  const project = b.copied.at(-1);
  assert.match(project, /Estimated peak project cash \$112,960/);
  assert.match(project, /Whole-project closing month cash \$32,427/);
  assert.doesNotMatch(project, /Your estimated peak cash/);
});
