// Run against a disposable loopback database. Playwright may come from E's test installation.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

async function main() {
  const base = new URL(process.env.INQUIRY_QA_ORIGIN);
  const port = Number(process.env.INQUIRY_QA_CDP_PORT);
  assert.equal(base.hostname, '127.0.0.1');
  const browser = await chromium.connectOverCDP('http://127.0.0.1:' + port);
  const context = browser.contexts()[0];
  const page = context.pages().find(p => p.url().startsWith(base.origin));
  assert.ok(page, 'Expected inquiry WebView2 page');
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  try {
    await page.goto(base.origin+'/inquiries/new');
    await page.click('#analyze');
    assert.equal(await page.locator('[data-testid=inquiry-field]').count(),6);
    await page.fill('#edit-quantity','1250');
    // Commit on server, then drop the response. Retrying must reuse the submission key.
    let committed;
    await page.route('**/api/inquiries',async route=>{
      const response=await route.fetch();
      committed=await response.json();
      await route.abort('failed');
    },{times:1});
    await page.click('#confirm');
    await page.waitForFunction(()=>document.querySelector('#validation').textContent.length>0);
    assert.equal(await page.inputValue('#edit-quantity'),'1250');
    await page.click('#confirm');
    await page.waitForURL(base.origin+'/inquiries/'+committed.id);
    const detail=page.url();
    await page.reload();
    await page.waitForSelector('#replyPanel');
    for (const language of ['en','de']) {
      await page.getByTestId('reply-tab').selectOption(language);
      await page.click('#generateReply');
      await page.waitForFunction(lang=>document.querySelector('#replyStatus').textContent.includes(lang.toUpperCase()),language);
      assert.ok((await page.inputValue('#replyText')).includes(language==='en'?'1,250 units':'1.250 Stück'));
    }
    await page.fill('#replySubject','QA revised subject');
    await page.click('#copyReply');
    await page.waitForFunction(()=>document.querySelector('#replyStatus').textContent.includes('已复制'));
    // Read back only after the test's own successful write.
    await context.grantPermissions(['clipboard-read','clipboard-write'],{origin:base.origin});
    assert.ok((await page.evaluate(()=>navigator.clipboard.readText())).startsWith('QA revised subject'));
    for(const status of [503,504]) {
      await page.route('**/reply',r=>r.fulfill({status,json:{code:'MODEL_FAILURE',message:'模型请求失败，请重试。',requestId:'qa-reply'}}),{times:1});
      page.once('dialog',d=>d.accept());
      await page.click('#generateReply');
      await page.waitForFunction(()=>document.querySelector('#replyStatus').textContent.includes('qa-reply'));
      assert.equal(await page.inputValue('#replySubject'),'QA revised subject');
    }
    await page.route('**/reply',r=>r.fulfill({contentType:'application/json',body:'invalid json'}),{times:1});
    page.once('dialog',d=>d.accept());
    await page.click('#generateReply');
    await page.waitForFunction(()=>document.querySelector('#replyStatus').textContent.includes('无法读取'));
    assert.equal(await page.inputValue('#replySubject'),'QA revised subject');
    page.once('dialog',d=>d.accept());
    await page.click('#generateReply');
    await page.waitForFunction(()=>document.querySelector('#replyStatus').textContent.includes('DE'));
    await page.fill('#replySubject','QA revised subject');
    const api=base.origin+'/api/inquiries/'+committed.id;
    const record=await (await fetch(api)).json();
    const updated=await fetch(api,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({
      version:record.version,fields:{quantity:{...record.fields.quantity,value:1400}}
    })});
    assert.equal(updated.status,200);
    page.once('dialog',d=>d.accept());
    await page.click('#generateReply');
    await page.waitForFunction(()=>document.querySelector('#copyReply').disabled);
    assert.equal(await page.inputValue('#replySubject'),'QA revised subject');
    await page.fill('#edit-quantity','1500');
    await page.click('#confirm');
    await page.waitForFunction(()=>document.querySelector('#validation').textContent.includes('重新打开'));
    assert.equal(await page.inputValue('#edit-quantity'),'1500');
    await page.goto(detail);
    await page.click('#quoteDefaults');
    await page.waitForURL(api+'/quote-defaults');
    const handoff=await (await fetch(page.url())).json();
    assert.equal(handoff.quantity,1400);assert.equal(handoff.version,2);
    await page.goto(base.origin+'/inquiries/00000000-0000-4000-8000-ffffffffffff');
    await page.waitForFunction(()=>document.querySelector('#message').textContent.includes('找不到此询盘'));
    assert.deepEqual(errors,[]);
    console.log('PASS: WebView2 input, lost-save retry, reload, bilingual drafts, edited clipboard readback, provider failure/timeout feedback, draft retention, stale-copy guard, save conflict, in-view handoff, missing record.');
  } finally { await browser.close(); }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
