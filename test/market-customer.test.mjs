import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {SearchIntelligenceService,MockSearchProvider,fixtures,mockPolicy} from '@globalbridge/search-intelligence';
import {marketCustomerBusiness,MarketFailure} from '../lib/market-customer.mjs';
import {configuredTeamModel} from '../lib/market-model-config.mjs';

const one=randomUUID(),two=randomUUID(),productId=randomUUID();
function memory(){
 const products=new Map([[one+'|'+productId,{id:productId,workspaceId:one,name:'Smart Home Sensor',specifications:'KNX',introduction:'Building automation',archivedAt:null}]]),runs=[],customers=[];
 return {getProduct:async(w,id)=>products.get(w+'|'+id),saveRun:async(w,record)=>{const run={...record,id:randomUUID(),workspaceId:w,candidates:[],evidence:record.sources};for(const x of record.candidates)run.candidates.push({...x,id:randomUUID(),workspaceId:w,marketRunId:run.id,productId:record.productId,evidence:x.evidence});runs.push(run);return run},listRuns:async(w)=>({items:runs.filter(r=>r.workspaceId===w),nextCursor:null}),getRun:async(w,id)=>runs.find(r=>r.workspaceId===w&&r.id===id),getCandidate:async(w,runId,id)=>{const run=runs.find(r=>r.workspaceId===w&&r.id===runId);const candidate=run?.candidates.find(c=>c.id===id);return candidate?{...candidate,marketRun:run}:null},saveCustomer:async(w,data)=>{const old=customers.find(c=>c.workspaceId===w&&c.canonicalKey===data.canonicalKey);if(old)return {...old,alreadySaved:true};const created={...data,id:randomUUID(),workspaceId:w,alreadySaved:false};customers.push(created);return created},getCustomer:async(w,id)=>{const customer=customers.find(c=>c.workspaceId===w&&c.id===id);if(!customer)return null;const candidate=runs.flatMap(r=>r.candidates).find(c=>c.id===customer.candidateId);return {...customer,candidate}},listCustomers:async(w)=>({items:customers.filter(c=>c.workspaceId===w),nextCursor:null})};
}
function setup(overseasFixtures=fixtures,zhihuBehavior='ok',overseasBehavior='ok'){
 const repo=memory();const core=new SearchIntelligenceService({zhihu:new MockSearchProvider('zhihu',[],zhihuBehavior),overseas:new MockSearchProvider('overseas',overseasFixtures,overseasBehavior)});
 return {business:marketCustomerBusiness(repo,{provenance:'MOCK',run:x=>core.run(x)}),repo};
}
test('workspace product -> Mock market run -> cited candidate -> save -> detail and history',async()=>{
 const {business}=setup();const run=await business.createRun(one,{productId,countryCode:'DE'});
 assert.equal(run.provenance,'MOCK');assert.equal(run.businessStatus,'RECOMMENDATIONS_READY');assert.ok(run.candidates.some(c=>c.recommendationStatus==='RECOMMENDED'&&c.evidence.length));
 const history=await business.listRuns(one,null);assert.equal(history.items.length,1);
 const detail=await business.getRun(one,run.runId);assert.equal(detail.candidates.length,run.candidates.length);assert.ok(detail.sources.length);
 const candidate=run.candidates.find(c=>c.recommendationStatus==='RECOMMENDED');const customer=await business.saveCustomer(one,{runId:run.runId,candidateId:candidate.id});
 assert.equal(customer.alreadySaved,false);assert.equal(customer.productId,productId);assert.equal(customer.workspaceId,one);
 const duplicate=await business.saveCustomer(one,{runId:run.runId,candidateId:candidate.id});assert.equal(duplicate.id,customer.id);assert.equal(duplicate.alreadySaved,true);
 const customerDetail=await business.getCustomer(one,customer.id);assert.equal(customerDetail.evidence.length,candidate.evidence.length);assert.equal((await business.listCustomers(one,null)).items.length,1);
});
test('cross-workspace product, run, candidate and customer access is denied',async()=>{
 const {business}=setup();await assert.rejects(business.createRun(two,{productId,countryCode:'DE'}),e=>e instanceof MarketFailure&&e.status===404);
 const run=await business.createRun(one,{productId,countryCode:'DE'}),candidate=run.candidates.find(c=>c.recommendationStatus==='RECOMMENDED');
 await assert.rejects(business.getRun(two,run.runId),e=>e.status===404);
 await assert.rejects(business.saveCustomer(two,{runId:run.runId,candidateId:candidate.id}),e=>e.status===404);
 const customer=await business.saveCustomer(one,{runId:run.runId,candidateId:candidate.id});
 await assert.rejects(business.getCustomer(two,customer.id),e=>e.status===404);
});
test('review-only candidate and disallowed source cannot become saved customers',async()=>{
 const base=fixtures.find(x=>x.id==='wholesale1');const review={...base,id:'review-1',metadata:{...base.metadata,productCategory:undefined}};
 const {business}=setup([review]);const run=await business.createRun(one,{productId,countryCode:'DE'});
 assert.equal(run.candidates[0]?.recommendationStatus,'NEEDS_REVIEW');
 await assert.rejects(business.saveCustomer(one,{runId:run.runId,candidateId:run.candidates[0].id}),e=>e.status===422);
 const hidden={...base,id:'hidden-1',usagePolicy:{...mockPolicy,authorization:'UNKNOWN',processingAllowed:false,displayAllowed:false}};
 const blocked=await setup([hidden]).business.createRun(one,{productId,countryCode:'DE'});
 assert.equal(blocked.candidates.length,0);assert.equal(blocked.permissionStatus,'BLOCKED');
});
test('partial provider failure preserves permitted candidates and timeout is distinct',async()=>{
 const partial=await setup(fixtures,'error').business.createRun(one,{productId,countryCode:'DE'});
 assert.equal(partial.status,'partial');assert.ok(partial.candidates.length>0);assert.equal(partial.sourceStatuses.zhihu,'error');
 const timeout=await setup([],'timeout','timeout').business.createRun(one,{productId,countryCode:'DE'});
 assert.equal(timeout.status,'timeout');assert.equal(timeout.candidates.length,0);
});
test('invalid country and product IDs are rejected before search',async()=>{
 const {business}=setup();await assert.rejects(business.createRun(one,{productId:'bad',countryCode:'DE'}),e=>e.status===422);
 await assert.rejects(business.createRun(one,{productId,countryCode:'germany'}),e=>e.status===422);
});
test('team DashScope model adapter stays disabled without explicit market opt-in',()=>{
 assert.equal(configuredTeamModel({DASHSCOPE_API_KEY:'synthetic',DASHSCOPE_WORKSPACE_ID:'synthetic',DASHSCOPE_MODEL:'qwen-flash'}),null);
 assert.equal(configuredTeamModel({MARKET_LLM_ENABLED:'true'}),null);
 assert.ok(configuredTeamModel({MARKET_LLM_ENABLED:'true',DASHSCOPE_API_KEY:'synthetic',DASHSCOPE_WORKSPACE_ID:'synthetic'}));
});
test('customer conversion rejects altered persisted evidence',async()=>{
 const {business,repo}=setup();const run=await business.createRun(one,{productId,countryCode:'DE'}),candidate=run.candidates.find(c=>c.recommendationStatus==='RECOMMENDED');
 const stored=await repo.getCandidate(one,run.runId,candidate.id);stored.evidence[0].observedValue='changed';
 await assert.rejects(business.saveCustomer(one,{runId:run.runId,candidateId:candidate.id}),e=>e.status===403&&e.code==='EVIDENCE_NOT_PERSISTABLE');
});

test('legacy customer detail has no invented search evidence',async()=>{
 const legacy=marketCustomerBusiness({getCustomer:async()=>({id:randomUUID(),workspaceId:one,name:'Existing customer',customerOrigin:'LEGACY_UNKNOWN',verificationStatus:'UNVERIFIED',productId:null,candidate:null})},{});
 const detail=await legacy.getCustomer(one,randomUUID());
 assert.equal(detail.customerOrigin,'LEGACY_UNKNOWN');
 assert.equal(detail.verificationStatus,'UNVERIFIED');
 assert.deepEqual(detail.evidence,[]);
});

test('production cannot enable local Mock market search',async()=>{
 const {marketBusiness}=await import('../lib/market-runtime.mjs');
 const oldNode=process.env.NODE_ENV,oldMode=process.env.SEARCH_INTELLIGENCE_MODE;
 try{
  process.env.NODE_ENV='production';process.env.SEARCH_INTELLIGENCE_MODE='mock';
  assert.throws(()=>marketBusiness(),e=>e instanceof MarketFailure&&e.code==='SEARCH_NOT_CONFIGURED');
 }finally{
  if(oldNode===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=oldNode;
  if(oldMode===undefined)delete process.env.SEARCH_INTELLIGENCE_MODE;else process.env.SEARCH_INTELLIGENCE_MODE=oldMode;
 }
});
