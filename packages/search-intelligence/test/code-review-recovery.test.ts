import test from 'node:test';
import assert from 'node:assert/strict';
import {officialPageResult} from '../src/official-site.js';
import {legalNameFromImprint,planOfficialSites} from '../src/official-discovery.js';
import {RuleEntityExtractor,validateEvidence} from '../src/entities.js';
import {RuleCompanyVerifier,matchCompany,recommendationFor} from '../src/verify.js';
import {deduplicate,SearchIntelligenceService} from '../src/service.js';
import {planQueries} from '../src/planner.js';
import {assembleIntelligenceInput,validateEvidenceBoundOutput} from '../src/llm-contract.js';
import {JsonChatModelAdapter} from '../src/llm-adapter.js';
import {toPersistableDraft} from '../src/integration-example.js';
import {localAcceptancePolicy} from '../src/local-acceptance-policy.js';
import {mockPolicy,type ProductContext,type SearchProvider,type SearchResult,type TargetMarket} from '../src/contracts.js';
import {fixture} from '../src/fixtures.js';

const at='2026-11-28T00:00:00Z',policy=localAcceptancePolicy('official-site');
const product:ProductContext={name:'Smart Home Sensor',targetRoles:['DISTRIBUTOR']},market:TargetMarket={countryCode:'DE',languages:['de','en']};
const page=(url:string,body:string)=>({url,status:200,contentType:'text/html',body,retrievedAt:at});
const target={name:'Example GmbH',website:'https://example.de/'};

test('non-German imprint uses target market and ambiguous country stays unknown',()=>{
 assert.equal(legalNameFromImprint('<h1>Imprint</h1><p>Acme Sdn Bhd</p>'),'Acme Sdn Bhd');
 assert.equal(legalNameFromImprint('<h1>Impressum</h1><p>m2m Germany GmbH</p>'),'m2m Germany GmbH');
 const my=officialPageResult(page('https://example.my/imprint','Example GmbH, Kuala Lumpur, Malaysia'),{name:'Example GmbH',website:'https://example.my/'},'IMPRESSUM',policy,product,{countryCode:'MY',languages:['en','ms']});
 assert.equal(my?.metadata?.countryCode,'MY');
 const unknown=officialPageResult(page('https://example.my/imprint','Example GmbH, Kuala Lumpur'),{name:'Example GmbH',website:'https://example.my/'},'IMPRESSUM',policy,product,{countryCode:'MY',languages:['en','ms']});
 assert.equal(unknown?.metadata?.countryCode,undefined);
});

test('non-sensor product evidence preserves raw fact and generic planner expands local country',()=>{
 const solar:ProductContext={name:'Solar Inverter',targetRoles:['IMPORTER']};
 const result=officialPageResult(page('https://example.au/products','Example GmbH sells solar inverters for commercial rooftops.'),{name:'Example GmbH',website:'https://example.au/'},'PRODUCT',policy,solar,{countryCode:'AU',languages:['en']});
 assert.equal(result?.metadata?.productCategory,'Solar Inverter');assert.match(String(result?.metadata?.rawProductFact),/solar inverters/);
 const queries=planQueries({product:solar,targetMarket:{countryCode:'MY',languages:['ms','en']},provenance:'MOCK',maxQueries:5});
 assert.equal(queries.specialization,'GENERIC');assert.ok(queries.queries.some(q=>q.request.language==='ms'&&q.request.query.includes('Malaysia')));
 const solarResult:SearchResult={id:'solar',title:'Solar inverter importer',url:'https://solar.example/products',sourceType:'OVERSEAS_WEB',providerId:'tavily',originalRank:1,retrievedAt:at,provenance:'LIVE',usagePolicy:localAcceptancePolicy('tavily'),metadata:{}};
 assert.equal(planOfficialSites([solarResult],1,solar,{countryCode:'AU',languages:['en']}).selection.selectedSites,1);
});

test('verified legal identity can link a brand-only product page on the same host',()=>{
 const linked={...target,verifiedIdentityUrl:'https://example.de/impressum',brandAliases:[{name:'Example',evidenceUrl:'https://example.de/impressum'}]};
 const result=officialPageResult(page('https://example.de/products','Example offers KNX smart home sensors.'),linked,'PRODUCT',policy,product,market);
 assert.equal(result?.metadata?.productCategory,'Smart Home Sensor');assert.equal(result?.metadata?.identityLinkedBy,linked.verifiedIdentityUrl);
 assert.equal(officialPageResult(page('https://example.de/products','Example offers KNX smart home sensors.'),target,'PRODUCT',policy,product,market),null);
 assert.equal(officialPageResult(page('https://example.de/products','Other GmbH offers KNX smart home sensors.'),linked,'PRODUCT',policy,product,market),null);
});

test('negated smart-home claim leaves explicit industrial evidence and third-party role separate',()=>{
 const negative=officialPageResult(page('https://example.de/products','Example GmbH sells industrial sensors only. We do not offer smart home products.'),target,'PRODUCT',policy,product,market);
 assert.equal(negative?.metadata?.productCategory,'Industrial Sensor');
 const role=officialPageResult(page('https://example.de/about','Example GmbH manufactures devices. Contact our authorised distributor for purchases.'),target,'ABOUT',policy,product,market);
 assert.deepEqual(role?.metadata?.roles,['MANUFACTURER']);
});

test('smart-sensor observation remains separate from smart-home product match',()=>{
 const item=officialPageResult(page('https://example.de/sensors','Example GmbH offers smart sensors for industrial monitoring.'),target,'PRODUCT',policy,product,market);
 assert.equal(item?.metadata?.observedProductLabel,'Smart Sensor');assert.equal(item?.metadata?.productCategory,undefined);assert.match(String(item?.metadata?.rawProductFact),/smart sensors/);
});

test('unverified provider role cannot satisfy strict verification or matching',()=>{
 const extractor=new RuleEntityExtractor();
 const official=[officialPageResult(page('https://example.de/impressum','Example GmbH Berlin, Germany'),target,'IMPRESSUM',policy,product,market)!,officialPageResult(page('https://example.de/products','Example GmbH offers KNX smart home sensors.'),target,'PRODUCT',policy,product,market)!];
 const provider:SearchResult={id:'provider-role',title:'Example GmbH',url:'https://example.de/',sourceType:'OVERSEAS_WEB',providerId:'exa',originalRank:1,retrievedAt:at,provenance:'LIVE',usagePolicy:localAcceptancePolicy('exa'),metadata:{entityType:'COMPANY',entitySource:'EXA_STRUCTURED_UNVERIFIED',companyName:'Example GmbH',website:'https://example.de/',role:'DISTRIBUTOR'}};
 const merged=deduplicate([...official,provider].map(s=>extractor.extract(s,product)!)).candidates;
 assert.equal(merged.length,1);const c=merged[0]!;assert.deepEqual(validateEvidence(c),[]);
 c.verification=new RuleCompanyVerifier().verify(c,product,market);c.match=matchCompany(c,product,market);
 assert.equal(c.verification.dimensions.role,'MISSING');assert.notEqual(c.verification.status,'VERIFIED');assert.equal(recommendationFor(c),'NEEDS_REVIEW');assert.ok(!c.match.matchReasons.includes('Target commercial role is evidenced'));
});

test('official role evidence from another host cannot verify this legal entity',()=>{
 const extractor=new RuleEntityExtractor();const imprint=officialPageResult(page('https://example.de/impressum','Example GmbH Berlin, Germany'),target,'IMPRESSUM',policy,product,market)!;
 const c=extractor.extract(imprint,product)!;const foreignRole={...c.evidence[0]!,evidenceId:'foreign-role',sourceId:'foreign-source',sourceUrl:'https://other.example/about',supportedField:'role',observedValue:'DISTRIBUTOR'};
 c.sourceIds.push('foreign-source');c.evidence.push(foreignRole);c.roles=[{role:'DISTRIBUTOR',reason:'Other entity',evidenceIds:['foreign-role']}];
 assert.deepEqual(validateEvidence(c),[]);assert.equal(new RuleCompanyVerifier().verify(c,product,market).dimensions.role,'MISSING');
});

test('Tavily title yields a review lead without official proof',()=>{
 const result:SearchResult={id:'lead',title:'Acme GmbH | Smart Home Sensors',url:'https://acme.example/products',snippet:'Distribution information to check',sourceType:'OVERSEAS_WEB',providerId:'tavily',originalRank:1,retrievedAt:at,provenance:'LIVE',usagePolicy:localAcceptancePolicy('tavily'),metadata:{}};
 const c=new RuleEntityExtractor().extract(result,product)!;
 assert.equal(c.discoveryStatus,'DISCOVERED');assert.equal(c.name.status,'NEEDS_REVIEW');assert.equal(c.website.value,undefined);assert.equal(c.evidence[0]?.acquisitionMethod,'PROVIDER_PAGE_EXCERPT');
});

test('mixed LLM rights cannot disclose name or role through candidate fields',async()=>{
 const source=fixture('mixed','Private Trade','DISTRIBUTOR');
 const capabilities={countries:true,languages:true,siteFilter:true,maxResults:true,supportedSearchTypes:['web' as const]};
 const provider:SearchProvider={id:'overseas',supportsLive:false,capabilities,search:async()=>({providerId:'overseas',status:'ok',results:[source],unsupportedFilters:[],retrievedAt:at,provenance:'MOCK'})};
 const output=await new SearchIntelligenceService({zhihu:{...provider,id:'zhihu',search:async()=>({providerId:'zhihu',status:'empty',results:[],unsupportedFilters:[],retrievedAt:at,provenance:'MOCK'})},overseas:provider}).run({product,targetMarket:market,provenance:'MOCK',queryOffset:1,maxQueries:1});
 const c=output.candidates[0]!;
 for(const e of c.evidence)if(e.supportedField==='name'||e.supportedField==='role')e.usagePolicy={...mockPolicy,llmProcessingAllowed:false};
 const hidden=assembleIntelligenceInput(output,product,market,['PRODUCT_MATCH']);assert.deepEqual(hidden.companies,[]);assert.ok(!JSON.stringify(hidden).includes('Private Trade'));
 for(const e of c.evidence)if(e.supportedField==='name')e.usagePolicy=mockPolicy;
 const allowed=assembleIntelligenceInput(output,product,market,['PRODUCT_MATCH']).companies;
 assert.equal(allowed[0]?.name,'Private Trade');assert.deepEqual(allowed[0]?.roles,[]);assert.ok(!allowed[0]?.evidence.some(e=>e.supportedField==='role'));
});

test('search success with failed official acquisition is partial business status',async()=>{
 const source:SearchResult={id:'r',title:'Acme GmbH | Sensors',url:'https://acme.example/products',sourceType:'OVERSEAS_WEB',providerId:'tavily',originalRank:1,retrievedAt:at,provenance:'LIVE',usagePolicy:localAcceptancePolicy('tavily'),metadata:{}};
 const capabilities={countries:true,languages:true,siteFilter:true,maxResults:true,supportedSearchTypes:['web' as const]};
 const provider:SearchProvider={id:'tavily',supportsLive:true,capabilities,search:async()=>({providerId:'tavily',status:'ok',results:[source],unsupportedFilters:[],retrievedAt:at,provenance:'LIVE'})};
 const output=await new SearchIntelligenceService({zhihu:{...provider,id:'zhihu',search:async()=>({providerId:'zhihu',status:'empty',results:[],unsupportedFilters:[],retrievedAt:at,provenance:'LIVE'})},overseas:provider},undefined,undefined,async()=>({sources:[],attempted:1,succeeded:0,failures:['RESPONSE_TOO_LARGE']})).run({product,targetMarket:market,provenance:'LIVE',queryOffset:1,maxQueries:1});
 assert.equal(output.sourceStatuses.tavily,'ok');assert.equal(output.status,'partial');assert.equal(output.businessStatus,'LEADS_NEED_REVIEW');assert.equal(output.diagnostics?.deliverableCandidates,0);
});

test('local acceptance policy cannot silently enter a production draft',async()=>{
 const prior=process.env.NODE_ENV;try{process.env.NODE_ENV='production';assert.throws(()=>localAcceptancePolicy('tavily'),/unavailable in production/)}finally{if(prior===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=prior}
 const source:SearchResult={id:'local',title:'Acme GmbH',url:'https://acme.example/',sourceType:'OVERSEAS_WEB',providerId:'tavily',originalRank:1,retrievedAt:at,provenance:'LIVE',usagePolicy:localAcceptancePolicy('tavily'),metadata:{}};
 const result={status:'partial' as const,businessStatus:'LEADS_NEED_REVIEW' as const,sourceStatuses:{tavily:'ok' as const},searchedAt:at,candidates:[],sources:[source],errors:[],summary:'',provenance:'LIVE' as const,conflicts:[]};
 assert.equal(source.usagePolicy.authorizationScope?.environment,'LOCAL_ACCEPTANCE');
 assert.deepEqual(toPersistableDraft('w','p','DE',result).sourceIds,[]);
});

test('live model adapter validates JSON shape and exact structured claims without a real call',async()=>{
 const input={product,market,companies:[{candidateId:'c1',name:'Example GmbH',roles:['DISTRIBUTOR' as const],evidence:[{evidenceId:'e1',supportedField:'role',observedValue:'DISTRIBUTOR',sourceUrl:'https://example.de/about',sourceType:'OFFICIAL_SITE' as const}]}],tasks:['ROLE_REVIEW' as const]};
 const bad={querySuggestions:[],companyAssessments:[{candidateId:'c1',roles:['DISTRIBUTOR' as const],matchReasons:[{text:'Importer',evidenceIds:['e1'],claims:[{evidenceId:'e1',supportedField:'role',observedValue:'IMPORTER'}]}],unknownFields:[]}],marketSummary:[]};
 assert.ok(validateEvidenceBoundOutput(input,bad,true).includes('CLAIM_EVIDENCE_MISMATCH'));
 const contradictory={...bad,companyAssessments:[{...bad.companyAssessments[0]!,matchReasons:[{text:'Importer',evidenceIds:['e1'],claims:[{evidenceId:'e1',supportedField:'role',observedValue:'DISTRIBUTOR'}]}]}]};
 assert.ok(validateEvidenceBoundOutput(input,contradictory,true).includes('TEXT_CLAIM_CONFLICT'));
 const adapter=new JsonChatModelAdapter({endpoint:'https://model.example/chat/completions',modelId:'team-model',apiKey:'synthetic-test',transport:async()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(bad)}}]}),{status:200})});
 assert.deepEqual((await adapter.analyze(input)).companyAssessments[0]?.matchReasons[0]?.claims?.[0]?.observedValue,'IMPORTER');
});
