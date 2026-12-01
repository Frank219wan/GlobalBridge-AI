// Exercises a private in-memory instance of the actual local demo server and a real browser.
const assert = require('node:assert/strict');
const path = require('node:path');
const {execFileSync, spawn} = require('node:child_process');
const {once} = require('node:events');
const fs = require('node:fs');
const {chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const root = path.resolve(__dirname, '..');
const samples = require('../../../docs/engineering/inquiry/cases.json');
const scenarios = [
  {id:'C-01', quantity:1250, unit:'Stück', destination:'Bremen, Deutschland', missing:[0,0]},
  {id:'C-02', quantity:600, unit:'units', destination:'Dresden, Germany', missing:[3,2]},
  {id:'C-03', quantity:950, unit:'units', destination:'Köln, Deutschland', missing:[4,3]},
];
async function save(page,method) {
  const response=page.waitForResponse(r=>r.request().method()===method && r.url().includes('/api/inquiries'));
  await page.click('#confirm');
  const result=await response;
  assert.ok(result.ok());
  const record=await result.json();
  await page.waitForSelector('#replyPanel:visible');
  return record;
}
async function checkVersion(page,record,expected) {
  await page.reload();
  await page.waitForSelector('#replyPanel:visible');
  assert.equal(await page.inputValue('#edit-quantity'),String(expected.quantity ?? ''));
  const detail=await (await page.request.get('/api'+new URL(page.url()).pathname)).json();
  assert.deepEqual(detail,record);
  const defaults=await (await page.request.get(await page.locator('#quoteDefaults').getAttribute('href'))).json();
  assert.deepEqual([defaults.inquiryId,defaults.version,defaults.customerId,defaults.productId,defaults.quantity,defaults.unit],
    [record.id,expected.version,record.customerId,record.productId,expected.quantity,expected.unit]);
  assert.equal(record.fields.destination.value,expected.destination);
  for (const lang of ['en','de']) {
    await page.selectOption('#replyLang',lang);
    const request=page.waitForResponse(r=>r.url().endsWith('/reply') && r.request().method()==='POST');
    await page.click('#generateReply');
    const result=await request;
    assert.equal(result.status(),200);
    const reply=await result.json();
    await page.waitForFunction(text=>document.querySelector('#replyText').value===text,reply.body);
    assert.equal(reply.mode,'template');
    assert.equal(reply.language,lang);
    assert.equal(reply.version,expected.version);
    assert.equal(reply.followUpItems.length,expected.missing);
    const terms = lang === 'en'
      ? {product:'product',quantity:'quantity',specification:'specifications',destination:'delivered',deliveryDate:'delivery date',paymentTerms:'payment terms'}
      : {product:'Produkt',quantity:'Menge',specification:'Spezifikationen',destination:'Ort',deliveryDate:'Liefertermin',paymentTerms:'Zahlungsbedingungen'};
    for (const [key,term] of Object.entries(terms)) {
      const asked = reply.followUpItems.some(question=>question.includes(term));
      assert.equal(asked,record.fields[key].resolution==='unresolved',lang+' follow-up: '+key);
    }
    assert.equal(reply.body.includes(lang==='en'?'Quantity:':'Menge:'),expected.quantity!==null);
    if (expected.quantity!==null) assert.ok(reply.body.includes(expected.quantity.toLocaleString(lang)+(lang==='en'?' units':' Stück')));
    for (const [key,field] of Object.entries(record.fields)) {
      if (key!=='quantity' && field.resolution!=='unresolved') assert.ok(reply.body.includes(field.value),key);
    }
    for (const stale of expected.exclude) assert.ok(!reply.body.includes(stale),'unexpected: '+stale);
    for (const question of reply.followUpItems) assert.ok(reply.body.includes(question));
  }
}
async function exercise(page,scenario) {
  const sample=samples.find(s=>s.id===scenario.id);
  await page.goto('/inquiries/new');
  await page.selectOption('#sample',sample.id);
  assert.equal(await page.inputValue('#source'),sample.inquiryText);
  await page.click('#analyze');
  for(const f of Object.values(sample.expected.fields)) {
    if(f.evidenceText) assert.ok((await page.locator('#fields').innerText()).includes(f.evidenceText));
  }
  const v1=await save(page,'POST');
  assert.equal(v1.version,1);
  const q=sample.expected.fields.quantity;
  const original=sample.expected.fields.destination.value;
  const exclude=sample.id==='C-03'?['800','1,200','1.200']:sample.id==='C-02'?['around March']:[];
  await checkVersion(page,v1,{version:1,quantity:q.value,unit:q.value===null?null:q.unit,destination:original,missing:scenario.missing[0],exclude});
  await page.fill('#edit-quantity',String(scenario.quantity));
  await page.fill('#edit-unit',scenario.unit);
  await page.fill('#edit-destination',scenario.destination);
  const v2=await save(page,'PATCH');
  assert.equal(v2.id,v1.id);
  assert.equal(v2.fields.quantity.resolution,'edited');
  await checkVersion(page,v2,{version:2,quantity:scenario.quantity,unit:scenario.unit,destination:scenario.destination,missing:scenario.missing[1],
    exclude:[...exclude,original,...(sample.id==='C-01'?['1,000','1.000']:[])]});
  // A saved correction must not appear to be still missing or under review.
  const tag=await page.locator('[data-field=quantity] .status').innerText();
  assert.match(tag,/已修订/,'saved quantity badge: '+tag);
  assert.ok(await page.locator('#sample').isHidden(),'saved record displays an unrelated fixture selector');
  console.log('PASS '+sample.id+' v1/v2, quote defaults and four bilingual replies');
}

async function main() {
  execFileSync(process.execPath,['demo/build.mjs'],{cwd:root});
  const port=Number(process.env.INQUIRY_QA_PORT || 18753);
  const baseURL='http://127.0.0.1:'+port;
  const server=spawn(process.execPath,['records/server.mjs'],{cwd:root,stdio:['ignore','pipe','inherit'],env:{
    ...process.env,INQUIRY_DEMO_PORT:String(port),INQUIRY_DEMO_DB:':memory:',DASHSCOPE_API_KEY:'',INQUIRY_MODEL_ID:'',INQUIRY_MODEL_BASE_URL:'',
  }});
  const exited=once(server,'exit');
  let browser;
  try {
    const ready=await Promise.race([once(server.stdout,'data').then(([s])=>String(s)),exited.then(()=>{throw new Error('Server failed to start');})]);
    assert.ok(ready.includes(baseURL));
    const dir=path.join(root,'dist','browser-qa');fs.mkdirSync(dir,{recursive:true});
    process.env.TMP=process.env.TEMP=dir;
    browser=await chromium.launch({channel:process.env.INQUIRY_QA_BROWSER || 'msedge'});
    const page=await browser.newPage({baseURL});
    page.setDefaultTimeout(8000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    for (const scenario of scenarios) await exercise(page,scenario);
    assert.deepEqual(errors,[]);
  } finally {
    if(browser) await browser.close();
    if(server.exitCode===null) server.kill();
    await exited;
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
