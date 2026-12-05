import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {SearchIntelligenceService,MockSearchProvider,fixtures,mockPolicy} from '@globalbridge/search-intelligence';
import {marketCustomerBusiness,MarketFailure,legalKey} from '../lib/market-customer.mjs';
import {configuredTeamModel} from '../lib/market-model-config.mjs';
import {createMarketRuntime} from '../lib/market-runtime.mjs';

const one=randomUUID(),two=randomUUID(),productId=randomUUID();
function memory(productName='Smart Home Sensor'){
 const products=new Map([[one+'|'+productId,{id:productId,workspaceId:one,name:productName,specifications:'KNX',introduction:'Building automation',archivedAt:null}]]),runs=[],customers=[];
 return {getProduct:async(w,id)=>products.get(w+'|'+id),saveRun:async(w,record)=>{const run={...record,id:randomUUID(),workspaceId:w,candidates:[],evidence:record.sources,version:1,savedAt:null,updatedAt:new Date()};for(const x of record.candidates)run.candidates.push({...x,id:randomUUID(),workspaceId:w,marketRunId:run.id,productId:record.productId,evidence:x.evidence});runs.push(run);return run},listRuns:async(w,_cursor,savedOnly=false)=>({items:runs.filter(r=>r.workspaceId===w&&(!savedOnly||r.savedAt)),nextCursor:null}),getRun:async(w,id)=>runs.find(r=>r.workspaceId===w&&r.id===id),saveReport:async(w,id,version)=>{const run=runs.find(r=>r.workspaceId===w&&r.id===id);if(!run)return null;if(run.version!==version)throw new MarketFailure(409,'VERSION_CONFLICT','版本冲突');if(run.savedAt)return {...run,alreadySaved:true};run.savedAt=new Date();run.version++;run.updatedAt=new Date();return {...run,alreadySaved:false}},getCandidate:async(w,runId,id)=>{const run=runs.find(r=>r.workspaceId===w&&r.id===runId);const candidate=run?.candidates.find(c=>c.id===id);return candidate?{...candidate,marketRun:run}:null},saveCustomer:async(w,data)=>{const old=customers.find(c=>c.workspaceId===w&&c.canonicalKey===data.canonicalKey);if(old)return {...old,alreadySaved:true};const created={...data,id:randomUUID(),workspaceId:w,alreadySaved:false};customers.push(created);return created},getCustomer:async(w,id)=>{const customer=customers.find(c=>c.workspaceId===w&&c.id===id);if(!customer)return null;const candidate=runs.flatMap(r=>r.candidates).find(c=>c.id===customer.candidateId);return {...customer,candidate}},listCustomers:async(w)=>({items:customers.filter(c=>c.workspaceId===w),nextCursor:null})};
}
function setup(overseasFixtures=fixtures,zhihuBehavior='ok',overseasBehavior='ok',productName='Smart Home Sensor'){
 const repo=memory(productName);const core=new SearchIntelligenceService({zhihu:new MockSearchProvider('zhihu',[],zhihuBehavior),overseas:new MockSearchProvider('overseas',overseasFixtures,overseasBehavior)});
 return {business:marketCustomerBusiness(repo,{provenance:'MOCK',run:x=>core.run(x)}),repo};
}
test('workspace product with model or acceptance suffix retains evidenced recommendations',async()=>{
 for(const name of ['Smart Home Sensor V2','Smart Home Sensor — Preview 验收','智能家居传感器']){
  const {business}=setup(fixtures,'ok','ok',name);
  const run=await business.createRun(one,{productId,countryCode:'DE'});
  assert.ok(run.candidates.some(c=>c.recommendationStatus==='RECOMMENDED'),name);
 }
});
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

test('Preview Mock needs explicit Vercel identity and opt-in; production stays closed',async()=>{
 const repo=memory(),base={NODE_ENV:'production',SEARCH_INTELLIGENCE_MODE:'MOCK',MARKET_PREVIEW_MOCK_ENABLED:'true'};
 assert.equal(createMarketRuntime({env:{...base,VERCEL_ENV:'preview'},repository:repo}).mode,'DISABLED');
 assert.equal(createMarketRuntime({env:{...base,VERCEL:'1',VERCEL_ENV:'production'},repository:repo}).mode,'DISABLED');
 assert.equal(createMarketRuntime({env:{...base,VERCEL:'1',VERCEL_ENV:'preview',MARKET_PREVIEW_MOCK_ENABLED:'false'},repository:repo}).mode,'DISABLED');
 const preview=createMarketRuntime({env:{...base,VERCEL:'1',VERCEL_ENV:'preview'},repository:repo});
 assert.equal(preview.mode,'MOCK');
 const run=await preview.search.createRun(one,{productId,countryCode:'DE'});
 assert.equal(run.provenance,'MOCK');
 const candidate=run.candidates.find(c=>c.recommendationStatus==='RECOMMENDED');
 const customer=await preview.read.saveCustomer(one,{runId:run.runId,candidateId:candidate.id});
 assert.equal(customer.customerOrigin,'MOCK');
 const production=createMarketRuntime({env:{...base,VERCEL:'1',VERCEL_ENV:'production'},repository:repo});
 await assert.rejects(production.read.saveCustomer(one,{runId:run.runId,candidateId:candidate.id}),e=>e.code==='MOCK_NOT_PERSISTABLE');
});

test('disabled production search preserves historical reads and customer conversion',async()=>{
 const {repo,business}=setup(),created=await business.createRun(one,{productId,countryCode:'DE'});
 const runtime=createMarketRuntime({env:{NODE_ENV:'production',SEARCH_INTELLIGENCE_MODE:'disabled'},repository:repo});
 assert.equal(runtime.mode,'DISABLED');
 assert.equal((await runtime.read.listRuns(one,null)).items[0].id,created.runId);
 assert.equal((await runtime.read.getRun(one,created.runId)).runId,undefined);
 await assert.rejects(runtime.read.createRun(one,{productId,countryCode:'DE'}),e=>e.code==='SEARCH_NOT_CONFIGURED');
 assert.equal((await runtime.read.listCustomers(one,null)).items.length,0);
});

test('market report save is versioned, idempotent, and workspace scoped',async()=>{
 const {business}=setup();const run=await business.createRun(one,{productId,countryCode:'DE'});
 await assert.rejects(business.saveReport(two,run.runId,1),e=>e.status===404);
 const saved=await business.saveReport(one,run.runId,1);assert.equal(saved.version,2);assert.ok(saved.savedAt);
 const repeat=await business.saveReport(one,run.runId,2);assert.equal(repeat.alreadySaved,true);
 await assert.rejects(business.saveReport(one,run.runId,1),e=>e.status===409);
 assert.equal((await business.getRun(one,run.runId)).version,2);
});
test('saved-only market history is scoped and uses first savedAt',async()=>{
 const {business}=setup();const unsaved=await business.createRun(one,{productId,countryCode:'DE'});
 assert.equal((await business.listRuns(one,null,true)).items.length,0);
 const first=await business.saveReport(one,unsaved.runId,1);
 assert.equal((await business.listRuns(one,null,true)).items.length,1);
 assert.equal((await business.listRuns(two,null,true)).items.length,0);
 const repeated=await business.saveReport(one,unsaved.runId,first.version);
 assert.equal(repeated.savedAt,first.savedAt);
});

test('authorized Mock LLM market sections survive repository and API DTO',async()=>{
 const repo=memory(),model={analyze:async input=>{
  if(input.tasks.length===2)return {querySuggestions:[],companyAssessments:[],marketSummary:[]};
  const evidence=input.marketEvidence?.[0];
  return {querySuggestions:[],companyAssessments:[],marketSummary:evidence?[{section:'DEMAND',text:'Evidence-backed market observation',evidenceIds:[evidence.evidenceId]}]:[]};
 }};
 const runtime=createMarketRuntime({env:{NODE_ENV:'development',SEARCH_INTELLIGENCE_MODE:'mock'},repository:repo,model});
 const run=await runtime.search.createRun(one,{productId,countryCode:'DE'});
 assert.equal(run.marketIntelligenceStatus,'MOCK_PASS');assert.equal(run.marketIntelligence.length,1);
 assert.deepEqual((await runtime.read.getRun(one,run.runId)).marketIntelligence,run.marketIntelligence);
});

test('model failure keeps successful Mock search and exposes execution status',async()=>{
 const runtime=createMarketRuntime({env:{NODE_ENV:'development',SEARCH_INTELLIGENCE_MODE:'mock'},repository:memory(),model:{analyze:async()=>{throw Error('synthetic model failure')}}});
 const run=await runtime.search.createRun(one,{productId,countryCode:'DE'});
 assert.ok(run.candidates.length>0);assert.equal(run.marketIntelligenceStatus,'NOT_RUN');
 assert.equal(run.queryPlanning.status,'ERROR');
});

test('LIVE adapter wiring uses only injected HTTP and rejects missing production rights',async()=>{
 const repo=memory(),grants=Object.fromEntries(['zhihu','exa','tavily'].map(id=>[id,{provenance:'LIVE',authorization:'CONFIRMED',authorizationBasis:'synthetic-test-policy',processingAllowed:true,displayAllowed:true,llmProcessingAllowed:false,metadataStorageAllowed:true,derivedDataStorageAllowed:true,excerptStorageAllowed:false,fullContentStorageAllowed:false,cachingAllowed:false,attributionRequired:true,authorizationScope:{environment:'PRODUCTION',providerId:id,accountRef:'synthetic-account',purpose:'MARKET_CUSTOMER_PRODUCTION'}}]));
 const env={NODE_ENV:'production',SEARCH_INTELLIGENCE_MODE:'LIVE',ZHIHU_ACCESS_SECRET:'synthetic',EXA_API_KEY:'synthetic',TAVILY_API_KEY:'synthetic',MARKET_SOURCE_POLICIES_JSON:JSON.stringify(grants)};
 assert.equal(createMarketRuntime({env:{...env,MARKET_SOURCE_POLICIES_JSON:'{}'},repository:repo}).mode,'DISABLED');
 let calls=0;const transport=async url=>{calls++;return Response.json(String(url).includes('zhihu')?{Code:0,Data:{Items:[]}}:{results:[]})};
 const runtime=createMarketRuntime({env,repository:repo,transports:{zhihu:transport,exa:transport,tavily:transport}});
 assert.equal(runtime.mode,'LIVE');const run=await runtime.search.createRun(one,{productId,countryCode:'DE'});
 assert.equal(run.provenance,'LIVE');assert.ok(calls>0);assert.equal(run.marketIntelligenceStatus,'NOT_RUN');
});

test('business legal key uses Core PSL domain normalization while preserving legal identity',()=>{
 assert.equal(legalKey('https://www.shop.example.co.uk/a','Example GmbH'),legalKey('https://sales.example.co.uk/','EXAMPLE GmbH'));
 assert.notEqual(legalKey('https://sales.example.co.uk/','Example GmbH'),legalKey('https://sales.example.co.uk/','Another GmbH'));
 assert.equal(legalKey('https://bücher.de/','Bücher GmbH'),legalKey('https://xn--bcher-kva.de/','Bücher GmbH'));
 assert.notEqual(legalKey('https://example.de/','Example GmbH'),legalKey('https://example.net/','Example GmbH'));
});

test('historical LIVE candidate cannot be saved after current authorization is revoked',async()=>{
 const {business,repo}=setup(),run=await business.createRun(one,{productId,countryCode:'DE'}),candidate=run.candidates.find(x=>x.recommendationStatus==='RECOMMENDED');
 const stored=await repo.getCandidate(one,run.runId,candidate.id);
 const livePolicy={...mockPolicy,provenance:'LIVE',authorization:'CONFIRMED',authorizationBasis:'synthetic-test-policy',authorizationScope:{environment:'PRODUCTION',providerId:'official-site',accountRef:'synthetic-account',purpose:'MARKET_CUSTOMER_PRODUCTION'}};
 stored.coreSnapshot.provenance='LIVE';for(const evidence of stored.coreSnapshot.evidence)evidence.usagePolicy=livePolicy;
 for(const evidence of stored.evidence)evidence.usagePolicy=livePolicy;
 const revoked=marketCustomerBusiness(repo,null,{authorizationCheck:()=>false});
 await assert.rejects(revoked.saveCustomer(one,{runId:run.runId,candidateId:candidate.id}),e=>e.status===403&&e.code==='EVIDENCE_NOT_PERSISTABLE');
});
