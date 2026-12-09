// Interaction coverage for the simplified calculator. Layout is checked separately in Chrome.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const amount = value => Number(String(value).replace(/[^0-9.+-]/g, ''));
const fixture = {
  _name:'Usability regression sample', costModel:'combined', purchasePrice:100000,
  buildableSqft:2525, constructionCostPerSqft:180, constructionTotal:454500,
  salePerSqft:300, saleTotal:757500, buildUnit:'sqft', saleUnit:'sqft', holdingCosts:null,
  timelineMonths:14, useLoan:true, ltcPct:85, ratePct:11, pointsPct:2,
  sellingCostPct:6, hasPartner:false, myProfitShare:20, myCashShare:20,
  fundingMode:'overall', fundingConfigured:true, landDownUnit:'dollars',
  landDownPct:20, landDownDollars:20000, constructionFundPct:90, otherCostFundPct:0,
  purchaseClosingCosts:5000
};
const itemized = { ...fixture, costModel:'detailed', buildCostPerSqft:180,
  softCostPct:0, contingencyPct:0, permitFees:0, buyClosingPct:2, monthlyCarry:100,
  buildMonths:2, sellMonths:1, ltcPct:80, maxLtvPct:100, ratePct:12, pointsPct:2,
  lenderFee:1000, interestMethod:'draw', includeCarryInBasis:false };

function boot(t, { input = fixture, mode = 'full' } = {}) {
  const errors = [], blobs = [], scrolled = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM(html, { url:'https://math.therichmain.com/', runScripts:'dangerously',
    pretendToBeVisual:true, virtualConsole:vc, beforeParse(w) {
      w.localStorage.setItem('dmp_last_v1', JSON.stringify(input));
      w.localStorage.setItem('dmp_mode_v1', mode);
      w.fetch = () => { throw new Error('Network forbidden in usability tests'); };
      w.HTMLElement.prototype.scrollIntoView = function() { scrolled.push(this.id); };
      w.HTMLCanvasElement.prototype.getContext = () => null;
      w.HTMLDialogElement.prototype.showModal = function() { this.setAttribute('open', ''); };
      w.HTMLDialogElement.prototype.close = function() { this.removeAttribute('open'); };
      w.HTMLAnchorElement.prototype.click = () => {};
      w.URL.createObjectURL = blob => { blobs.push(blob); return 'blob:usability-' + blobs.length; };
      w.URL.revokeObjectURL = () => {};
      Object.defineProperty(w.navigator, 'clipboard', { value:{ writeText:async () => {} } });
    } });
  const w = dom.window, doc = w.document;
  const get = id => { const el = doc.getElementById(id); assert.ok(el, id + ' exists'); return el; };
  t.after(() => { w.close(); assert.deepEqual(errors, [], 'no unhandled page errors'); });
  function inputValue(id, value) {
    const el = get(id); el.focus(); el.value = String(value);
    el.dispatchEvent(new w.Event('input', { bubbles:true }));
    if (doc.activeElement === el) el.blur(); else el.dispatchEvent(new w.Event('blur'));
  }
  function choose(selector) {
    const el = doc.querySelector(selector); assert.ok(el, selector + ' exists'); el.click();
  }
  function visible(el) {
    for (let cur = el; cur; cur = cur.parentElement)
      if (cur.hidden || w.getComputedStyle(cur).display === 'none') return false;
    return Boolean(el);
  }
  async function exported() {
    get('btnExport').click();
    return new Promise((resolve, reject) => {
      const reader = new w.FileReader(); reader.onerror = reject;
      reader.onload = () => {
        const { name, mode, inputs, tools } = JSON.parse(reader.result);
        resolve({ name, mode, inputs, tools });
      };
      reader.readAsText(blobs.at(-1));
    });
  }
  return { w, doc, get, input:inputValue, visible, exported, scrolled,
    click:id => get(id).click(), money:id => amount(get(id).textContent),
    value:id => amount(get(id).value),
    select:(id, value) => {
      get(id).value = value; get(id).dispatchEvent(new w.Event('change', { bubbles:true }));
    },
    tab:value => choose('#segTab [data-tab="' + value + '"]'),
    mode:value => choose('#segMode [data-mode="' + value + '"]'),
    model:value => choose('#segCostModel [data-cost-model="' + value + '"]'),
    draft:() => JSON.parse(w.localStorage.getItem('dmp_last_v1')) };
}

test('deal summary follows the verified Quick and Full results and subsequent edits', t => {
  const b = boot(t, { mode:'quick' });
  assert.equal(b.get('resultDock').hidden, false);
  assert.equal(b.money('dockProfit'), 80336); assert.equal(b.money('dockCash'), 136823);
  b.mode('full');
  assert.equal(b.money('dockProfit'), 56416); assert.equal(b.money('dockCash'), 160743);
  b.input('cbPurchasePrice', 125000);
  assert.notEqual(b.money('dockProfit'), 56416);
  assert.equal(b.money('dockProfit'), b.money('cbProfit'));
  assert.equal(b.money('dockCash'), b.money('cbCash'));
});

test('Combined partner split does not replace whole-project totals in the summary', t => {
  const b = boot(t, { input:{ ...fixture, hasPartner:true } });
  assert.equal(b.money('cbMyProfit'), 11283);
  assert.equal(b.money('dockProfit'), 56416); assert.equal(b.money('dockCash'), 160743);
  b.input('cbProfitShare', 70);
  assert.notEqual(b.money('cbMyProfit'), 11283);
  assert.equal(b.money('dockProfit'), 56416); assert.equal(b.money('dockCash'), 160743);
});

test('Itemized partner cash stays distinct from the whole-project summary', t => {
  const b = boot(t, { input:{ ...itemized, hasPartner:true, myCashShare:20 } });
  assert.equal(b.money('dockProfit'), b.money('kProfit'));
  assert.equal(b.money('dockCash'), Math.round(b.w._last.r.peakEquity));
  assert.notEqual(b.money('dockCash'), b.money('kCash'));
  const wholeCash = b.money('dockCash');
  b.input('myCashShare', 50);
  assert.equal(b.money('dockCash'), wholeCash);
  assert.notEqual(b.money('dockCash'), b.money('kCash'));
});

test('All-in summary shows known profit and does not invent a cash requirement', t => {
  const b = boot(t, { input:{ ...fixture, allInCostPerSqft:185 }, mode:'budget' });
  assert.equal(b.money('dockProfit'), 244925);
  assert.equal(b.get('dockCash').textContent.trim(), 'Not estimated');
  b.input('allInCostPerSqft', 200);
  assert.equal(b.money('dockProfit'), 207050);
  b.mode('full');
  assert.equal(b.money('dockProfit'), 56416); assert.equal(b.money('dockCash'), 160743);
});

test('View results moves keyboard focus to the results for each budget model', t => {
  const b = boot(t);
  b.click('jumpResults'); assert.equal(b.doc.activeElement.id, 'cbResults');
  assert.ok(b.scrolled.includes('cbResults'));
  b.model('detailed'); b.click('jumpResults'); assert.equal(b.doc.activeElement.id, 'resultsCard');
  b.mode('budget'); b.click('jumpResults'); assert.equal(b.doc.activeElement.id, 'budgetResults');
});

test('navigation names, current heading and summary visibility follow the selected tool', t => {
  const b = boot(t);
  const tools = { spec:['Deal', /deal/i], contract:['Builder', /builder/i],
    lender:['Loan', /loan/i], loi:['Offer', /offer/i] };
  for (const [tab, [name, heading]] of Object.entries(tools)) {
    const button = b.doc.querySelector('#segTab [data-tab="' + tab + '"]');
    const accessibleName = button.getAttribute('aria-label') || button.textContent.trim();
    assert.equal(accessibleName, name);
    b.tab(tab);
    assert.match(b.get('toolTitle').textContent, heading);
    assert.equal(button.getAttribute('aria-pressed'), 'true');
    assert.equal(b.get('resultDock').hidden, tab !== 'spec');
  }
  b.tab('spec'); assert.equal(b.get('resultDock').hidden, false);
});

test('Loan shortcut opens the current Combined financing without rewriting its budget or terms', t => {
  const b = boot(t, { input:{ ...fixture, fundingMode:'split' }, mode:'quick' });
  const before = b.draft(); b.tab('lender');
  assert.ok(b.visible(b.get('budgetToCombinedFunding')));
  b.click('budgetToCombinedFunding');
  const after = b.draft();
  for (const key of ['costModel','purchasePrice','buildableSqft','constructionCostPerSqft',
    'constructionTotal','salePerSqft','saleTotal','fundingMode','landDownUnit','landDownDollars',
    'constructionFundPct','otherCostFundPct','purchaseClosingCosts','timelineMonths'])
    assert.equal(after[key], before[key], key + ' is preserved');
  assert.equal(b.w.localStorage.getItem('dmp_mode_v1'), 'full');
  assert.ok(b.visible(b.get('combinedView')));
  assert.equal(b.doc.activeElement.id, 'cbFundingMode');
  assert.equal(b.get('resultDock').hidden, false);
});

test('financing shortcut is only offered where the Combined financing inputs apply', t => {
  const b = boot(t);
  b.tab('contract'); assert.equal(b.visible(b.get('budgetToCombinedFunding')), false);
  assert.match(b.get('budgetToFull').textContent, /itemized budget/i);
  b.tab('spec'); b.mode('budget'); b.tab('lender');
  assert.equal(b.visible(b.get('budgetToCombinedFunding')), false);
  b.tab('spec'); b.mode('full'); b.model('detailed'); b.tab('lender');
  assert.equal(b.visible(b.get('budgetToolNotice')), false);
  assert.ok(b.visible(b.get('lenderView')));
});

test('financing shortcut focuses the loan switch when the deal currently uses cash', t => {
  const b = boot(t, { input:{ ...fixture, useLoan:false } });
  b.tab('lender'); b.click('budgetToCombinedFunding');
  assert.equal(b.doc.activeElement.id, 'cbUseLoan');
  assert.equal(b.get('cbUseLoan').checked, false, 'opening financing must not turn on a loan');
  assert.ok(b.visible(b.doc.activeElement));
});

test('Reset undo restores the complete deal and each tool without changing saved deals', async t => {
  const b = boot(t, { input:itemized });
  b.input('dealName', 'Restore my full project'); b.input('purchasePrice', 123456);
  b.tab('contract'); b.input('cFeePct', 17); b.input('cHard', 400123);
  b.select('cAgreementType', 'gmp');
  b.tab('lender'); b.input('lRate', 9.5); b.input('lBuild', 410456);
  b.tab('loi'); b.input('oBuyer', 'Usability test buyer'); b.input('oPrice', 121234);
  b.tab('spec'); b.click('btnSave');
  const before = await b.exported(), savedBefore = b.w.localStorage.getItem('dmp_deals_v1');
  b.click('btnReset');
  assert.ok(b.visible(b.get('resetNotice')));
  assert.notEqual(b.get('dealName').value, before.name);
  b.click('undoReset');
  assert.deepEqual(await b.exported(), before);
  assert.equal(b.w.localStorage.getItem('dmp_deals_v1'), savedBefore);
  assert.equal(b.visible(b.get('resetNotice')), false);
});

test('editing after Reset invalidates undo instead of overwriting the new work', t => {
  const b = boot(t); b.click('btnReset');
  assert.ok(b.visible(b.get('resetNotice')));
  b.input('cbPurchasePrice', 234567);
  assert.equal(b.visible(b.get('resetNotice')), false);
  b.click('undoReset');
  assert.equal(b.value('cbPurchasePrice'), 234567);
});

test('selecting a new model or mode after Reset invalidates the old undo snapshot', t => {
  const b = boot(t); b.click('btnReset'); b.mode('full');
  assert.equal(b.visible(b.get('resetNotice')), false);
  b.click('undoReset');
  assert.equal(b.w.localStorage.getItem('dmp_mode_v1'), 'full');
  b.click('btnReset'); b.model('detailed');
  assert.equal(b.visible(b.get('resetNotice')), false);
  b.click('undoReset'); assert.equal(b.draft().costModel, 'detailed');
});

test('Offer contingency and due-diligence changes after Reset cannot be erased by Undo', async t => {
  const b = boot(t);
  for (const id of ['kPermit', 'dd-comps']) {
    b.click('btnReset'); b.tab('loi');
    const original = b.get(id).getAttribute('aria-checked');
    b.click(id);
    assert.notEqual(b.get(id).getAttribute('aria-checked'), original, id + ' changes');
    b.tab('spec');
    assert.equal(b.visible(b.get('resetNotice')), false, id + ' invalidates stale undo');
    const changed = await b.exported();
    b.click('undoReset');
    assert.deepEqual(await b.exported(), changed, id + ' new work survives Undo');
    b.tab('loi');
    assert.notEqual(b.get(id).getAttribute('aria-checked'), original, id + ' remains changed');
    b.tab('spec');
  }
});

test('successive resets keep only the latest undo snapshot', async t => {
  const b = boot(t); b.click('btnReset');
  const latest = await b.exported();
  b.click('btnReset'); b.click('undoReset');
  assert.deepEqual(await b.exported(), latest);
  assert.equal(b.visible(b.get('resetNotice')), false);
});

test('print expands analysis details and then restores their open states and calculations', t => {
  const b = boot(t), details = [...b.doc.querySelectorAll('.analysis-details')];
  assert.ok(details.length >= 2, 'cost and cash explanations are expandable');
  details.forEach((el, index) => { el.open = index % 2 === 0; });
  const before = details.map(el => el.open), profit = b.money('cbProfit'), cash = b.money('cbCash');
  b.w.dispatchEvent(new b.w.Event('beforeprint'));
  b.w.dispatchEvent(new b.w.Event('beforeprint'));
  assert.ok(details.every(el => el.open), 'printed analysis contains all breakdown rows');
  b.w.dispatchEvent(new b.w.Event('afterprint'));
  assert.deepEqual(details.map(el => el.open), before);
  assert.equal(b.money('cbProfit'), profit); assert.equal(b.money('cbCash'), cash);
});

test('collapsed analysis continues updating as deal inputs change', t => {
  const b = boot(t), breakdown = b.get('cbBreakdown').closest('details');
  assert.ok(breakdown); breakdown.open = false;
  b.input('cbPurchasePrice', 150000);
  assert.equal(breakdown.open, false);
  breakdown.open = true;
  assert.match(b.get('cbBreakdown').textContent, /150,000/);
  assert.equal(b.money('dockProfit'), b.money('cbProfit'));
  assert.doesNotMatch(b.get('cbBreakdown').textContent, /NaN|undefined|Infinity/);
});
