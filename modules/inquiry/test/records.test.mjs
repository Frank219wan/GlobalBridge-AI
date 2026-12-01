import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openRecords} from '../records/store.mjs';
const sample=JSON.parse(readFileSync(new URL('../../../docs/engineering/inquiry/api-examples.json',import.meta.url))).steps[1].body;
function scenario(name,fn) {test(name,()=>{const db=openRecords(':memory:');try {fn(db);}finally{db.close();}});}
scenario('duplicate submit returns same id and changed content conflicts',db=>{
 const first=db.create('a','same',sample);
 assert.equal(db.create('a','same',sample).record.id,first.record.id);
 assert.throws(()=>db.create('a','same',{...sample,risks:['new']}),{status:409});
 assert.notEqual(db.create('b','same',sample).record.id,first.record.id);
});
scenario('workspace isolation and atomic version update',db=>{
 const {id}=db.create('a','1',sample).record;
 const patch={version:1,fields:{quantity:{...sample.fields.quantity,value:1250}}};
 assert.throws(()=>db.update('b',id,patch),{status:404});
 assert.equal(db.update('a',id,patch).version,2);
 assert.throws(()=>db.update('a',id,patch),{status:409});
 assert.equal(db.get('a',id).fields.quantity.value,1250);
});
scenario('null unresolved quantity, evidence retention and negative quantity',db=>{
 const {id}=db.create('a','one',sample).record;
 const quantity={...sample.fields.quantity,value:null,unit:null,resolution:'unresolved'};
 assert.equal(db.update('a',id,{version:1,fields:{quantity}}).fields.quantity.value,null);
 for(const bad of [{...sample.fields.quantity,value:-1},{...sample.fields.quantity,evidenceText:'raw text'}])
   assert.throws(()=>db.update('a',id,{version:2,fields:{quantity:bad}}),{status:422});
});
scenario('cursor pages without duplicated rows',db=>{
 for(let i=0;i<22;i++) db.create('a',String(i),sample);
 const first=db.list('a'), second=db.list('a',first.nextCursor);
 assert.equal(first.items.length,20);assert.equal(second.items.length,2);
 assert.equal(new Set([...first.items,...second.items].map(x=>x.id)).size,22);
 assert.equal(second.nextCursor,null);
});
