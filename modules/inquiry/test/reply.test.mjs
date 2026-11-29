import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {generateReply} from '../records/reply.mjs';
const {steps}=JSON.parse(readFileSync(new URL('../../../docs/engineering/inquiry/api-examples.json',import.meta.url)));
const record=steps.find(s=>s.method==='PATCH' && s.http===200).response;
const get=()=>structuredClone(record);
for (const [language,quantity] of [['en','1,250 units'],['de','1.250 Stück']]) {
  test(language+' uses edited quantity and asks about unresolved payment',async()=>{
    const r=get();r.fields.paymentTerms.resolution='unresolved';r.fields.paymentTerms.value='SECRET_STALE';
    const draft=await generateReply(()=>r,{language,version:r.version},{useModel:false});
    assert.ok(draft.body.includes(quantity));assert.ok(!draft.body.includes('SECRET_STALE'));
    assert.equal(draft.followUpItems.length,1);assert.ok(draft.body.includes(draft.followUpItems[0]));
    assert.equal(draft.version,r.version);assert.equal(draft.mode,'template');
  });
}
test('unsupported language and stale version',async()=>{
  await assert.rejects(generateReply(get,{language:'fr',version:2}),{status:422});
  await assert.rejects(generateReply(get,{language:'en',version:1}),{status:409});
});
test('model orders only confirmed facts',async()=>{
  const draft=await generateReply(get,{language:'en',version:2},{useModel:true,model:async(_,input)=>{
    const {facts}=JSON.parse(input);assert.equal(facts.quantity,'1,250 units');
    return {candidate:{introduction:1,order:Object.keys(facts).reverse()}};
  }});
  assert.equal(draft.mode,'model-assisted');
  assert.ok(draft.body.indexOf('Requested payment terms:')<draft.body.indexOf('Product:'));
  await assert.rejects(generateReply(get,{language:'en',version:2},{useModel:true,model:async()=>({candidate:{order:['price'],introduction:0}})}),{status:503});
});
test('version changes during generation',async()=>{
  const r=get();
  await assert.rejects(generateReply(()=>r,{language:'de',version:r.version},{useModel:true,
    model:async(_,input)=>{r.version++;return {candidate:{order:Object.keys(JSON.parse(input).facts),introduction:0}};}}),{status:409});
});
