// Isolated native Chrome regression; --live also verifies the exact published HTML.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'));
const live = process.argv.includes('--live'), url = 'https://math.therichmain.com/';
const output = '/tmp/mainmath-combined-workflow'; fs.mkdirSync(output, { recursive:true });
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
    const unit = async (id, v) => page.locator('#' + id + ' [data-unit="' + v + '"]').click();
    const quiet = async () => { await page.waitForFunction(() => !document.querySelector('canvas')); await page.waitForFunction(() => getComputedStyle(document.getElementById('toast')).opacity === '0'); };
    await page.locator('#cbProfit').waitFor({ state:'visible' });
    for (const [id, amount] of Object.entries({ cbPurchasePrice:100000, cbSqft:2525, cbBuildCost:180, cbSalePrice:300 })) await field(id, amount);
    assert.equal(await money('cbProfit'), 80336);
    assert.equal(await money('cbCash'), 136823);
    assert.equal(await money('cbCostBeforeSelling'), 631714);
    await page.locator('#cbPartner').check(); await page.locator('#cbProfitShare').fill('20');
    assert.equal(await money('cbMyProfit'), 16067); assert.equal(await money('cbPartnerProfit'), 64269);
    await unit('cbBuildUnit', 'total'); await unit('cbSaleUnit', 'total');
    assert.equal(await value('cbBuildCost'), 454500); assert.equal(await value('cbSalePrice'), 757500);
    assert.equal(await money('cbProfit'), 80336);
    await field('cbSqft', 3000); assert.equal(await money('cbProfit'), 80336);
    await field('cbSqft', 2525); await unit('cbBuildUnit', 'sqft'); await unit('cbSaleUnit', 'sqft');
    assert.equal(await value('cbBuildCost'), 180); assert.equal(await value('cbSalePrice'), 300);
    await page.locator('#cbLandSlider').press('End'); assert.equal(await page.locator('#cbLandSlider').inputValue(), '50'); assert.equal(await money('cbProfit'), 80336);
    await page.locator('#cbLandSlider').press('Home'); assert.equal(await page.locator('#cbLandSlider').inputValue(), '0'); assert.equal(await money('cbProfit'), 80336);
    evidence.checks.push('Quick fixture80336 profit/136823 cash; total/sqft conversions preserve current454500/757500; total amounts remain fixed when area changes; partner20% and land slider0–50 reconcile');
    await mode('full');
    for (const [id, amount] of Object.entries({ cbTimeline:14, cbLtc:85, cbRate:11, cbPoints:2, cbSellingCostPct:6 })) await field(id, amount);
    await page.locator('#cbUseLoan').check();
    assert.equal(await money('cbProfit'), 56416); assert.equal(await money('cbCash'), 160743); assert.equal(await money('cbCostBeforeSelling'), 655634);
    assert.equal(await money('cbMyProfit'), 11283); assert.equal(await money('cbPartnerProfit'), 45133);
    assert.match(await page.locator('#cbCashBreakdown').textContent(), /97,232/);
    assert.match(await page.locator('#cbCashBreakdown').textContent(), /63,511/);
    await field('cbHoldingCosts', 10000); await field('cbPurchasePrice', 110000); assert.equal(await value('cbHoldingCosts'), 10000);
    await field('cbPurchasePrice', 100000); await field('cbLtc', 70); await field('cbSellingCostPct', 5); await page.locator('#cbUseLoan').uncheck();
    assert.equal(await money('cbProfit'), 155125);
    await mode('quick'); assert.equal(await money('cbProfit'), 80336); await mode('full');
    assert.equal(await money('cbProfit'), 155125); assert.equal(await page.locator('#cbUseLoan').isChecked(), false);
    assert.equal(await value('cbHoldingCosts'), 10000); assert.equal(await value('cbSellingCostPct'), 5);
    await page.locator('#cbUseLoan').check(); assert.equal(await value('cbLtc'), 70);
    for (const [id, amount] of Object.entries({ cbHoldingCosts:27725, cbLtc:85, cbSellingCostPct:6 })) await field(id, amount);
    assert.equal(await money('cbProfit'), 56416);
    evidence.checks.push('Full fixture56416 profit/160743 cash; financing cash reconciles97232 equity+points and63511 interest; holding override survives primary edits; Full no-loan/LTC/selling survive Quick roundtrip');
    await unit('cbBuildUnit', 'total'); await unit('cbSaleUnit', 'total');
    await field('dealName', 'Combined native QA'); await page.locator('#btnSave').click();
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('dmp_deals_v1') || '[]').length === 1);
    const downloadPromise = page.waitForEvent('download'); await page.locator('#btnExport').click(); const download = await downloadPromise;
    const bytes = fs.readFileSync(await download.path()), exported = JSON.parse(bytes);
    assert.equal(exported.inputs.costModel, 'combined'); assert.equal(exported.inputs.buildUnit, 'total'); assert.equal(exported.inputs.saleUnit, 'total');
    await page.locator('#btnReset').click(); await page.locator('#btnSaved').click(); await page.locator('[data-load="0"]').click();
    assert.equal(await money('cbProfit'), 56416); assert.equal(await value('cbBuildCost'), 454500);
    await page.locator('#btnReset').click(); await page.locator('#importFile').setInputFiles({ name:'combined-qa.json', mimeType:'application/json', buffer:bytes });
    await page.waitForFunction(() => document.getElementById('dealName').value === 'Combined native QA');
    await page.reload({ waitUntil:'networkidle' }); assert.equal(await money('cbProfit'), 56416); assert.equal(await value('cbSalePrice'), 757500);
    await page.evaluate(() => { navigator.clipboard.writeText = async text => { window.combinedCopied = text; }; });
    await page.locator('#btnCopy').click();
    const copied = await page.evaluate(() => window.combinedCopied); assert.match(copied, /56,416/); assert.match(copied, /160,743/);
    evidence.checks.push('Save/load/reset/export/import/reload preserve combined scope, total units and56416 profit; copied summary includes total cash');
    for (const target of ['contract', 'lender']) { await tab(target); assert.equal(await page.locator('#budgetToolNotice').isVisible(), true); assert.match(await page.locator('#budgetToolMessage').textContent(), /construction/i); }
    await tab('loi'); assert.equal(await value('oPrice'), 100000);
    await tab('spec');
    assert.equal(await page.locator('#profitLandDetails, #solveProfitLand, #solveIrrS, #budgetProfitLandDetails, #budgetProfitLand').count(), 0);
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height:1000 });
      for (const selected of ['quick', 'full']) {
        await mode(selected); await quiet();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, selected + ' overflow at' + width);
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path:path.join(output, (live ? 'live-' : '') + selected + '-' + width + '.png'), fullPage:true });
        evidence.widths.push({ width, mode:selected, overflow:false });
      }
    }
    await page.setViewportSize({ width:1440, height:1000 }); await page.locator('#cbPartner').uncheck(); await model('detailed'); await mode('quick');
    for (const [id, amount] of Object.entries({ purchasePrice:100000, buildableSqft:2525, buildCostPerSqft:185, salePerSqft:300, buildMonths:6, sellMonths:3 })) await field(id, amount);
    assert.equal(await money('kProfit'), -8040); assert.equal(await money('kCash'), 192278);
    await mode('budget'); assert.equal(await money('budgetProfit'), 244925);
    evidence.checks.push('Aggregate GC/lender require cost breakdown; LOI links100000 land; removed profit ceilings remain absent; detailed old fixture−8040/192278 and all-in244925 stay distinct');
    assert.deepEqual(evidence.errors, []); assert.deepEqual(evidence.posts, []); evidence.passed = true;
    evidence.visualBaseline = 'Screenshots generated for manual review; no automated image baseline comparison.';
  } finally { await browser.close(); fs.writeFileSync(path.join(__dirname, live ? 'combined-workflow-live.json' : 'combined-workflow-local.json'), JSON.stringify(evidence, null, 2) + '\n'); }
  console.log(JSON.stringify(evidence, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
