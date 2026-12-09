// Native Chrome UI checks in an isolated context. Requests that could write are blocked.
// Screenshots are review artifacts, not automated visual-baseline comparisons.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), crypto = require('node:crypto');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..'), html = fs.readFileSync(path.join(root, 'index.html'));
const live = process.argv.includes('--live'), url = 'https://math.therichmain.com/';
const output = '/tmp/mainmath-usability'; fs.mkdirSync(output, { recursive:true });
const evidence = { time:new Date().toISOString(), live, sourceSha256:crypto.createHash('sha256').update(html).digest('hex'), errors:[], blockedWrites:[], checks:[], viewports:[], screenshots:[] };
const prefix = live ? 'live-' : '';
(async () => {
  const browser = await chromium.launch({ headless:true, executablePath:process.env.CHROME_EXECUTABLE || undefined });
  try {
    const context = await browser.newContext({ viewport:{ width:1440, height:900 }, deviceScaleFactor:1 });
    await context.route('**/*', route => {
      if (!['GET','HEAD','OPTIONS'].includes(route.request().method())) { evidence.blockedWrites.push(route.request().url()); return route.abort(); }
      if (!live && route.request().url() === url) return route.fulfill({ status:200, contentType:'text/html', body:html });
      return route.continue();
    });
    const page = await context.newPage(); page.on('pageerror', e => evidence.errors.push(e.message));
    const response = await page.goto(url, { waitUntil:'networkidle' }); assert.equal(response.status(), 200);
    if (live) assert.equal(crypto.createHash('sha256').update(await response.body()).digest('hex'), evidence.sourceSha256);
    const field = async (id, value) => { await page.locator('#' + id).fill(String(value)); await page.locator('#' + id).blur(); };
    const text = id => page.locator('#' + id).textContent();
    const mode = async v => page.locator('#segMode [data-mode="' + v + '"]').click();
    const model = async v => page.locator('#segCostModel [data-cost-model="' + v + '"]').click();
    const tab = async v => { await page.locator('#segTab [data-tab="' + v + '"]').click(); await page.evaluate(() => window.scrollTo(0,0)); };
    const screenshot = async name => {
      // Let the compositor catch up after viewport/scroll changes so sticky layers are current.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const file = path.join(output, prefix + name + '.png'); await page.screenshot({ path:file }); evidence.screenshots.push(file);
    };
    const quiet = async () => { await page.waitForFunction(() => !document.querySelector('canvas')); await page.waitForFunction(() => getComputedStyle(document.getElementById('toast')).opacity === '0'); };
    const viewport = async (width, name) => {
      await page.setViewportSize({ width, height:900 }); await quiet(); await page.evaluate(() => window.scrollTo(0,0));
      const metrics = await page.evaluate(() => ({ width:innerWidth, scrollWidth:document.documentElement.scrollWidth, heading:document.querySelector('#toolTitle').textContent, dockVisible:getComputedStyle(document.querySelector('#resultDock')).display !== 'none', firstVisibleInput:[...document.querySelectorAll('input')].find(el => el.getClientRects().length)?.getBoundingClientRect().top }));
      assert.ok(metrics.scrollWidth <= width, name + ' overflows at ' + width);
      evidence.viewports.push({ name, ...metrics }); await screenshot(name + '-' + width);
    };
    const jump = async id => {
      await page.locator('#jumpResults').click();
      const position = await page.evaluate(target => {
        const node=document.getElementById(target), rect=node.getBoundingClientRect(), header=document.querySelector('header').getBoundingClientRect(), dock=document.getElementById('resultDock').getBoundingClientRect();
        return { active:document.activeElement.id, top:rect.top, headerBottom:header.bottom, dockTop:dock.top };
      }, id);
      assert.equal(position.active, id); assert.ok(position.top >= position.headerBottom - 2, id + ' starts behind the sticky header: ' + JSON.stringify(position));
      assert.ok(position.top < position.dockTop, id + ' starts below the dock');
      evidence.checks.push('Mobile results jump focuses ' + id + ' and places it below the sticky header');
    };

    assert.deepEqual(await page.locator('#segTab .nav-title').allTextContents(), ['Deal','Builder','Loan','Offer']);
    assert.match(await text('toolTitle'), /Deal calculator/);
    for (const width of [375,768,1440]) await viewport(width,'combined-quick');
    await mode('full');
    for (const [id, value] of Object.entries({ cbPurchasePrice:100000, cbSqft:2525, cbBuildCost:180, cbSalePrice:300, cbHoldingCosts:27725, cbTimeline:14, cbLtc:85, cbRate:11, cbPoints:2, cbSellingCostPct:6 })) await field(id,value);
    await page.locator('#cbFundingMode').selectOption('split'); await page.locator('#cbLandDownUnit').selectOption('dollars'); await field('cbLandDown',20000);
    await page.setViewportSize({width:375,height:900});
    assert.equal(await page.locator('#resultDock').isVisible(),true);
    assert.equal(await text('dockProfit'), await text('cbProfit')); assert.equal(await text('dockCash'),await text('cbCash'));
    const before = await text('dockProfit'); await field('cbSalePrice',310); assert.notEqual(await text('dockProfit'),before); assert.equal(await text('dockProfit'),await text('cbProfit')); await field('cbSalePrice',300);
    await jump('cbResults'); await quiet(); await screenshot('combined-results-375');
    evidence.checks.push('Mobile summary uses current whole-project profit/cash and updates after editing sale price');

    const summary = page.locator('#cbResults .analysis-details').first().locator('summary');
    await summary.focus(); const initialOpen = await summary.evaluate(el=>el.parentElement.open);
    await page.keyboard.press('Enter'); assert.equal(await summary.evaluate(el=>el.parentElement.open),!initialOpen);
    await page.keyboard.press('Space'); assert.equal(await summary.evaluate(el=>el.parentElement.open),initialOpen);
    const beforePrint = await page.locator('.analysis-details').evaluateAll(els=>els.map(el=>el.open));
    await page.evaluate(()=>window.dispatchEvent(new Event('beforeprint')));
    assert.ok((await page.locator('.analysis-details').evaluateAll(els=>els.map(el=>el.open))).every(Boolean));
    await page.emulateMedia({media:'print'}); assert.equal(await page.locator('#resultDock').isVisible(),false); assert.equal(await page.locator('#cbBreakdown').isVisible(),true); assert.equal(await page.locator('#cbCashBreakdown').isVisible(),true);
    await page.evaluate(()=>window.dispatchEvent(new Event('afterprint'))); await page.emulateMedia({media:'screen'});
    assert.deepEqual(await page.locator('.analysis-details').evaluateAll(els=>els.map(el=>el.open)),beforePrint);
    evidence.checks.push('Native details respond to Enter/Space; print expands all analysis details and restores prior state');

    await tab('lender'); assert.equal(await page.locator('#resultDock').isVisible(),false); assert.equal(await page.locator('#budgetToCombinedFunding').isVisible(),true);
    await page.locator('#btnHow').click();
    assert.equal(await page.locator('#workflowHelp').isVisible(),true); assert.equal(await page.locator('#workflowHelp').evaluate(el=>el.open),true);
    assert.equal(await page.locator('#workflowHelp > summary').evaluate(el=>document.activeElement===el),true);
    await page.reload({waitUntil:'networkidle'});
    await page.locator('#budgetToCombinedFunding').click(); assert.equal(await page.locator('#cbFundingMode').evaluate(el=>document.activeElement===el),true);
    assert.equal(await page.locator('#cbFundingMode').inputValue(),'split'); assert.equal(await page.locator('#cbLandDown').inputValue(),'20,000'); assert.equal(await page.locator('#segCostModel [data-cost-model="combined"]').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#cbBuildCost').inputValue(),'180');
    await page.locator('#cbUseLoan').uncheck(); await tab('lender'); await page.locator('#budgetToCombinedFunding').click(); assert.equal(await page.locator('#cbUseLoan').evaluate(el=>document.activeElement===el),true); await page.locator('#cbUseLoan').check();
    evidence.checks.push('Combined Loan guard opens visible global Help; financing shortcut preserves combined quote/funding and focuses the funding method or disabled-loan toggle');

    await field('dealName','Usability undo sample'); const profit = await text('cbProfit'), cash = await text('cbCash');
    await page.locator('#btnReset').click(); assert.equal(await page.locator('#resetNotice').isVisible(),true); await page.locator('#undoReset').click();
    assert.equal(await page.locator('#dealName').inputValue(),'Usability undo sample'); assert.equal(await text('cbProfit'),profit); assert.equal(await text('cbCash'),cash); assert.equal(await page.locator('#cbLandDown').inputValue(),'20,000'); assert.equal(await page.locator('#resetNotice').isVisible(),false);
    await page.locator('#btnReset').click(); await field('cbPurchasePrice',110000); assert.equal(await page.locator('#resetNotice').isVisible(),false);
    evidence.checks.push('Reset is reversible including deal name, mode, quote and funding; later edits dismiss stale undo');

    await mode('full');
    for (const width of [375,768,1440]) await viewport(width,'combined-full');
    await page.setViewportSize({width:375,height:900}); await page.locator('#btnSave').scrollIntoViewIfNeeded(); await quiet(); await screenshot('combined-save-375');
    for (const target of ['contract','lender','loi']) { await tab(target); assert.equal(await page.locator('#resultDock').isVisible(),false); assert.ok((await text('toolTitle')).trim()); await viewport(375,'combined-' + target); }
    await tab('spec'); await model('detailed'); await mode('full');
    for (const width of [375,768,1440]) {
      for (const target of ['spec','contract','lender','loi']) {
        await tab(target); assert.ok((await text('toolTitle')).trim()); assert.equal(await page.locator('#' + ({spec:'specView',contract:'contractView',lender:'lenderView',loi:'loiView'}[target])).isVisible(),true);
        await viewport(width,'itemized-' + target);
        if(target !== 'spec') assert.equal(await page.locator('#resultDock').isVisible(),false);
        if(width===375 && target==='contract') {
          const guide=page.locator('#contractView .workflow-steps'); assert.equal(await guide.evaluate(el=>el.open),false);
          await guide.locator('summary').focus(); await page.keyboard.press('Enter'); assert.equal(await guide.evaluate(el=>el.open),true);
          await page.keyboard.press('Space'); assert.equal(await guide.evaluate(el=>el.open),false);
        }
      }
    }
    await tab('spec'); await page.setViewportSize({width:375,height:900}); await jump('resultsCard');
    await mode('budget'); await field('allInCostPerSqft',185); assert.equal(await text('dockCash'),'Not estimated'); assert.equal(await text('dockProfit'),await text('budgetProfit')); await jump('budgetResults'); await quiet(); await screenshot('all-in-results-375');
    for (const width of [375,768,1440]) await viewport(width,'all-in');
    evidence.checks.push('All-in cash says Not estimated; all four tools and all three budget workflows fit 375/768/1440px without horizontal overflow');
    assert.deepEqual(evidence.errors,[]); assert.deepEqual(evidence.blockedWrites,[]); evidence.passed=true;
    evidence.visualBaseline='Representative screenshots saved for manual review; no automated visual-baseline comparison.';
  } catch(error) { evidence.failure=error.stack; throw error; }
  finally { await browser.close(); fs.writeFileSync(path.join(__dirname,live?'usability-live.json':'usability-local.json'),JSON.stringify(evidence,null,2)+'\n'); }
  console.log(JSON.stringify(evidence,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
