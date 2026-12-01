import test from 'node:test';
import assert from 'node:assert/strict';
import {quoteDefaults} from '../records/quote-defaults.mjs';
const record={id:'inquiry',version:2,status:'confirmed',customerId:'customer',productId:'product'};
for(const [resolution,qty,expected] of [['edited',1250,1250],['accepted',1000,1000],['unresolved',800,null]]) {
  test('quote defaults: '+resolution,()=>{
    const result=quoteDefaults({...record,fields:{quantity:{resolution,value:qty,unit:'Stück'}}});
    assert.equal(result.quantity,expected);
    assert.equal(result.unit,expected===null?null:'Stück');
    assert.equal(result.missingFields.includes('quantity'),expected===null);
    assert.deepEqual([result.inquiryId,result.version,result.customerId,result.productId],['inquiry',2,'customer','product']);
    assert.equal(result.unitPrice,null);
  });
}
