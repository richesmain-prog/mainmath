// Complete-project budget workflows: hand-calculated totals and independent DOM assertions.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const scenario = { _name:'Complete project budget', purchasePrice:100000, buildableSqft:2525,
  buildCostPerSqft:185, salePerSqft:300, sellingCostPct:6, buildMonths:7, sellMonths:2,
  targetMarginPct:10, softCostPct:8, contingencyPct:6, permitFees:25000,
  buyClosingPct:1.5, monthlyCarry:1200, ratePct:10.5, pointsPct:2, lenderFee:4500,
  ltcPct:80, maxLtvPct:72, useLoan:true, hasPartner:false };
const number = text => Number(String(text).replace(/[^0-9.+-]/g, ''));

function boot(t, { input = scenario, mode = 'full', local = {} } = {}) {
  const errors = [], copied = [], blobs = [], downloads = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM(html, { url:'https://math.therichmain.com/', runScripts:'dangerously',
    pretendToBeVisual:true, virtualConsole:vc, beforeParse(w) {
      w.localStorage.setItem('dmp_last_v1', JSON.stringify(input));
      w.localStorage.setItem('dmp_mode_v1', mode);
      for (const [key, value] of Object.entries(local)) w.localStorage.setItem(key, value);
      w.fetch = () => { throw new Error('Network forbidden in budget workflow tests'); };
      w.HTMLElement.prototype.scrollIntoView = () => {};
      w.HTMLCanvasElement.prototype.getContext = () => null;
      w.HTMLDialogElement.prototype.showModal = function() { this.setAttribute('open', ''); };
      w.HTMLDialogElement.prototype.close = function() { this.removeAttribute('open'); };
      w.HTMLAnchorElement.prototype.click = function() { downloads.push(this.download); };
      w.URL.createObjectURL = blob => { blobs.push(blob); return 'blob:budget-test-' + blobs.length; };
      w.URL.revokeObjectURL = () => {};
      Object.defineProperty(w.navigator, 'clipboard', { value:{ writeText:async text => copied.push(text) } });
    } });
  const w = dom.window, doc = w.document, get = id => doc.getElementById(id);
  t.after(() => { w.close(); assert.deepEqual(errors, [], 'no unhandled page errors'); });
  function inputValue(id, value) {
    const el = get(id); assert.ok(el, 'input ' + id + ' exists');
    el.focus(); el.value = String(value);
    el.dispatchEvent(new w.Event('input', { bubbles:true }));
    if (doc.activeElement === el) el.blur(); else el.dispatchEvent(new w.Event('blur'));
  }
  function visible(el) {
    if (!el) return false;
    for (let current = el; current; current = current.parentElement)
      if (current.hidden || w.getComputedStyle(current).display === 'none') return false;
    return true;
  }
  const imported = async value => {
    const file = new w.File([JSON.stringify(value)], 'budget.json', { type:'application/json' });
    Object.defineProperty(get('importFile'), 'files', { configurable:true, value:[file] });
    get('importFile').dispatchEvent(new w.Event('change'));
    await pause(30);
  };
  const exported = async () => {
    get('btnExport').click();
    return new Promise((resolve, reject) => {
      const reader = new w.FileReader(); reader.onerror = reject;
      reader.onload = () => resolve(JSON.parse(reader.result)); reader.readAsText(blobs.at(-1));
    });
  };
  return { w, doc, get, input:inputValue, copied, downloads, imported, exported, visible,
    click:id => get(id).click(),
    mode:value => doc.querySelector('#segMode [data-mode="' + value + '"]').click(),
    tab:value => doc.querySelector('#segTab [data-tab="' + value + '"]').click(),
    value:id => number(get(id).value), money:id => number(get(id).textContent),
    storage:() => Object.fromEntries(Object.keys(w.localStorage).map(key => [key, w.localStorage.getItem(key)])) };
}

test('complete project budget gives the user $244925 profit without duplicating included costs', t => {
  const b = boot(t); b.mode('budget');
  assert.equal(b.value('allInCostPerSqft'), 185);
  assert.equal(b.value('buildCostPerSqft'), 185, 'detailed hard cost remains a separate input');
  assert.equal(b.money('budgetProfit'), 244925); // 2,525 × (300 × .94 − 185).
  assert.equal(b.get('budgetProfit').previousElementSibling.textContent, 'Projected profit');
  assert.match(b.get('budgetProfit').nextElementSibling.textContent, /before income taxes; after entered budget and selling costs/);
  assert.match(b.get('budgetEquation').textContent, /Projected profit before income taxes/);
  assert.equal(b.money('budgetTotal'), 512575); // 467,125 budget + 45,450 selling.
  assert.equal(b.money('budgetBreakEven'), 196.81); // 185 / .94, displayed to cents.
  assert.ok(Math.abs(b.money('budgetMargin') - 32.3333333333) < 0.1);
  assert.equal(b.money('budgetLand'), 151500); // Finished sale 757,500 × 20%.
  for (const amount of ['$113,625', '$151,500']) assert.ok(b.get('budgetLandS').textContent.includes(amount));
  assert.equal(b.value('purchasePrice'), 100000, 'a price below the 15% range remains valid');
  assert.doesNotMatch(b.get('budgetLandS').textContent, /must pay at least|too low|raise (?:your )?offer/i);
  for (const id of ['profitLandDetails', 'budgetProfitLandDetails', 'solveProfitLand', 'budgetProfitLand',
    'solveIrrS', 'targetInline', 'budgetTarget', 'targetIrrPct']) assert.equal(b.get(id), null, id + ' is removed');
  const equation = b.get('budgetEquation').textContent;
  for (const amount of ['$757,500', '$467,125', '$45,450', '$244,925']) assert.ok(equation.includes(amount), amount);
  assert.match(b.get('heroProfit').textContent, /\$244,925/);
  assert.match(b.get('budgetScope').textContent, /land/i);
  assert.match(b.get('budgetResults').textContent, /cash contributions and timing/i);
  assert.ok(b.visible(b.get('budgetResults')));
  assert.ok(!b.visible(b.get('resultsCard')), 'detailed estimate must not compete with confirmed complete budget');
  assert.ok(!b.visible(b.get('kCash')) && !b.visible(b.get('kIrr')), 'cash needs and IRR cannot be inferred from one budget total');
  assert.doesNotMatch(b.get('budgetResults').textContent, /NaN|Infinity|undefined/);
});

test('budget scope exposes selling separately and hides detailed costs already inside the budget', t => {
  const b = boot(t); b.mode('budget');
  for (const id of ['purchasePrice', 'buildableSqft', 'salePerSqft', 'allInCostPerSqft', 'sellingCostPct'])
    assert.ok(b.visible(b.get(id)), id + ' stays editable');
  for (const id of ['buildCostPerSqft', 'softCostPct', 'contingencyPct', 'permitFees', 'buyClosingPct',
    'monthlyCarry', 'ratePct', 'pointsPct', 'lenderFee', 'buildMonths', 'sellMonths'])
    assert.ok(!b.visible(b.get(id)), id + ' cannot appear to affect complete budget math');
  assert.ok(b.get('allInCostPerSqft').labels.length, 'budget input has an accessible label');
  b.input('sellingCostPct', 0);
  assert.equal(b.money('budgetProfit'), 290375);
  assert.equal(b.money('budgetTotal'), 467125);
  assert.equal(b.money('budgetBreakEven'), 185);
  b.input('sellingCostPct', 6);
  assert.equal(b.money('budgetProfit'), 244925);
});

test('changing margin target or included land allocation does not rewrite current budget profit', t => {
  const b = boot(t); b.input('targetMarginPct', 20); b.mode('budget');
  assert.equal(b.money('budgetProfit'), 244925);
  assert.equal(b.money('budgetLand'), 151500, 'profit target does not alter the 20% land cap');
  b.input('purchasePrice', 125000);
  assert.equal(b.money('budgetProfit'), 244925, 'included land is not added on top of whole-project cost');
  assert.equal(b.money('budgetTotal'), 512575);
  assert.equal(b.money('budgetLand'), 151500);
  b.input('allInCostPerSqft', 195);
  assert.equal(b.money('budgetProfit'), 219675, 'changing complete budget changes profit exactly once');
  assert.equal(b.money('budgetLand'), 151500, 'project cost does not alter a sale-value ratio');
});

test('budget land range follows sale value and needs a positive sale before recommending an offer', t => {
  const b = boot(t); b.mode('budget');
  b.input('salePerSqft', 400);
  assert.equal(b.money('budgetLand'), 202000);
  for (const amount of ['$151,500', '$202,000']) assert.ok(b.get('budgetLandS').textContent.includes(amount));
  b.input('buildableSqft', 2000);
  assert.equal(b.money('budgetLand'), 160000);
  for (const amount of ['$120,000', '$160,000']) assert.ok(b.get('budgetLandS').textContent.includes(amount));
  b.input('salePerSqft', 0);
  assert.doesNotMatch(b.get('budgetLand').textContent, /\$0/);
  assert.match(b.get('budgetLand').textContent + ' ' + b.get('budgetLandS').textContent, /sale|value/i);
  assert.doesNotMatch(b.get('budgetLandS').textContent, /offer.*\$0|pay.*\$0/i);
  assert.equal(b.value('purchasePrice'), 100000);
});

test('switching modes preserves independent detailed costs and complete budget, including explicit zero', t => {
  const b = boot(t);
  const detailedProfit = b.get('kProfit').textContent;
  b.mode('budget'); b.input('allInCostPerSqft', 190); b.mode('full');
  assert.equal(b.value('buildCostPerSqft'), 185);
  assert.equal(b.get('kProfit').textContent, detailedProfit);
  assert.ok(b.visible(b.get('resultsCard')) && !b.visible(b.get('budgetResults')));
  b.input('buildCostPerSqft', 210); b.mode('budget');
  assert.equal(b.value('allInCostPerSqft'), 190, 'later mode changes must not seed again');
  b.input('allInCostPerSqft', 0); b.mode('quick'); b.mode('budget');
  assert.equal(b.value('allInCostPerSqft'), 0, 'zero is a deliberate value, not missing input');
  assert.equal(b.money('budgetProfit'), 712050);
  b.mode('full'); assert.equal(b.value('buildCostPerSqft'), 210);
});

test('budget mode and its cost survive automatic reload, saved deals and exported/imported files', async t => {
  const b = boot(t); b.input('targetMarginPct', 15); b.mode('budget'); b.input('allInCostPerSqft', 190);
  const expectedProfit = 232300; // 757,500 × .94 − 2,525 × 190.
  assert.equal(b.money('budgetProfit'), expectedProfit);
  const reload = boot(t, { local:b.storage() });
  assert.ok(reload.visible(reload.get('budgetResults')));
  assert.equal(reload.value('allInCostPerSqft'), 190);
  assert.equal(reload.value('buildCostPerSqft'), 185);
  assert.equal(reload.money('budgetProfit'), expectedProfit);
  b.click('btnSave');
  const saved = JSON.parse(b.w.localStorage.getItem('dmp_deals_v1'))[0];
  assert.equal(saved.mode, 'budget');
  assert.equal(saved.inputs.allInCostPerSqft, 190);
  assert.equal(saved.inputs.buildCostPerSqft, 185);
  assert.equal(saved.inputs.targetMarginPct, 15);
  const exported = await b.exported();
  assert.equal(exported.mode, 'budget');
  assert.equal(exported.inputs.allInCostPerSqft, 190);
  assert.equal(exported.inputs.buildCostPerSqft, 185);
  assert.equal(exported.inputs.targetMarginPct, 15);
  assert.match(b.downloads.at(-1), /\.json$/);
  b.mode('full'); b.input('buildCostPerSqft', 400);
  b.click('btnSaved'); b.get('savedList').querySelector('[data-load]').click();
  assert.ok(b.visible(b.get('budgetResults')));
  assert.equal(b.money('budgetProfit'), expectedProfit);
  assert.equal(b.value('buildCostPerSqft'), 185);
  b.click('btnReset'); await b.imported(exported);
  assert.ok(b.visible(b.get('budgetResults')));
  assert.equal(b.money('budgetProfit'), expectedProfit);
  assert.equal(b.value('allInCostPerSqft'), 190);
  assert.equal(b.value('buildCostPerSqft'), 185);
  assert.equal(JSON.parse(b.w.localStorage.getItem('dmp_last_v1')).targetMarginPct, 15);
  b.mode('full'); assert.equal(b.value('targetMarginPct'), 15);
});

test('loading a saved deal from GC or lender returns to Spec and clears stale budget guards', t => {
  for (const [savedMode, currentMode, tab] of [['budget', 'quick', 'contract'], ['quick', 'budget', 'lender']]) {
    const b = boot(t); b.mode(savedMode); b.click('btnSave');
    b.mode(currentMode); b.tab(tab);
    assert.equal(b.visible(b.get('budgetToolNotice')), currentMode === 'budget');
    assert.equal(b.visible(b.get(tab + 'View')), currentMode !== 'budget');
    b.click('btnSaved'); b.get('savedList').querySelector('[data-load]').click();
    assert.equal(b.w.localStorage.getItem('dmp_mode_v1'), savedMode);
    assert.ok(b.visible(b.get('specView')), 'saved ' + savedMode + ' opens Spec');
    assert.equal(b.visible(b.get('budgetResults')), savedMode === 'budget');
    assert.equal(b.visible(b.get('resultsCard')), savedMode !== 'budget');
    assert.ok(!b.visible(b.get('contractView')) && !b.visible(b.get('lenderView')));
    assert.ok(!b.visible(b.get('budgetToolNotice')), 'previous tab guard cannot cover restored results');
    if (savedMode === 'budget') assert.equal(b.money('budgetProfit'), 244925);
  }
});

test('copied complete-budget summary reconciles profit and does not invent cash requirements or IRR', async t => {
  const b = boot(t); b.mode('budget'); b.click('btnCopy'); await pause(0);
  const text = b.copied.at(-1);
  for (const amount of ['$757,500', '$467,125', '$45,450', '$244,925']) assert.ok(text.includes(amount), amount);
  for (const amount of ['$113,625', '$151,500']) assert.ok(text.includes(amount), 'land guidance ' + amount);
  assert.doesNotMatch(text, /ceiling|\$269,175/i);
  assert.match(text, /20%/);
  assert.match(text, /budget/i);
  assert.doesNotMatch(text, /\$192,278|-9%|Cash \$\d|Return -?\d.*annualized/);
  assert.match(text, /Cash needed and annualized return require.*funding schedule/i);
  assert.match(text, /Projected profit before income taxes \$244,925/);
  assert.match(text, /Profit scope: after your entered project budget and selling costs; before income taxes/);
});

test('GC and lender results are guarded until a detailed breakdown is entered', t => {
  for (const tab of ['contract', 'lender']) {
    const b = boot(t); b.mode('budget'); b.tab(tab);
    assert.ok(b.visible(b.get('budgetToolNotice')), tab + ' explains missing cost breakdown');
    assert.ok(!b.visible(b.get(tab + 'View')), tab + ' must not treat complete budget as construction cost');
    b.click('budgetToFull');
    assert.ok(b.visible(b.get('specView')) && b.visible(b.get('resultsCard')));
    assert.equal(b.w.localStorage.getItem('dmp_mode_v1'), 'full');
    assert.equal(b.value('buildCostPerSqft'), 185);
    assert.ok(!b.visible(b.get('budgetToolNotice')));
    b.tab(tab); assert.ok(b.visible(b.get(tab + 'View')));
  }
});

test('LOI keeps the actual land offer and sale value while using a complete project budget', t => {
  const b = boot(t); b.mode('budget'); b.tab('loi');
  assert.ok(b.visible(b.get('loiView')));
  assert.ok(!b.visible(b.get('budgetToolNotice')));
  assert.equal(b.value('oPrice'), 100000, 'offer remains actual land, not the budget or target ceiling');
  assert.match(b.get('oLetter').textContent, /Purchase price\. \$100,000/);
  assert.match(b.get('oOut').textContent, /Land vs\. finished value13\.2%/); // 100,000 / 757,500.
  b.tab('spec'); b.input('salePerSqft', 400); b.tab('loi');
  assert.equal(b.value('oPrice'), 100000);
  assert.match(b.get('oOut').textContent, /Land vs\. finished value9\.9%/); // 100,000 / 1,010,000.
});
