import test from 'node:test';import assert from 'node:assert/strict';
import {planQueries} from '../src/planner.js';
import {legalNameFromImprint,robotsAllows} from '../src/official-discovery.js';
import {officialPageResult} from '../src/official-site.js';
import {localAcceptancePolicy} from '../src/local-acceptance-policy.js';
import {safeFetchPublicPage} from '../src/security.js';
import {SearchIntelligenceService} from '../src/service.js';
import {MockSearchProvider} from '../src/providers.js';
import type {SearchProvider,SearchResult} from '../src/contracts.js';
import {validateEvidenceBoundOutput} from '../src/llm-contract.js';

test('generic planner handles Malaysia and Australia without German specialization',()=>{
 for(const [country,name,role] of [['MY','Industrial automation equipment','DISTRIBUTOR'],['AU','Solar equipment','IMPORTER']] as const){
  const p=planQueries({product:{name,targetRoles:[role]},targetMarket:{countryCode:country,languages:['en']},provenance:'MOCK',requestBudget:2});
  assert.equal(p.specialization,'GENERIC');assert.ok(p.queries.some(q=>q.request.query.includes(country)&&q.request.query.includes('B2B')));assert.ok(p.queries.every(q=>!q.request.query.includes('Deutschland')));
 }
});
test('legal identity is extracted from imprint line without heading prefix',()=>{
 assert.equal(legalNameFromImprint('<h1>Impressum</h1><p>Ernst Granzow&nbsp;GmbH &amp; Co. KG</p>'),'Ernst Granzow GmbH & Co. KG');
});
test('same-host redirect remains pinned and passes rate limit within one fetch',async()=>{
 let n=0;const p=await safeFetchPublicPage('https://example.com/start',{resolve:async()=>['8.8.8.8'],accessAllowed:async()=>true,transport:async()=>++n===1?{status:301,headers:{location:'/final',contentType:'text/html'},body:''}:{status:200,headers:{contentType:'text/html'},body:'ok'}});
 assert.equal(p.url,'https://example.com/final');assert.equal(n,2);
});
test('safe fetch rejects unexpected compressed body before evidence parsing',async()=>{
 await assert.rejects(()=>safeFetchPublicPage('https://compressed.example/',{resolve:async()=>['8.8.8.8'],accessAllowed:async()=>true,transport:async()=>({status:200,headers:{contentType:'text/html',contentEncoding:'gzip'},body:'not decoded'})}),/Unsupported content encoding/);
});
test('navigation keyword alone does not create distributor role',()=>{
 const p=officialPageResult({url:'https://example.de/about',status:200,contentType:'text/html',body:'<nav>Value Added Distribution</nav><main>Example GmbH offers services.</main>',retrievedAt:'2026-11-26T00:00:00Z'},{name:'Example GmbH',website:'https://example.de/'},'ABOUT',localAcceptancePolicy('official-site'));
 assert.ok(p);assert.equal(p.metadata?.roles,undefined);
});
test('official self-description preserves manufacturer and distributor roles together',()=>{
 const p=officialPageResult({url:'https://example.de/about',status:200,contentType:'text/html',body:'<main>Example GmbH: We manufacture devices and act as an authorised distributor of sensors.</main>',retrievedAt:'2026-11-27T00:00:00Z'},{name:'Example GmbH',website:'https://example.de/'},'ABOUT',localAcceptancePolicy('official-site'));
 assert.deepEqual(p?.metadata?.roles,['DISTRIBUTOR','MANUFACTURER']);
});
test('service diagnostics count search-to-official resolution and preserve unknown intent',async()=>{
 const policy=localAcceptancePolicy('tavily');const source:SearchResult={id:'live-1',title:'Sensor distributor',url:'https://example.de/products',sourceType:'OVERSEAS_WEB',providerId:'tavily',originalRank:1,retrievedAt:'2026-11-26T00:00:00Z',provenance:'LIVE',usagePolicy:policy,metadata:{}};
 const capabilities=new MockSearchProvider('x',[]).capabilities;
 const provider:SearchProvider={id:'tavily',supportsLive:true,capabilities,search:async()=>({providerId:'tavily',status:'ok',results:[source],unsupportedFilters:[],retrievedAt:source.retrievedAt,provenance:'LIVE'})};
 const zhihu:SearchProvider={...provider,id:'zhihu',search:async()=>({providerId:'zhihu',status:'empty',results:[],unsupportedFilters:[],retrievedAt:source.retrievedAt,provenance:'LIVE'})};
 let seen=0;const service=new SearchIntelligenceService({zhihu,overseas:provider},undefined,undefined,async results=>{seen=results.length;return {sources:[],attempted:1,succeeded:0,failures:['WEBSITE_TIMEOUT']}});
 const r=await service.run({product:{name:'Smart Home Sensor',targetRoles:['DISTRIBUTOR']},targetMarket:{countryCode:'DE',languages:['en']},provenance:'LIVE',requestBudget:2});
 assert.equal(seen,1);assert.equal(r.diagnostics?.rawSearchResults,1);assert.equal(r.diagnostics?.permissionPassedResults,1);assert.equal(r.diagnostics?.deliverableCandidates,0);assert.ok(r.diagnostics?.rejected.some(x=>x.reason==='WEBSITE_TIMEOUT'&&x.stage==='WEBSITE'));
});
test('industrial sensor evidence alone does not verify smart home fit',()=>{
 const policy=localAcceptancePolicy('official-site'),target={name:'Example GmbH',website:'https://example.de/'};
 const page={url:'https://example.de/sensors',status:200,contentType:'text/html',body:'<main><h1>Example GmbH</h1><p>Industrial pressure sensors for factory automation.</p></main>',retrievedAt:'2026-11-27T00:00:00Z'};
 const item=officialPageResult(page,target,'PRODUCT',policy);
 assert.equal(item?.metadata?.productCategory,'Industrial Pressure Sensor');
 const navOnly=officialPageResult({...page,body:'<nav>Smart Home KNX Sensor</nav><main><h1>Example GmbH</h1><p>Industrial pressure sensors.</p></main>'},target,'PRODUCT',policy);
 assert.equal(navOnly?.metadata?.productCategory,'Industrial Pressure Sensor');
});
test('separate official pages can support product fit and channel role together',async()=>{
 const policy=localAcceptancePolicy('official-site'),target={name:'Example GmbH',website:'https://example.de/'};
 const pages=[['https://example.de/imprint','IMPRESSUM','<h1>Example GmbH</h1><p>Berlin, Germany</p>'],['https://example.de/industrial','PRODUCT','<main>Example GmbH industrial sensors</main>'],['https://example.de/building','PRODUCT','<main>Example GmbH building automation sensors</main>'],['https://example.de/about','ABOUT','<main>Example GmbH is an authorised distributor.</main>']] as const;
 const sources=pages.map(([url,kind,body])=>officialPageResult({url,status:200,contentType:'text/html',body,retrievedAt:'2026-11-27T00:00:00Z'},target,kind,policy)!);
 const capabilities=new MockSearchProvider('x',[]).capabilities;const empty:SearchProvider={id:'overseas',supportsLive:true,capabilities,search:async()=>({providerId:'overseas',status:'empty',results:[],unsupportedFilters:[],retrievedAt:'2026-11-27T00:00:00Z',provenance:'LIVE'})};
 const r=await new SearchIntelligenceService({zhihu:{...empty,id:'zhihu'},overseas:empty}).run({product:{name:'Smart Home Sensor',category:'Smart Home Sensor',targetRoles:['DISTRIBUTOR']},targetMarket:{countryCode:'DE',languages:['en']},provenance:'LIVE',independentSources:sources,requestBudget:0});
 assert.equal(r.candidates[0]?.verification?.status,'PARTIALLY_VERIFIED');assert.equal(r.candidates[0]?.verification?.dimensions.product,'MISSING');assert.deepEqual(r.candidates[0]?.productCategories.value?.sort(),['Industrial Sensor','Smart Home Sensor']);assert.equal(r.candidates[0]?.purchaseIntent.value,'UNKNOWN');
});
test('future LLM contract rejects unsourced reasons and invented evidence IDs',()=>{
 const input={product:{name:'Smart Home Sensor',targetRoles:['DISTRIBUTOR' as const]},market:{countryCode:'DE',languages:['de']},companies:[{candidateId:'c1',name:'Example GmbH',roles:['DISTRIBUTOR' as const],evidence:[{evidenceId:'e1',supportedField:'role',observedValue:'DISTRIBUTOR',sourceUrl:'https://example.de/',sourceType:'OFFICIAL_SITE' as const}]}],tasks:['PRODUCT_MATCH' as const]};
 const bad={querySuggestions:[],companyAssessments:[{candidateId:'c1',roles:['DISTRIBUTOR' as const],matchReasons:[{text:'Unproven fit',evidenceIds:['invented']}],unknownFields:[]}],marketSummary:[]};
 assert.ok(validateEvidenceBoundOutput(input,bad).includes('UNKNOWN_EVIDENCE'));
});
test('unknown robots wildcard is blocked conservatively',()=>{
 assert.equal(robotsAllows('User-agent: *\nDisallow: /private/*','/private/page'),false);
 assert.equal(robotsAllows('User-agent: *\nDisallow: /private','/public/page'),true);
});
