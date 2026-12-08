// Land-budget selection changes the offer guide, never the entered purchase or profit.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM, VirtualConsole } = require('jsdom');
const html = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
const mod = { exports:{} };
new Function('module', html.match(/<script>([\s\S]*?)<\/script>/)[1])(mod);
const E = mod.exports;
const deal = { _name:'Land slider deal', purchasePrice:100000, buildableSqft:2525,
  buildCostPerSqft:185, allInCostPerSqft:185, salePerSqft:300, sellingCostPct:6,
  buildMonths:6, sellMonths:3, targetMarginPct:10 };
const number = text => Number(String(text).replace(/[^0-9.+-]/g, ''));
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

function boot(t, { input = deal, mode = 'full', local = {} } = {}) {
  const errors = [], copied = [], blobs = [], vc = new VirtualConsole();
  vc.on('jsdomError', error => errors.push(error.message));
  const dom = new JSDOM(html, { url:'https://math.therichmain.com/', runScripts:'dangerously',
    pretendToBeVisual:true, virtualConsole:vc, beforeParse(w) {
      w.localStorage.setItem('dmp_last_v1', JSON.stringify(input));
      w.localStorage.setItem('dmp_mode_v1', mode);
      for (const [key, value] of Object.entries(local)) w.localStorage.setItem(key, value);
      w.fetch = () => { throw new Error('External requests forbidden in slider tests'); };
      w.HTMLElement.prototype.scrollIntoView = () => {};
      w.HTMLCanvasElement.prototype.getContext = () => null;
      w.HTMLDialogElement.prototype.showModal = function() { this.setAttribute('open', ''); };
      w.HTMLDialogElement.prototype.close = function() { this.removeAttribute('open'); };
      w.HTMLAnchorElement.prototype.click = () => {};
      w.URL.createObjectURL = blob => { blobs.push(blob); return 'blob:slider-' + blobs.length; };
      w.URL.revokeObjectURL = () => {};
      Object.defineProperty(w.navigator, 'clipboard', { value:{ writeText:async text => copied.push(text) } });
    } });
  const w = dom.window, doc = w.document, get = id => doc.getElementById(id);
  t.after(() => { w.close(); assert.deepEqual(errors, [], 'no unhandled page errors'); });
  const inputValue = (id, value) => {
    const el = get(id); assert.ok(el, id + ' exists'); el.value = String(value);
    el.dispatchEvent(new w.Event('input', { bubbles:true })); el.dispatchEvent(new w.Event('blur'));
  };
  const exported = async () => {
    get('btnExport').click();
    return new Promise((resolve, reject) => {
      const reader = new w.FileReader(); reader.onerror = reject;
      reader.onload = () => resolve(JSON.parse(reader.result)); reader.readAsText(blobs.at(-1));
    });
  };
  const imported = async value => {
    Object.defineProperty(get('importFile'), 'files', { configurable:true,
      value:[new w.File([JSON.stringify(value)], 'slider.json', { type:'application/json' })] });
    get('importFile').dispatchEvent(new w.Event('change')); await pause(30);
  };
  return { w, doc, get, copied, input:inputValue, exported, imported,
    mode:value => doc.querySelector('#segMode [data-mode="' + value + '"]').click(),
    money:id => number(get(id).textContent), click:id => get(id).click(),
    storage:() => Object.fromEntries(Object.keys(w.localStorage).map(key => [key, w.localStorage.getItem(key)])) };
}

test('land selection defaults old deals to 20%, clamps bounds and rounds to half-percent increments', () => {
  assert.equal(E.DEFAULTS.landBudgetPct, 20);
  assert.equal(E.normalize({}).landBudgetPct, 20);
  for (const landBudgetPct of [undefined, null, '', 'invalid'])
    assert.equal(E.normalize({ landBudgetPct }).landBudgetPct, 20);
  for (const [raw, expected] of [[-5, 0], [0, 0], [0.24, 0], [0.26, 0.5], [15, 15],
    [17.24, 17], [17.26, 17.5], [17.5, 17.5], [19.76, 20], [20, 20], [30, 30],
    [39.76, 40], [40, 40], [40.5, 40.5], [49.26, 49.5], [49.5, 49.5],
    [49.76, 50], [50, 50], [50.5, 50], [100, 50]])
    assert.equal(E.normalize({ landBudgetPct:raw }).landBudgetPct, expected, String(raw));
});

test('selected land price uses gross sale value while the 15–20% reference and actual deal remain unchanged', () => {
  const currentProfit = E.run(deal).profit, budgetProfit = E.allInBudget(deal).profit;
  for (const [landBudgetPct, expected] of [[0, 0], [15, 113625], [17.5, 132562.5], [20, 151500],
    [30, 227250], [40, 303000], [49.5, 374962.5], [50, 378750]]) {
    const input = { ...deal, landBudgetPct }, snapshot = { ...input }, guide = E.landPriceGuide(input);
    assert.equal(guide.selectedPct, landBudgetPct); assert.equal(guide.selectedPrice, expected);
    assert.equal(guide.saleValue, 757500); assert.equal(guide.low, 113625); assert.equal(guide.high, 151500);
    assert.ok(Math.abs(guide.askingPct - 100000 / 757500 * 100) < 1e-9);
    assert.equal(E.run(input).profit, currentProfit); assert.equal(E.allInBudget(input).profit, budgetProfit);
    assert.deepEqual(input, snapshot, 'guide cannot change entered data');
  }
});

test('native land sliders update selected prices and labels in every mode without rewriting actual purchase or profit', t => {
  for (const mode of ['quick', 'full', 'budget']) {
    const b = boot(t, { mode }), budget = mode === 'budget';
    const sliderId = budget ? 'budgetLandSlider' : 'landBudgetSlider';
    const resultId = budget ? 'budgetLand' : 'solveLand';
    const labelId = budget ? 'budgetLandLabel' : 'solveLandLabel';
    const noteId = budget ? 'budgetLandS' : 'solveLandS';
    const profitId = budget ? 'budgetProfit' : 'kProfit';
    const profit = b.get(profitId).textContent, slider = b.get(sliderId);
    assert.equal(slider.type, 'range'); assert.equal(slider.min, '0'); assert.equal(slider.max, '50');
    assert.equal(Number(slider.step), 0.5); assert.equal(slider.value, '20');
    assert.ok(slider.labels.length || slider.getAttribute('aria-label'), 'slider has an accessible name');
    for (const [selected, expected] of [[15, 113625], [17.5, 132563], [20, 151500], [30, 227250],
      [40, 303000], [49.5, 374963], [50, 378750], [0, 0]]) {
      b.input(sliderId, selected);
      assert.equal(b.money(resultId), expected, mode + ' at ' + selected + '%');
      assert.ok(b.get(labelId).textContent.includes(selected + '%'));
      assert.match(b.get(noteId).textContent, /20%/);
      assert.ok(b.get(noteId).textContent.includes('$151,500'), 'maximum remains separate from selected price');
      if (selected === 20) assert.match(b.get(labelId).textContent, /Max lot price/i);
      if (selected > 20) {
        assert.match(b.get(labelId).textContent, /Lot budget/i);
        assert.match(b.get(noteId).textContent, /above the 20% guideline maximum/i);
      }
      assert.equal(b.get(profitId).textContent, profit);
      assert.equal(b.get('purchasePrice').value, '100,000');
      assert.equal(b.get('oPrice').value, '100,000', 'selected guide cannot silently change LOI');
    }
  }
});

test('land percentage stays synchronized through mode changes and recalculates when sale value changes', t => {
  const b = boot(t);
  b.input('landBudgetSlider', 30);
  b.mode('quick'); assert.equal(b.get('landBudgetSlider').value, '30'); assert.equal(b.money('solveLand'), 227250);
  b.mode('budget'); assert.equal(b.get('budgetLandSlider').value, '30'); assert.equal(b.money('budgetLand'), 227250);
  b.input('budgetLandSlider', 50); b.mode('full');
  assert.equal(b.get('landBudgetSlider').value, '50'); assert.equal(b.money('solveLand'), 378750);
  b.input('buildableSqft', 2000); assert.equal(b.money('solveLand'), 300000);
  b.input('salePerSqft', 400); assert.equal(b.money('solveLand'), 400000);
  assert.ok(b.get('solveLandS').textContent.includes('$160,000'));
  b.mode('budget'); assert.equal(b.get('budgetLandSlider').value, '50'); assert.equal(b.money('budgetLand'), 400000);
  assert.equal(b.get('purchasePrice').value, '100,000');
});

test('selected percentage survives reload, save, export and import; reset and legacy imports use 20%', async t => {
  for (const mode of ['full', 'budget']) {
    const b = boot(t, { mode }), sliderId = mode === 'budget' ? 'budgetLandSlider' : 'landBudgetSlider';
    b.input(sliderId, 50);
    const reload = boot(t, { local:b.storage() }); assert.equal(reload.get(sliderId).value, '50');
    b.click('btnSave');
    const saved = JSON.parse(b.w.localStorage.getItem('dmp_deals_v1'))[0];
    assert.equal(saved.inputs.landBudgetPct, 50); assert.equal(saved.inputs.purchasePrice, 100000);
    const exported = await b.exported();
    assert.equal(exported.inputs.landBudgetPct, 50); assert.equal(exported.mode, mode);
    b.input(sliderId, 0); b.click('btnSaved'); b.get('savedList').querySelector('[data-load]').click();
    assert.equal(b.get(sliderId).value, '50');
    b.click('btnReset'); assert.equal(b.get('landBudgetSlider').value, '20');
    await b.imported(exported); assert.equal(b.get(sliderId).value, '50');
    await b.imported({ inputs:{ ...deal, landBudgetPct:0 }, mode });
    assert.equal(b.get(sliderId).value, '0', 'explicit zero must survive import');
    await b.imported({ inputs:{ ...deal }, mode });
    assert.equal(b.get(sliderId).value, '20', 'old saved data starts at the 20% guideline');
  }
});

test('copied summaries keep the selected offer and 20% guideline without removed profit or return ceilings', async t => {
  for (const mode of ['full', 'budget']) {
    const b = boot(t, { mode }), sliderId = mode === 'budget' ? 'budgetLandSlider' : 'landBudgetSlider';
    for (const id of ['profitLandDetails', 'budgetProfitLandDetails', 'solveProfitLand', 'budgetProfitLand',
      'solveIrrS', 'targetInline', 'budgetTarget', 'targetIrrPct']) assert.equal(b.get(id), null, id + ' is removed');
    b.input(sliderId, 50); b.click('btnCopy'); await pause(0);
    const text = b.copied.at(-1);
    for (const value of ['50%', '$378,750', '20%', '$151,500'])
      assert.ok(text.includes(value), mode + ': includes ' + value);
    assert.doesNotMatch(text, /ceiling/i);
    assert.equal(b.get('purchasePrice').value, '100,000');
  }
});

test('missing sale value never turns a selected percentage into a fake zero-dollar land offer', t => {
  for (const mode of ['quick', 'full', 'budget']) {
    const b = boot(t, { mode }), sliderId = mode === 'budget' ? 'budgetLandSlider' : 'landBudgetSlider';
    const resultId = mode === 'budget' ? 'budgetLand' : 'solveLand';
    const noteId = mode === 'budget' ? 'budgetLandS' : 'solveLandS';
    b.input('salePerSqft', 0); b.input(sliderId, 15);
    assert.doesNotMatch(b.get(resultId).textContent, /\$0/);
    assert.match(b.get(resultId).textContent + ' ' + b.get(noteId).textContent, /sale|value/i);
    assert.equal(b.get('purchasePrice').value, '100,000');
    b.input('salePerSqft', 300); assert.equal(b.money(resultId), 113625);
  }
});
