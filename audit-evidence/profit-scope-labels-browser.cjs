// Optional isolated native Chrome verification. --live checks the deployed HTML hash.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'));
const live = process.argv.includes('--live'), url = 'https://math.therichmain.com/';
const output = '/tmp/mainmath-profit-scope-labels'; fs.mkdirSync(output, { recursive:true });
const evidence = { time:new Date().toISOString(), live, sourceSha256:crypto.createHash('sha256').update(html).digest('hex'), errors:[], posts:[], checks:[], widths:[], tutorial:[] };
const num = text => Number(String(text).replace(/[^0-9.+-]/g, ''));
(async () => {
  const browser = await chromium.launch({ headless:true, executablePath:process.env.CHROME_EXECUTABLE || undefined });
  try {
    const context = await browser.newContext({ viewport:{ width:1440, height:1000 }, deviceScaleFactor:2 });
    await context.route('**/*', route => {
      if (route.request().method() === 'POST') { evidence.posts.push(route.request().url()); return route.abort(); }
      if (!live && route.request().url() === url) return route.fulfill({ status:200, contentType:'text/html', body:html });
      return route.continue();
    });
    const page = await context.newPage(); page.on('pageerror', e => evidence.errors.push(e.message));
    const response = await page.goto(url, { waitUntil:'networkidle' }); assert.equal(response.status(), 200);
    if (live) assert.equal(crypto.createHash('sha256').update(await response.body()).digest('hex'), evidence.sourceSha256);
    const input = async (id, value) => { await page.locator('#' + id).fill(String(value)); await page.locator('#' + id).blur(); };
    const money = async selector => num(await page.locator(selector).textContent());
    const mode = async value => page.locator('#segMode [data-mode="' + value + '"]').click();
    const tab = async value => page.locator('#segTab [data-tab="' + value + '"]').click();
    const copy = async () => { await page.evaluate(() => { navigator.clipboard.writeText = async text => { window.copiedScope = text; }; }); await page.locator('#btnCopy').click(); return page.evaluate(() => window.copiedScope); };
    const quiet = async () => { await page.waitForFunction(() => getComputedStyle(document.getElementById('toast')).opacity === '0'); await page.waitForFunction(() => !document.querySelector('canvas')); };
    const fixture = async values => { for (const [id, value] of Object.entries(values)) await input(id, value); };
    await fixture({ purchasePrice:100000, buildableSqft:2525, buildCostPerSqft:185, salePerSqft:300, buildMonths:6, sellMonths:3 });
    assert.equal(await money('#kProfit'), -8040);
    assert.equal(await money('#kCash'), 192278);
    assert.match(await page.locator('#kProfit').locator('..').textContent(), /Projected profit.*before income taxes/s);
    assert.match(await page.locator('#kCash').locator('..').textContent(), /even monthly spending and loan draws/);
    assert.match(await page.locator('#heroProfit').textContent(), /projected profit before income taxes/);
    assert.match(await copy(), /Projected profit before income taxes.*-\$8,040/);
    assert.equal(await page.locator('#profitLandDetails, #solveProfitLand, #solveIrrS, #budgetProfitLandDetails, #budgetProfitLand').count(), 0);
    await page.locator('#landBudgetSlider').press('End'); assert.equal(await money('#solveLand'), 378750);
    assert.equal(await page.locator('#landBudgetSlider').inputValue(), '50'); assert.equal(await money('#kProfit'), -8040);
    await page.locator('#landBudgetSlider').press('Home'); assert.equal(await money('#solveLand'), 0);
    await mode('budget'); assert.equal(await money('#budgetProfit'), 244925);
    assert.equal(await money('#budgetTotal'), 512575);
    assert.match(await page.locator('#budgetProfit').locator('..').textContent(), /Projected profit.*before income taxes/s);
    assert.match(await copy(), /Projected profit before income taxes \$244,925/);
    await page.locator('#budgetLandSlider').press('End'); assert.equal(await money('#budgetLand'), 378750); assert.equal(await money('#budgetProfit'), 244925);
    evidence.checks.push('User example: detailed -8040 profit /192278 peak cash; all-in244925 profit /512575 total; before-income-tax wording and copied summaries; slider0–50 leaves actual profit unchanged; removed ceilings absent');
    await mode('quick'); await tab('lender');
    assert.equal(await money('#lOut > .grand > b'), 180278);
    assert.equal(180278 + 12000, 192278);
    assert.equal(await page.locator('#lOut > .grand > span').textContent(), 'Cash for this financing scenario');
    assert.match(await page.locator('#lHint').textContent(), /^Lender cost basis/);
    const scope = await page.locator('#lCashScope').textContent();
    for (const term of ['Financing cash only', 'property taxes, insurance and utilities', 'separate due diligence', 'cash shortfall at sale']) assert.ok(scope.includes(term));
    assert.equal(await page.locator('#lOut > .grand + #lCashScope').count(), 1, 'exclusions are immediately beside cash total');
    await page.locator('[aria-controls="help-lLtc"]').click();
    assert.match(await page.locator('#help-lLtc').textContent(), /lender cost basis.*not the full project cost/s);
    await page.keyboard.press('Escape');
    evidence.checks.push('Lender180278 financing cash +12000 excluded carry reconciles to192278 Spec cash; adjacent exclusions and cost-basis help are visible');
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height:1000 });
      for (const view of ['quick', 'budget', 'lender']) {
        if (view === 'lender') { await tab('spec'); await mode('quick'); await tab('lender'); } else { await tab('spec'); await mode(view); }
        const selector = view === 'lender' ? '#lOut > .grand' : view === 'budget' ? '#budgetResults' : '#resultsCard';
        await page.locator(selector).evaluate(element => { const header = document.querySelector('header'); const inset = header ? header.getBoundingClientRect().height + 12 : 90; window.scrollTo(0, element.getBoundingClientRect().top + scrollY - inset); }); await quiet();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, view + ' overflow at ' + width);
        await page.screenshot({ path:path.join(output, (live ? 'live-' : '') + view + '-' + width + '.png') });
        evidence.widths.push({ width, view, overflow:false });
      }
    }
    await tab('spec'); await mode('quick'); await page.locator('#btnReset').click();
    await fixture({ purchasePrice:150000, buildableSqft:2000, buildCostPerSqft:150, salePerSqft:400, buildMonths:12, sellMonths:2 });
    assert.equal(await money('#kProfit'), 163893);
    assert.match(await page.locator('#breakdown').textContent(), /Projected profit before income taxes/);
    await quiet();
    const moneyTarget = page.locator('#breakdown').locator('..'); await moneyTarget.scrollIntoViewIfNeeded();
    const moneyFile = 't1-money-b.png', moneyDestination = live ? path.join(output, 'live-' + moneyFile) : path.join(root, 'tutorial/img', moneyFile);
    const moneyBytes = await moneyTarget.screenshot({ path:moneyDestination });
    const moneyImage = { filename:moneyFile, profit:163893, width:moneyBytes.readUInt32BE(16), height:moneyBytes.readUInt32BE(20), sha256:crypto.createHash('sha256').update(moneyBytes).digest('hex') };
    if (live) { const published = await context.request.get(url + 'tutorial/img/' + moneyFile); assert.equal(published.status(), 200); const body = await published.body(); const local = fs.readFileSync(path.join(root, 'tutorial/img', moneyFile)); assert.equal(crypto.createHash('sha256').update(body).digest('hex'), crypto.createHash('sha256').update(local).digest('hex')); moneyImage.publishedMatchesLocal = true; }
    evidence.tutorial.push(moneyImage);
    await tab('lender');
    const tutorialShot = async (filename, cash, loan) => {
      assert.equal(await money('#lOut > .grand > b'), cash); assert.equal(await money('#lOut > .solver > .v'), loan);
      await quiet();
      await page.evaluate(() => { const grand = document.querySelector('#lOut > .grand'), hint = document.getElementById('lCashScope'), wrapper = document.createElement('div'); wrapper.id = 'qaCashShot'; grand.before(wrapper); wrapper.append(grand, hint); wrapper.style.display = 'flow-root'; });
      const target = page.locator('#qaCashShot'); await target.scrollIntoViewIfNeeded();
      const destination = live ? path.join(output, 'live-' + filename) : path.join(root, 'tutorial/img', filename);
      const bytes = await target.screenshot({ path:destination });
      const image = { filename, cash, loan, width:bytes.readUInt32BE(16), height:bytes.readUInt32BE(20), sha256:crypto.createHash('sha256').update(bytes).digest('hex') };
      if (live) { const published = await context.request.get(url + 'tutorial/img/' + filename); assert.equal(published.status(), 200); const body = await published.body(); const local = fs.readFileSync(path.join(root, 'tutorial/img', filename)); assert.equal(crypto.createHash('sha256').update(body).digest('hex'), crypto.createHash('sha256').update(local).digest('hex')); image.publishedMatchesLocal = true; }
      evidence.tutorial.push(image);
    };
    await tutorialShot('t3-grand.png', 155355, 414752);
    await page.locator('#swReserve').click(); await tutorialShot('t3-grand-res.png', 126894, 444976);
    evidence.checks.push('Tutorial fixture163893 projected profit before income taxes; lender155355 cash/414752 loan; reserve126894 cash/444976 loan; screenshots include money breakdown and adjacent lender exclusions');
    assert.deepEqual(evidence.errors, []); assert.deepEqual(evidence.posts, []); evidence.passed = true;
    evidence.visualBaseline = 'Screenshots generated for manual review; no automated visual baseline diff.';
  } finally { await browser.close(); fs.writeFileSync(path.join(__dirname, live ? 'profit-scope-labels-live.json' : 'profit-scope-labels-local.json'), JSON.stringify(evidence, null, 2) + '\n'); }
  console.log(JSON.stringify(evidence, null, 2));
})().catch(error => { console.error(error); process.exitCode = 1; });
