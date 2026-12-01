import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const base = 'http://127.0.0.1:' + Number(process.env.INQUIRY_DEMO_PORT || 4376);
async function request(path, options) {
  const response = await fetch(base + path, {...options, signal: AbortSignal.timeout(5000)});
  const body = await response.json();
  if (!response.ok) throw new Error(response.status + ' ' + body.message);
  return body;
}
async function run(arg) {
  let id = arg;
  if (arg === '--sample') {
    const {steps} = JSON.parse(await readFile(new URL('../../../docs/engineering/inquiry/api-examples.json',import.meta.url),'utf8'));
    const creation = steps.find(step => step.method === 'POST' && step.path === '/api/inquiries');
    const example = steps.find(step => step.method === 'PATCH' && step.http === 200);
    const record = await request('/api/inquiries', {method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':'d7-handoff-fixture-v1'},
      body:JSON.stringify(creation.body)});
    id = record.id;
    if (record.version === 1) {
      await request('/api/inquiries/'+id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(example.body)});
    }
  }
  if (!/^[a-f0-9-]{36}$/i.test(id || '')) throw new Error('请传入实际询盘 UUID，或使用 --sample 生成合成记录。');
  const detail = await request('/api/inquiries/'+id);
  const defaults = await request('/api/inquiries/'+id+'/quote-defaults');
  assert.equal(detail.status,'confirmed');
  assert.equal(defaults.inquiryId,detail.id);
  for (const key of ['version','customerId','productId']) assert.equal(defaults[key],detail[key]);
  const q = detail.fields.quantity;
  assert.equal(defaults.quantity,q.resolution === 'unresolved' ? null : q.value);
  assert.equal(defaults.unit,q.resolution === 'unresolved' ? null : q.unit);
  if (arg === '--sample') {
    assert.equal(defaults.quantity,1250,'专用样例已被修改，请使用独立演示库重测');
    assert.equal(defaults.unit,'Stück');
  }
  console.log(JSON.stringify(defaults,null,2));
}
run(process.argv[2]).catch(error=>{ console.error(error.message); process.exitCode=1; });
