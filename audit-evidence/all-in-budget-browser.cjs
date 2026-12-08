// Optional isolated native Chrome QA; --live also verifies the published HTML hash.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'));
const live = process.argv.includes('--live'), url = 'https://math.therichmain.com/';
const output = process.env.BUDGET_QA_OUTPUT || '/tmp/mainmath-land-guide'; fs.mkdirSync(output, { recursive:true });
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
    const input = async (id, value) => { await page.locator('#' + id).fill(String(value)); await page.locator('#' + id).blur(); };
    const money = async id => num(await page.locator('#' + id).textContent());
    const mode = async value => page.locator('#segMode [data-mode="' + value + '"]').click();
    const tab = async value => page.locator('#segTab [data-tab="' + value + '"]').click();
    const assertBudget = async () => {
      await page.waitForFunction(() => window._last?.budget?.profit === 244925);
      for (const [id, value] of Object.entries({ budgetProfit:244925, budgetMargin:32.33, budgetTotal:512575, budgetBreakEven:196.81, budgetLand:151500, budgetProfitLand:269175 })) assert.equal(await money(id), value, id);
      assert.match(await page.locator('#budgetLandS').textContent(), /\$113,625 \(15%\) to \$151,500 \(20%\)/);
      assert.match(await page.locator('#budgetLandS').textContent(), /13\.20% of sale, within the 20% cap/);
      assert.equal(await page.locator('#budgetResults').isVisible(), true);
      assert.equal(await page.locator('#resultsCard').isVisible(), false);
      assert.equal(num(await page.locator('#buildCostPerSqft').inputValue()), 185);
      assert.equal(num(await page.locator('#allInCostPerSqft').inputValue()), 185);
    };
    await input('dealName', 'All-in budget browser QA');
    for (const [id, value] of Object.entries({ purchasePrice:100000, buildableSqft:2525, buildCostPerSqft:185, salePerSqft:300, buildMonths:6, sellMonths:3 })) await input(id, value);
    await page.locator('#profitLandDetails > summary').click(); await input('targetInline', 10);
    evidence.originalDetailedProfit = await money('kProfit');
    assert.equal(evidence.originalDetailedProfit, -8040);
    assert.equal(await money('solveLand'), 151500); assert.equal(await money('solveProfitLand'), 23409);
    assert.match(await page.locator('#solveLandS').textContent(), /\$113,625 \(15%\) to \$151,500 \(20%\)/);
    assert.match(await page.locator('#solveLandS').textContent(), /13\.20% of sale, within the 20% cap/);
    await mode('full'); assert.equal(await money('solveLand'), 151500); assert.equal(await money('solveProfitLand'), 23409);
    await input('salePerSqft', 0); assert.equal(await page.locator('#solveLand').textContent(), '—');
    await input('salePerSqft', 300); await mode('quick');
    evidence.checks.push('Quick Look and Full Underwrite show $151500 land cap and $113625–$151500 range independently from $23409 profit ceiling; $100000 is within cap at 13.2%; zero sale has no cap');
    await mode('budget'); await assertBudget();
    evidence.checks.push('Whole-project budget includes land and finance once; $244925 profit, 32.33% margin, $512575 total, $196.81 break-even; $151500 land cap separate from $269175 profit-based ceiling');
    await page.locator('#budgetProfitLandDetails > summary').click();
    await input('budgetTarget', 20); assert.equal(await money('budgetProfitLand'), 193425); assert.equal(await money('budgetLand'), 151500); assert.equal(await money('budgetProfit'), 244925);
    await input('budgetTarget', 10); await input('sellingCostPct', 0); assert.equal(await money('budgetProfit'), 290375); assert.equal(await money('budgetTotal'), 467125);
    await input('sellingCostPct', 6); await assertBudget(); evidence.checks.push('Profit target changes only separate profit ceiling; 20% land cap stays $151500; zero selling cost gives $290375 profit');
    await input('salePerSqft', 0); assert.equal(await page.locator('#budgetLand').textContent(), '—');
    await input('salePerSqft', 300); await input('buildableSqft', 3000); assert.equal(await money('budgetLand'), 180000);
    await input('salePerSqft', 400); assert.equal(await money('budgetLand'), 240000);
    await input('buildableSqft', 2525); await input('salePerSqft', 300); await assertBudget();
    await page.locator('#budgetProfitLandDetails > summary').click();
    evidence.checks.push('Budget land cap follows gross finished sale: size3000 × sale300 gives $180000; sale400 gives $240000; zero sale has no cap');
    await page.locator('#btnSave').click(); await page.waitForFunction(() => JSON.parse(localStorage.getItem('dmp_deals_v1') || '[]').length === 1);
    await page.reload({ waitUntil:'networkidle' }); await assertBudget();
    assert.equal(await page.evaluate(() => localStorage.getItem('dmp_mode_v1')), 'budget');
    await mode('full'); assert.equal(await money('kProfit'), evidence.originalDetailedProfit); await mode('budget');
    evidence.checks.push('Automatic reload and mode switches preserve independent detailed hard cost and complete project budget');
    // Isolate system clipboard; actual button and summary generation remain under test.
    await page.evaluate(() => { navigator.clipboard.writeText = async text => { window.copiedBudget = text; }; });
    await page.locator('#btnCopy').click();
    const copied = await page.evaluate(() => window.copiedBudget);
    for (const amount of ['$757,500', '$467,125', '$45,450', '$244,925']) assert.ok(copied.includes(amount), amount);
    assert.doesNotMatch(copied, /Cash \$\d|Return -?\d.*annualized/);
    assert.match(copied, /Land budget \(15–20% of sale\): \$113,625–\$151,500; 20% maximum \$151,500/);
    assert.match(copied, /Separate profit-based ceiling at 10% margin: \$269,175/);
    assert.match(copied, /Use the lower of this ceiling and the 20% land cap/);
    const pending = page.waitForEvent('download'); await page.locator('#btnExport').click(); const download = await pending;
    const bytes = fs.readFileSync(await download.path()), exported = JSON.parse(bytes);
    assert.equal(exported.mode, 'budget'); assert.equal(exported.inputs.allInCostPerSqft, 185); assert.equal(exported.inputs.buildCostPerSqft, 185);
    await page.locator('#btnReset').click();
    await page.locator('#importFile').setInputFiles({ name:'budget.json', mimeType:'application/json', buffer:bytes });
    await page.waitForFunction(() => document.getElementById('dealName').value === 'All-in budget browser QA'); await assertBudget();
    await mode('full'); await input('buildCostPerSqft', 400); await page.locator('#btnSaved').click(); await page.locator('#savedList [data-load="0"]').click(); await assertBudget();
    evidence.checks.push('Copy summary, actual JSON download/import, and saved-deal load preserve budget mode and independent costs');
    for (const target of ['contract', 'lender']) {
      await tab(target); assert.equal(await page.locator('#budgetToolNotice').isVisible(), true); assert.equal(await page.locator('#' + target + 'View').isVisible(), false);
      await page.locator('#budgetToFull').click(); assert.equal(await page.locator('#specView').isVisible(), true); assert.equal(await page.locator('#resultsCard').isVisible(), true);
      assert.equal(await page.locator('#budgetToolNotice').isVisible(), false); assert.equal(await page.evaluate(() => document.activeElement.id), 'buildCostPerSqft');
      await mode('budget');
    }
    await tab('loi'); assert.equal(num(await page.locator('#oPrice').inputValue()), 100000);
    assert.match(await page.locator('#oLetter').textContent(), /Purchase price\. \$100,000/);
    assert.match(await page.locator('#oOut').textContent(), /Land vs\. finished value13\.2%/);
    assert.match(await page.locator('#oOut').textContent(), /below the 15% target; within the 20% land cap/);
    evidence.checks.push('GC/lender guard prevents combined-budget pricing, focuses Full Underwrite; LOI retains $100000 land and $757500 finished value');
    await tab('spec'); await assertBudget();
    await page.waitForFunction(() => !document.getElementById('toast').classList.contains('show'));
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height:1000 }); await page.locator('#budgetResults').scrollIntoViewIfNeeded();
      await page.evaluate(() => { const card = document.getElementById('budgetResults'); scrollTo(0, scrollY + card.getBoundingClientRect().top - document.querySelector('header').getBoundingClientRect().height - 12); });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'page width ' + width);
      const box = await page.locator('#budgetResults').boundingBox(); assert.ok(box.x >= 0 && box.x + box.width <= width, 'budget card width ' + width);
      await page.screenshot({ path:path.join(output, (live ? 'live-' : '') + 'budget-' + width + '.png') });
      await page.locator('#budgetResults').screenshot({ path:path.join(output, (live ? 'live-' : '') + 'budget-card-' + width + '.png') });
      evidence.widths.push({ width, pageOverflow:false, budgetCardWithinViewport:true });
    }
    assert.deepEqual(evidence.errors, []); assert.deepEqual(evidence.posts, []); evidence.passed = true;
    evidence.visualBaseline = 'Updated land guide screenshots produced for manual inspection; no automated visual baseline comparison.';
  } finally {
    await browser.close(); fs.writeFileSync(path.join(__dirname, live ? 'land-guide-live.json' : 'land-guide-local.json'), JSON.stringify(evidence, null, 2) + '\n');
  }
  console.log(JSON.stringify(evidence, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
