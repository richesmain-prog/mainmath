// Optional isolated native Chrome QA. --live verifies published HTML before exercising local-only workflows.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'));
const live = process.argv.includes('--live'), url = 'https://math.therichmain.com/';
const output = process.env.LAND_SLIDER_QA_OUTPUT || '/tmp/mainmath-no-profit-ceiling'; fs.mkdirSync(output, { recursive:true });
const evidence = { time:new Date().toISOString(), live, sourceSha256:crypto.createHash('sha256').update(html).digest('hex'), errors:[], posts:[], checks:[], widths:[] };
const num = text => Number(String(text).replace(/[^0-9.+-]/g, ''));
(async () => {
  const browser = await chromium.launch({ headless:true, executablePath:process.env.CHROME_EXECUTABLE || undefined });
  try {
    const context = await browser.newContext({ acceptDownloads:true, viewport:{ width:1440, height:1000 } });
    await context.route('**/*', route => {
      if (route.request().method() === 'POST') { evidence.posts.push(route.request().url()); return route.abort(); }
      if (!live && route.request().url() === url) return route.fulfill({ status:200, contentType:'text/html', body:html });
      return route.continue();
    });
    const page = await context.newPage(); page.on('pageerror', e => evidence.errors.push(e.message));
    const response = await page.goto(url, { waitUntil:'networkidle' }); assert.equal(response.status(), 200);
    if (live) assert.equal(crypto.createHash('sha256').update(await response.body()).digest('hex'), evidence.sourceSha256);
    assert.equal(await page.locator('#profitLandDetails, #solveProfitLand, #solveProfitLandS, #solveIrrS, #targetInline, #budgetProfitLandDetails, #budgetProfitLand, #budgetProfitLandS, #budgetTarget').count(), 0, 'profit and annual-return ceiling controls are removed');
    assert.doesNotMatch(await page.locator('body').textContent(), /Check the separate profit-based ceiling|Separate annual cash-return target/);
    const input = async (id, value) => { await page.locator('#' + id).fill(String(value)); await page.locator('#' + id).blur(); };
    const money = async id => num(await page.locator('#' + id).textContent());
    const mode = async value => page.locator('#segMode [data-mode="' + value + '"]').click();
    const setSlider = async (id, percent) => {
      const slider = page.locator('#' + id); await slider.press('Home');
      for (let step = 0; step < percent * 2; step++) await slider.press('ArrowRight');
    };
    const assertSelection = async (budget, percent) => {
      const slider = budget ? 'budgetLandSlider' : 'landBudgetSlider', result = budget ? 'budgetLand' : 'solveLand';
      assert.equal(num(await page.locator('#' + slider).inputValue()), percent, slider);
      assert.equal(await money(result), Math.round(757500 * percent / 100), result);
      assert.ok((await page.locator('#' + result + 'Label').textContent()).includes(percent + '%'), 'selected percentage label');
      assert.ok((await page.locator('#' + slider).getAttribute('aria-valuetext')).includes(percent + '%'), 'slider announces selected percentage');
      const comparison = await page.locator('#' + result + 'S').textContent();
      assert.match(comparison, /\$151,500 \(20%\)/, 'fixed 20% guideline remains visible');
      if (percent > 20) assert.match(comparison, /above the 20% guideline maximum/, 'above-guideline comparison is explicit');
      assert.equal(num(await page.locator('#purchasePrice').inputValue()), 100000, 'actual purchase stays unchanged');
      assert.equal(await money(budget ? 'budgetProfit' : 'kProfit'), budget ? 244925 : -8040, 'project profit stays unchanged');
    };
    await input('dealName', 'Land slider browser QA');
    for (const [id, value] of Object.entries({ purchasePrice:100000, buildableSqft:2525, buildCostPerSqft:185, salePerSqft:300, buildMonths:6, sellMonths:3 })) await input(id, value);
    for (const id of ['landBudgetSlider', 'budgetLandSlider']) {
      const slider = page.locator('#' + id);
      for (const [attribute, value] of Object.entries({ type:'range', min:'0', max:'50', step:'0.5' })) assert.equal(await slider.getAttribute(attribute), value, id + ' ' + attribute);
      assert.equal(await slider.evaluate(el => el.labels.length > 0 || !!el.getAttribute('aria-label')), true, id + ' has a label');
    }
    await assertSelection(false, 20);
    for (const percent of [0, 15, 17.5, 20, 30, 40, 45, 50]) { await setSlider('landBudgetSlider', percent); await assertSelection(false, percent); }
    await page.locator('#landBudgetSlider').press('ArrowRight'); await assertSelection(false, 50);
    await page.locator('#landBudgetSlider').press('Home'); await page.locator('#landBudgetSlider').press('ArrowLeft'); await assertSelection(false, 0);
    await page.locator('#landBudgetSlider').press('End'); await assertSelection(false, 50);
    evidence.checks.push('Native keyboard Home/End/arrows select 0%, 15%, 17.5%, 20%, 30%, 40%, 45% ($340875) and 50% ($378750); default remains 20%, endpoints clamp; actual land and profit do not change');
    // Assert live input while the mouse is still held down, before the change/mouseup event.
    const slider = page.locator('#landBudgetSlider'); await slider.scrollIntoViewIfNeeded(); const box = await slider.boundingBox();
    await slider.evaluate(el => { window.sliderFrameLatencies = []; el.addEventListener('input', () => { const start = performance.now(); requestAnimationFrame(() => window.sliderFrameLatencies.push(performance.now() - start)); }, true); });
    await page.mouse.move(box.x + box.width - 8, box.y + box.height / 2); await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.55, box.y + box.height / 2, { steps:8 });
    const dragged = num(await slider.inputValue()); assert.ok(dragged > 0 && dragged < 50, 'mouse drag changed slider before mouseup');
    await assertSelection(false, dragged); await page.mouse.up(); evidence.mouseDragPercent = dragged;
    evidence.mouseInputToAnimationFrameMs = await page.evaluate(() => window.sliderFrameLatencies.map(ms => Math.round(ms * 100) / 100));
    evidence.checks.push('Native mouse drag updates the displayed dollar amount during input, before mouseup');
    await setSlider('landBudgetSlider', 45); await mode('full'); await assertSelection(false, 45);
    await mode('budget'); await assertSelection(true, 45);
    await page.locator('#budgetLandSlider').press('ArrowLeft'); await assertSelection(true, 44.5);
    await page.locator('#budgetLandSlider').press('ArrowRight'); await assertSelection(true, 45);
    await mode('quick'); await assertSelection(false, 45); await mode('budget');
    evidence.checks.push('Quick Look, Full Underwrite and All-in Budget share 45%; above-20% warning remains visible; neither cost model changes profit');
    await page.locator('#btnSave').click(); await page.waitForFunction(() => JSON.parse(localStorage.getItem('dmp_deals_v1') || '[]').length === 1);
    await page.reload({ waitUntil:'networkidle' }); await assertSelection(true, 45);
    await page.evaluate(() => { navigator.clipboard.writeText = async text => { window.copiedSlider = text; }; });
    await page.locator('#btnCopy').click(); const copied = await page.evaluate(() => window.copiedSlider);
    assert.ok(copied.includes('45%') && copied.includes('$340,875') && copied.includes('$151,500'), 'copied summary distinguishes selection and guideline');
    assert.doesNotMatch(copied, /profit-based|ceiling|separate annual cash-return target/i, 'removed ceiling is absent from copied budget summary');
    const pending = page.waitForEvent('download'); await page.locator('#btnExport').click(); const download = await pending;
    const bytes = fs.readFileSync(await download.path()), exported = JSON.parse(bytes);
    assert.equal(exported.inputs.landBudgetPct, 45); assert.equal(exported.mode, 'budget');
    // Reset restores the sample deal as well as the default percentage.
    await page.locator('#btnReset').click(); assert.equal(num(await page.locator('#landBudgetSlider').inputValue()), 20);
    await page.locator('#importFile').setInputFiles({ name:'land-slider.json', mimeType:'application/json', buffer:bytes });
    await page.waitForFunction(() => document.getElementById('dealName').value === 'Land slider browser QA'); await assertSelection(true, 45);
    await page.locator('#budgetLandSlider').press('Home'); await page.locator('#btnSaved').click();
    await page.locator('#savedList [data-load="0"]').click(); await assertSelection(true, 45);
    evidence.checks.push('Above-40% selection 45% survives automatic reload, real JSON download/import and saved-deal load; copy includes selection and fixed 20% guideline');
    await page.waitForFunction(() => getComputedStyle(document.getElementById('toast')).opacity === '0');
    await page.waitForFunction(() => !document.querySelector('canvas'));
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height:1000 }); await page.locator('#budgetResults').scrollIntoViewIfNeeded();
      await page.evaluate(() => { const card = document.getElementById('budgetResults'); scrollTo(0, scrollY + card.getBoundingClientRect().top - document.querySelector('header').getBoundingClientRect().height - 12); });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'page overflow at ' + width);
      const box = await page.locator('#budgetLandSlider').boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= width, 'slider fits at ' + width);
      await page.screenshot({ path:path.join(output, (live ? 'live-' : '') + 'slider-' + width + '.png') });
      await page.locator('#budgetResults > .solver').screenshot({ path:path.join(output, (live ? 'live-' : '') + 'slider-panel-' + width + '.png') });
      evidence.widths.push({ width, overflow:false, sliderWithinViewport:true });
    }
    await mode('quick'); await assertSelection(false, 45);
    await page.locator('#btnCopy').click();
    const detailedCopy = await page.evaluate(() => window.copiedSlider);
    assert.doesNotMatch(detailedCopy, /profit-based|ceiling|separate annual cash-return target/i, 'removed ceiling is absent from copied detailed summary');
    evidence.checks.push('Profit-based and annual-return ceiling sections, controls and summary text are absent; actual profit and land slider remain');
    await page.waitForFunction(() => getComputedStyle(document.getElementById('toast')).opacity === '0');
    await page.locator('#resultsCard > .solver').scrollIntoViewIfNeeded();
    await page.locator('#resultsCard > .solver').screenshot({ path:path.join(output, (live ? 'live-' : '') + 'quick-slider-panel-1440.png') });
    assert.deepEqual(evidence.errors, []); assert.deepEqual(evidence.posts, []); evidence.passed = true;
    evidence.visualBaseline = 'New slider screenshots produced for manual inspection; no automated visual baseline comparison.';
  } finally {
    await browser.close(); fs.writeFileSync(path.join(__dirname, live ? 'profit-ceiling-removed-live.json' : 'profit-ceiling-removed-local.json'), JSON.stringify(evidence, null, 2) + '\n');
  }
  console.log(JSON.stringify(evidence, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
