// End-to-end local UI regressions for the combined construction-budget model.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const amount = text => Number(String(text).replace(/[^0-9.+-]/g, ''));
const fixture = { _name:'Combined regression sample', costModel:'combined', purchasePrice:100000,
  buildableSqft:2525, constructionCostPerSqft:180, constructionTotal:454500,
  salePerSqft:300, saleTotal:757500, buildUnit:'sqft', saleUnit:'sqft', dealType:'lot',
  demoCost:60000, holdingCosts:null, timelineMonths:14, useLoan:true, ltcPct:85,
  ratePct:11, pointsPct:2, sellingCostPct:6, hasPartner:true, myProfitShare:20, landBudgetPct:20 };

function boot(t, { input = fixture, mode = 'quick', local = {} } = {}) {
  const errors = [], copied = [], blobs = [], vc = new VirtualConsole();
  vc.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM(html, { url:'https://math.therichmain.com/', runScripts:'dangerously',
    pretendToBeVisual:true, virtualConsole:vc, beforeParse(w) {
      if (input !== null) w.localStorage.setItem('dmp_last_v1', JSON.stringify(input));
      w.localStorage.setItem('dmp_mode_v1', mode);
      for (const [key, value] of Object.entries(local)) w.localStorage.setItem(key, value);
      w.fetch = () => { throw new Error('External requests forbidden in combined workflow tests'); };
      w.HTMLElement.prototype.scrollIntoView = () => {};
      w.HTMLCanvasElement.prototype.getContext = () => null;
      w.HTMLDialogElement.prototype.showModal = function() { this.setAttribute('open', ''); };
      w.HTMLDialogElement.prototype.close = function() { this.removeAttribute('open'); };
      w.HTMLAnchorElement.prototype.click = () => {};
      w.URL.createObjectURL = blob => { blobs.push(blob); return 'blob:combined-' + blobs.length; };
      w.URL.revokeObjectURL = () => {};
      Object.defineProperty(w.navigator, 'clipboard', { value:{ writeText:async text => copied.push(text) } });
    } });
  const w = dom.window, doc = w.document;
  const get = id => { const el = doc.getElementById(id); assert.ok(el, id + ' exists'); return el; };
  t.after(() => { w.close(); assert.deepEqual(errors, [], 'no unhandled page errors'); });
  const inputValue = (id, value) => {
    const el = get(id); el.focus(); el.value = String(value);
    el.dispatchEvent(new w.Event('input', { bubbles:true }));
    el.dispatchEvent(new w.Event('change', { bubbles:true }));
    if (doc.activeElement === el) el.blur(); else el.dispatchEvent(new w.Event('blur'));
  };
  const visible = el => {
    for (let current = el; current; current = current.parentElement)
      if (current.hidden || w.getComputedStyle(current).display === 'none') return false;
    return Boolean(el);
  };
  const imported = async data => {
    Object.defineProperty(get('importFile'), 'files', { configurable:true,
      value:[new w.File([JSON.stringify(data)], 'combined.json', { type:'application/json' })] });
    get('importFile').dispatchEvent(new w.Event('change')); await pause(30);
  };
  const exported = async () => {
    get('btnExport').click();
    return new Promise((resolve, reject) => {
      const reader = new w.FileReader(); reader.onerror = reject;
      reader.onload = () => resolve(JSON.parse(reader.result)); reader.readAsText(blobs.at(-1));
    });
  };
  const select = selector => { const el = doc.querySelector(selector); assert.ok(el, selector); el.click(); };
  return { w, doc, get, visible, input:inputValue, imported, exported, copied,
    click:id => get(id).click(), value:id => amount(get(id).value), money:id => amount(get(id).textContent),
    checked:(id, value) => { if (get(id).checked !== value) get(id).click(); },
    mode:value => select('#segMode [data-mode="' + value + '"]'),
    model:value => select('#segCostModel [data-cost-model="' + value + '"]'),
    unit:(kind, value) => select('#cb' + kind + 'Unit [data-unit="' + value + '"]'),
    tab:value => select('#segTab [data-tab="' + value + '"]'),
    type:value => select('#segType [data-type="' + value + '"]'),
    draft:() => JSON.parse(w.localStorage.getItem('dmp_last_v1')),
    storage:() => Object.fromEntries(Object.keys(w.localStorage).map(key => [key, w.localStorage.getItem(key)])) };
}

test('fresh and reset deals use combined scope; legacy drafts stay detailed', t => {
  const fresh = boot(t, { input:null });
  assert.ok(fresh.visible(fresh.get('combinedView')));
  assert.equal(fresh.draft().costModel, 'combined');
  fresh.model('detailed'); fresh.click('btnReset');
  assert.ok(fresh.visible(fresh.get('combinedView')));
  assert.equal(fresh.draft().costModel, 'combined');
  const legacy = boot(t, { input:{ purchasePrice:100000, buildableSqft:2525,
    buildCostPerSqft:185, salePerSqft:300 }, mode:'full' });
  assert.ok(legacy.visible(legacy.get('detailedView')));
  assert.equal(legacy.draft().costModel, 'detailed');
  assert.equal(legacy.value('buildCostPerSqft'), 185);
});

test('Quick and Full show the independently calculated profit and all modeled cash', t => {
  const b = boot(t);
  assert.equal(b.money('cbProfit'), 80336);
  assert.equal(b.money('cbCash'), 136823);
  assert.equal(b.money('cbCostBeforeSelling'), 631714);
  assert.ok(Math.abs(b.money('cbReturn') - 58.71523676) < 0.51);
  assert.match(b.get('cbCashBreakdown').textContent, /97,232/);
  b.mode('full');
  assert.equal(b.money('cbProfit'), 56416);
  assert.equal(b.money('cbCash'), 160743);
  assert.equal(b.money('cbCostBeforeSelling'), 655634);
  assert.ok(Math.abs(b.money('cbReturn') - 30.08329981) < 0.51);
  assert.match(b.get('combinedView').textContent, /simple annual/i);
  assert.doesNotMatch(b.get('combinedView').textContent, /NaN|Infinity|undefined/);
  assert.match(b.get('cbBreakdown').textContent, /45,450/);
});

test('construction and sale unit toggles convert the current amount instead of recalling stale totals', t => {
  const b = boot(t);
  b.unit('Build', 'total'); assert.equal(b.value('cbBuildCost'), 454500);
  b.unit('Sale', 'total'); assert.equal(b.value('cbSalePrice'), 757500);
  assert.equal(b.money('cbProfit'), 80336);
  b.input('cbSqft', 2000);
  assert.equal(b.value('cbBuildCost'), 454500); assert.equal(b.value('cbSalePrice'), 757500);
  assert.equal(b.money('cbProfit'), 80336, 'total amounts remain fixed when area changes');
  b.unit('Build', 'sqft'); assert.equal(b.value('cbBuildCost'), 227.25);
  b.unit('Sale', 'sqft'); assert.equal(b.value('cbSalePrice'), 378.75);
  assert.equal(b.money('cbProfit'), 80336);
  b.input('cbBuildCost', 200); b.unit('Build', 'total'); assert.equal(b.value('cbBuildCost'), 400000);
  b.input('cbSalePrice', 350); b.unit('Sale', 'total'); assert.equal(b.value('cbSalePrice'), 700000);
  assert.equal(b.money('cbProfit'), 88375);
});

test('zero area cannot hide a positive effective area or produce infinite unit conversion', t => {
  const b = boot(t);
  b.unit('Build', 'total'); b.unit('Sale', 'total');
  b.input('cbSqft', 0);
  assert.equal(b.value('cbSqft'), b.draft().buildableSqft, 'displayed and effective area agree');
  assert.doesNotMatch(b.get('combinedView').textContent, /NaN|Infinity|undefined/);
  b.input('cbBuildCost', 454500); b.input('cbSalePrice', 757500);
  assert.equal(b.money('cbProfit'), 80336, 'total amounts do not require an area');
  b.unit('Build', 'sqft'); b.unit('Sale', 'sqft');
  assert.equal(b.draft().buildUnit, 'total'); assert.equal(b.draft().saleUnit, 'total');
  assert.equal(b.money('cbProfit'), 80336, 'invalid conversion preserves the entered totals');
  assert.ok(Number.isFinite(b.value('cbBuildCost')) && Number.isFinite(b.value('cbSalePrice')));
  assert.doesNotMatch(b.get('combinedView').textContent, /NaN|Infinity|undefined/);
});

test('unit roundtrips preserve non-terminating per-foot conversions without dollar drift', t => {
  const b = boot(t);
  b.unit('Build', 'total'); b.unit('Sale', 'total');
  b.input('cbBuildCost', 500001); b.input('cbSalePrice', 800003);
  const profit = b.money('cbProfit'), cash = b.money('cbCash');
  for (let i = 0; i < 3; i++) {
    b.unit('Build', 'sqft'); b.unit('Sale', 'sqft');
    assert.equal(b.money('cbProfit'), profit); assert.equal(b.money('cbCash'), cash);
    b.unit('Build', 'total'); b.unit('Sale', 'total');
    assert.equal(b.value('cbBuildCost'), 500001); assert.equal(b.value('cbSalePrice'), 800003);
  }
});

test('Full demolition override survives type changes and Quick uses only its disclosed sample', t => {
  const b = boot(t, { mode:'full' });
  const choose = type => b.doc.querySelector('#cbType [data-type="' + type + '"]').click();
  choose('teardown'); b.input('cbDemoCost', 80000);
  const profit = b.money('cbProfit');
  choose('lot'); assert.equal(b.money('cbProfit'), 56416);
  choose('teardown'); assert.equal(b.value('cbDemoCost'), 80000); assert.equal(b.money('cbProfit'), profit);
  b.mode('quick'); assert.equal(b.money('cbProfit'), 15236); assert.equal(b.value('cbDemoCost'), 60000);
  b.mode('full'); assert.equal(b.value('cbDemoCost'), 80000); assert.equal(b.money('cbProfit'), profit);
});

test('Full overrides survive primary-input edits and the roundtrip through fixed Quick assumptions', t => {
  const b = boot(t, { mode:'full' });
  b.input('cbHoldingCosts', 10000); b.input('cbTimeline', 21);
  b.input('cbLtc', 70); b.input('cbRate', 8); b.input('cbPoints', 1); b.input('cbSellingCostPct', 5);
  b.checked('cbUseLoan', false);
  b.input('cbPurchasePrice', 110000); b.input('cbSqft', 2600);
  assert.equal(b.value('cbHoldingCosts'), 10000);
  b.mode('quick');
  assert.equal(b.money('cbProfit'), 74714); // 780000 − 606900 − 51586.50 − 46800.
  b.mode('full');
  assert.equal(b.value('cbHoldingCosts'), 10000); assert.equal(b.value('cbTimeline'), 21);
  assert.equal(b.value('cbLtc'), 70); assert.equal(b.value('cbRate'), 8); assert.equal(b.value('cbPoints'), 1);
  assert.equal(b.value('cbSellingCostPct'), 5); assert.equal(b.get('cbUseLoan').checked, false);
  assert.equal(b.money('cbProfit'), 153000); // 780000 − 110000 − 468000 − 10000 − 39000.
});

test('partner percentage changes allocation only and disabling it restores all profit to the owner', t => {
  const b = boot(t), profit = b.money('cbProfit'), cash = b.money('cbCash');
  for (const [share, mine, partner] of [[0,0,80336], [20,16067,64269], [50,40168,40168], [100,80336,0]]) {
    b.input('cbProfitShare', share);
    assert.equal(b.money('cbMyProfit'), mine); assert.equal(b.money('cbPartnerProfit'), partner);
    assert.equal(b.money('cbProfit'), profit); assert.equal(b.money('cbCash'), cash);
  }
  b.input('cbProfitShare', 20); b.checked('cbPartner', false);
  assert.equal(b.draft().myProfitShare, 20, 'disabling a partner keeps the selected share');
  assert.equal(b.draft().hasPartner, false);
  b.checked('cbPartner', true); assert.equal(b.value('cbProfitShare'), 20);
});

test('the 0–50% land slider never rewrites actual purchase, profit or LOI offer', t => {
  const b = boot(t), slider = b.get('cbLandSlider');
  assert.equal(slider.type, 'range'); assert.equal(slider.min, '0'); assert.equal(slider.max, '50');
  assert.equal(Number(slider.step), 0.5);
  assert.ok(slider.labels.length || slider.getAttribute('aria-label'));
  for (const percentage of [0,15,20,30,50]) {
    b.input('cbLandSlider', percentage);
    assert.equal(b.draft().landBudgetPct, percentage);
    assert.equal(b.value('cbPurchasePrice'), 100000); assert.equal(b.money('cbProfit'), 80336);
    b.tab('loi'); assert.equal(b.value('oPrice'), 100000); b.tab('spec');
  }
  b.mode('full'); assert.equal(b.value('cbLandSlider'), 50);
  b.model('detailed'); assert.equal(b.value('landBudgetSlider'), 50);
  b.model('combined'); assert.equal(b.value('cbLandSlider'), 50);
});

test('combined units and full overrides survive draft reload, saved deals, export and import', async t => {
  const b = boot(t, { mode:'full' });
  b.unit('Build', 'total'); b.unit('Sale', 'total');
  b.input('cbHoldingCosts', 10000); b.input('cbTimeline', 21); b.input('cbLandSlider', 30);
  b.input('cbLtc', 70); b.input('cbSellingCostPct', 5);
  const expectedProfit = b.money('cbProfit'), expectedCash = b.money('cbCash');
  const fields = { costModel:'combined', buildUnit:'total', saleUnit:'total', constructionTotal:454500,
    saleTotal:757500, holdingCosts:10000, timelineMonths:21, ltcPct:70,
    sellingCostPct:5, landBudgetPct:30 };
  const verifyState = state => { for (const [key, value] of Object.entries(fields)) assert.equal(state[key], value, key); };
  verifyState(b.draft());
  const reload = boot(t, { local:b.storage() }); verifyState(reload.draft());
  assert.equal(reload.money('cbProfit'), expectedProfit); assert.equal(reload.money('cbCash'), expectedCash);
  b.click('btnSave');
  const saved = JSON.parse(b.w.localStorage.getItem('dmp_deals_v1'))[0];
  assert.equal(saved.mode, 'full'); verifyState(saved.inputs);
  assert.ok(Math.abs(saved.snap.profit - 71155.625) < 1e-7, 'saved profit includes entered Full costs');
  assert.ok(Math.abs(saved.snap.cash - 253319.375) < 1e-7, 'saved cash includes remaining interest');
  const exported = await b.exported(); assert.equal(exported.mode, 'full'); verifyState(exported.inputs);
  b.input('cbBuildCost', 900000); b.mode('quick');
  b.click('btnSaved'); b.get('savedList').querySelector('[data-load]').click();
  verifyState(b.draft()); assert.equal(b.money('cbProfit'), expectedProfit);
  b.click('btnReset'); await b.imported(exported); verifyState(b.draft());
  assert.equal(b.money('cbProfit'), expectedProfit); assert.equal(b.money('cbCash'), expectedCash);
});

test('legacy saved files and imports select detailed costs, preserving the prior budget mode', async t => {
  const legacy = { _name:'Legacy itemized estimate', purchasePrice:100000, buildableSqft:2525,
    buildCostPerSqft:185, allInCostPerSqft:190, salePerSqft:300, sellingCostPct:6 };
  const b = boot(t);
  await b.imported({ version:2, mode:'full', inputs:legacy });
  assert.equal(b.draft().costModel, 'detailed'); assert.ok(b.visible(b.get('detailedView')));
  assert.equal(b.value('buildCostPerSqft'), 185);
  b.click('btnSave');
  const oldSavedDeals = JSON.parse(b.w.localStorage.getItem('dmp_deals_v1'));
  delete oldSavedDeals[0].inputs.costModel;
  await b.imported({ version:2, mode:'budget', inputs:legacy });
  assert.ok(b.visible(b.get('budgetResults')));
  assert.equal(b.money('budgetProfit'), 232300); // Complete budget remains a different scope.
  assert.equal(b.value('allInCostPerSqft'), 190);
  const savedLegacy = boot(t, { local:{ dmp_deals_v1:JSON.stringify(oldSavedDeals) } });
  savedLegacy.click('btnSaved'); savedLegacy.get('savedList').querySelector('[data-load]').click();
  assert.equal(savedLegacy.draft().costModel, 'detailed');
  assert.equal(savedLegacy.value('buildCostPerSqft'), 185);
});

test('GC and lender cannot treat a combined hard-and-soft budget as itemized hard costs', t => {
  for (const tab of ['contract', 'lender']) {
    const b = boot(t); b.tab(tab);
    assert.ok(b.visible(b.get('budgetToolNotice')), tab + ' explains missing breakdown');
    assert.ok(!b.visible(b.get(tab + 'View')), tab + ' cannot silently double-count combined scope');
    assert.match(b.get('budgetToolNotice').textContent, /breakdown|itemized|detailed/i);
    b.click('budgetToFull');
    assert.equal(b.draft().costModel, 'detailed');
    assert.equal(b.w.localStorage.getItem('dmp_mode_v1'), 'full');
    assert.ok(b.visible(b.get('detailedView')));
    b.tab(tab); assert.ok(b.visible(b.get(tab + 'View')));
  }
});

test('combined total-sale mode feeds the actual purchase and finished value into LOI', t => {
  const b = boot(t); b.unit('Sale', 'total'); b.input('cbSalePrice', 800000);
  b.input('cbLandSlider', 50); b.tab('loi');
  assert.ok(b.visible(b.get('loiView')) && !b.visible(b.get('budgetToolNotice')));
  assert.equal(b.value('oPrice'), 100000);
  assert.match(b.get('oLetter').textContent, /Purchase price\. \$100,000/);
  assert.match(b.get('oOut').textContent, /Land vs\. finished value12\.5%/);
});

test('total-sale LOI and combined totals remain usable at zero area', t => {
  const b = boot(t); b.unit('Build', 'total'); b.unit('Sale', 'total');
  b.input('cbSalePrice', 800000); b.input('cbSqft', 0); b.tab('loi');
  assert.equal(b.value('oPrice'), 100000);
  assert.match(b.get('oOut').textContent, /Land vs\. finished value12\.5%/);
  assert.doesNotMatch(b.get('oOut').textContent, /NaN|Infinity|undefined/);
  b.tab('spec'); b.mode('full');
  assert.equal(b.draft().buildableSqft, 0);
  assert.equal(b.money('cbProfit'), 96366);
});

test('changing to complete-budget mode with zero area cannot render invalid per-foot math', t => {
  const b = boot(t); b.input('cbSqft', 0); b.mode('budget');
  assert.doesNotMatch(b.get('budgetResults').textContent, /NaN|Infinity|undefined/);
  assert.equal(b.value('buildableSqft'), b.draft().buildableSqft);
});

test('cost-model switches preserve independently entered hard cost and combined construction quote', t => {
  const b = boot(t, { mode:'full' });
  b.input('cbHoldingCosts', 10000); b.input('cbTimeline', 21); b.unit('Build', 'total');
  b.input('cbBuildCost', 500001); b.unit('Sale', 'total'); b.input('cbSalePrice', 800003);
  const profit = b.money('cbProfit');
  b.model('detailed'); b.input('buildCostPerSqft', 175);
  b.model('combined');
  assert.equal(b.draft().buildUnit, 'total'); assert.equal(b.draft().saleUnit, 'total');
  assert.equal(b.value('cbBuildCost'), 500001); assert.equal(b.value('cbSalePrice'), 800003);
  assert.equal(b.value('cbHoldingCosts'), 10000); assert.equal(b.value('cbTimeline'), 21);
  assert.equal(b.money('cbProfit'), profit);
  b.model('detailed'); assert.equal(b.value('buildCostPerSqft'), 175);
});

test('copied combined summaries reconcile selling, financing, cash and profit scope', async t => {
  const b = boot(t); b.click('btnCopy'); await pause(0);
  const quick = b.copied.at(-1);
  for (const amount of ['$757,500', '$45,450', '$80,336', '$136,823']) assert.ok(quick.includes(amount), amount);
  assert.match(quick, /before income tax/i);
  b.mode('full'); b.click('btnCopy'); await pause(0);
  const full = b.copied.at(-1);
  for (const amount of ['$757,500', '$45,450', '$56,416', '$160,743']) assert.ok(full.includes(amount), amount);
  assert.match(full, /simple annual/i);
  assert.doesNotMatch(full, /NaN|Infinity|undefined/);
});
