// Isolated Chrome regression for land/construction funding. Blocks external writes.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'));
const live = process.argv.includes('--live'), url = 'https://math.therichmain.com/';
const output = '/tmp/mainmath-funding'; fs.mkdirSync(output, { recursive:true });
const evidence = { time:new Date().toISOString(), live, sourceSha256:crypto.createHash('sha256').update(html).digest('hex'), errors:[], posts:[], checks:[], widths:[] };
const number = text => Number(String(text).replace(/[^0-9.+-]/g, ''));
(async () => {
  const browser = await chromium.launch({ headless:true, executablePath:process.env.CHROME_EXECUTABLE || undefined });
  try {
    const context = await browser.newContext({ acceptDownloads:true, viewport:{ width:1440, height:1000 }, deviceScaleFactor:1 });
    await context.route('**/*', route => {
      if (route.request().method() === 'POST') { evidence.posts.push(route.request().url()); return route.abort(); }
      if (!live && route.request().url() === url) return route.fulfill({ status:200, contentType:'text/html', body:html });
      return route.continue();
    });
    const page = await context.newPage(); page.on('pageerror', e => evidence.errors.push(e.message));
    const response = await page.goto(url, { waitUntil:'networkidle' }); assert.equal(response.status(), 200);
    if (live) assert.equal(crypto.createHash('sha256').update(await response.body()).digest('hex'), evidence.sourceSha256);
    const field = async (id, value) => { await page.locator('#' + id).fill(String(value)); await page.locator('#' + id).blur(); };
    const money = async id => number(await page.locator('#' + id).textContent());
    const value = async id => number(await page.locator('#' + id).inputValue());
    const mode = async v => page.locator('#segMode [data-mode="' + v + '"]').click();
    const model = async v => page.locator('#segCostModel [data-cost-model="' + v + '"]').click();
    const tab = async v => page.locator('#segTab [data-tab="' + v + '"]').click();
    const quiet = async () => { await page.waitForFunction(() => !document.querySelector('canvas')); await page.waitForFunction(() => getComputedStyle(document.getElementById('toast')).opacity === '0'); };
    await mode('full');
    for (const [id, amount] of Object.entries({ cbPurchasePrice:100000, cbSqft:2525, cbBuildCost:180, cbSalePrice:300, cbHoldingCosts:27725, cbTimeline:14, cbLtc:85, cbRate:11, cbPoints:2, cbSellingCostPct:6 })) await field(id, amount);
    assert.equal(await money('cbProfit'), 56416); assert.equal(await money('cbCash'), 160743);
    await page.locator('#cbFundingMode').selectOption('split');
    assert.equal(await value('cbLandDown'), 15); assert.equal(await value('cbConstructionFundPct'), 85); assert.equal(await value('cbOtherCostFundPct'), 85);
    assert.equal(await money('cbProfit'), 56416);
    await page.locator('#cbLandDownUnit').selectOption('dollars'); assert.equal(await value('cbLandDown'), 15000);
    await field('cbLandDown', 20000);
    assert.equal(await money('cbLandDownPayment'), 20000); assert.equal(await money('cbLandLoan'), 80000);
    assert.equal(await money('cbProfit'), 57158); assert.equal(await money('cbCash'), 165001);
    assert.match(await page.locator('#cbCashForLandClosing').textContent(), /enter|unknown|—/i);
    await field('cbPurchaseClosingCosts', 5000);
    assert.equal(await money('cbCashForLandClosing'), 30548); assert.equal(await money('cbLaterProjectCash'), 134453);
    assert.equal(await money('cbProfit'), 57158); assert.equal(await money('cbCash'), 165001);
    evidence.checks.push('Overall reference unchanged; split20k land down/80k land funding; profit57158/cash165001; included5000 closing allocation gives30548 closing/134453 later without changing profit or cash');

    await field('cbPurchasePrice', 200000); assert.equal(await value('cbLandDown'), 20000); assert.equal(await money('cbLandLoan'), 180000);
    await page.locator('#cbLandDownUnit').selectOption('pct'); assert.equal(await value('cbLandDown'), 10);
    await field('cbPurchasePrice', 100000); assert.equal(await money('cbLandDownPayment'), 10000);
    await field('cbLandDown', 20); await page.locator('#cbLandDownUnit').selectOption('dollars'); assert.equal(await value('cbLandDown'), 20000);
    await field('cbRate', 0); await field('cbPoints', 0); assert.equal(await money('cbProfit'), 129825);
    await field('cbLandDown', 50000); assert.equal(await money('cbProfit'), 129825);
    await field('cbLandDown', 20000); await field('cbRate', 11); await field('cbPoints', 2);
    await field('cbConstructionFundPct', 0); await field('cbOtherCostFundPct', 0);
    assert.equal(await money('cbLandLoan'), 80000); assert.equal(await money('cbProfit'), 117958);
    await page.locator('#cbUseLoan').uncheck(); assert.equal(await money('cbLandLoan'), 0); assert.equal(await money('cbProfit'), 129825); assert.equal(await money('cbCash'), 582225);
    await page.locator('#cbUseLoan').check(); await field('cbConstructionFundPct', 85); await field('cbOtherCostFundPct', 85);
    await mode('quick'); assert.equal(await money('cbProfit'), 80336);
    await mode('full'); assert.equal(await money('cbProfit'), 57158); assert.equal(await value('cbLandDown'), 20000); assert.equal(await value('cbPurchaseClosingCosts'), 5000);
    evidence.checks.push('Dollar/percent units preserve and scale correctly; down payment does not change zero-financing profit; construction funding0 keeps80k land loan; financing off clears all loans; Full settings survive Quick');

    await field('dealName', 'Funding native QA'); await page.locator('#btnSave').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('dmp_deals_v1') || '[]').length === 1);
    const downloaded = page.waitForEvent('download'); await page.locator('#btnExport').click(); const bytes = fs.readFileSync(await (await downloaded).path());
    const exported = JSON.parse(bytes); assert.equal(exported.inputs.fundingMode, 'split'); assert.equal(exported.inputs.landDownDollars, 20000); assert.equal(exported.inputs.purchaseClosingCosts, 5000);
    await page.locator('#btnReset').click(); await page.locator('#btnSaved').click(); await page.locator('[data-load="0"]').click();
    assert.equal(await money('cbProfit'), 57158); assert.equal(await money('cbCashForLandClosing'), 30548);
    await page.locator('#btnReset').click(); await page.locator('#importFile').setInputFiles({ name:'funding-qa.json', mimeType:'application/json', buffer:bytes });
    await page.waitForFunction(() => document.getElementById('dealName').value === 'Funding native QA');
    await page.reload({ waitUntil:'networkidle' }); assert.equal(await money('cbProfit'), 57158); assert.equal(await value('cbLandDown'), 20000);
    await page.evaluate(() => { navigator.clipboard.writeText = async text => { window.fundingCopied = text; }; });
    await page.locator('#btnCopy').click();
    const copied = await page.evaluate(() => window.fundingCopied); assert.match(copied, /20,000/); assert.match(copied, /165,001/);
    evidence.checks.push('Save/load/export/import/reload and copied summary preserve allocation, units, closing subset and total cash');

    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height:1000 }); await quiet();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'Combined overflow at' + width);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path:path.join(output, (live ? 'live-' : '') + 'combined-' + width + '.png'), fullPage:true });
      evidence.widths.push({ width, model:'combined', overflow:false });
    }
    for (const target of ['contract', 'lender']) { await tab(target); assert.equal(await page.locator('#budgetToolNotice').isVisible(), true); }
    await tab('loi'); assert.equal(await value('oPrice'), 100000); await tab('spec');
    await model('detailed'); await mode('full');
    assert.equal(await page.locator('#fundingMode').inputValue(), 'split'); assert.equal(await value('landDown'), 20000);
    assert.match(await page.locator('#fundingBreakdown').textContent(), /closing/i);
    await page.emulateMedia({ media:'print' }); assert.equal(await page.locator('#fundingBreakdown').isVisible(), true); await page.emulateMedia({ media:'screen' });
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height:1000 }); await quiet();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'Itemized overflow at' + width);
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path:path.join(output, (live ? 'live-' : '') + 'itemized-' + width + '.png'), fullPage:true });
      evidence.widths.push({ width, model:'itemized', overflow:false });
    }
    await tab('lender'); assert.match(await page.locator('#lenderFundingNotice').textContent(), /separate|own|independent/i); assert.equal(await page.locator('#lenderFundingNotice').isVisible(), true);
    await tab('contract'); assert.equal(await page.locator('#contractView').isVisible(), true);
    await tab('spec'); await mode('budget'); await field('allInCostPerSqft', 185); assert.equal(await money('budgetProfit'), 244925);
    evidence.checks.push('Combined GC/lender scope guards and full-price LOI retained; Itemized allocation survives model switch, results printable; standalone lender/GC remain available; all-in profit244925 unchanged');
    assert.deepEqual(evidence.errors, []); assert.deepEqual(evidence.posts, []); evidence.passed = true;
    evidence.visualBaseline = 'Screenshots generated for manual review; no automated image baseline comparison.';
  } finally { await browser.close(); fs.writeFileSync(path.join(__dirname, live ? 'funding-live.json' : 'funding-local.json'), JSON.stringify(evidence, null, 2) + '\n'); }
  console.log(JSON.stringify(evidence, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
