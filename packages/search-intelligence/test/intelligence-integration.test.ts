import test from 'node:test';
import assert from 'node:assert/strict';
import {IntelligenceSearchService} from '../src/intelligence-service.js';
import {SearchIntelligenceService} from '../src/service.js';
import {MockSearchProvider} from '../src/providers.js';
import {fixture} from '../src/fixtures.js';
import {mockPolicy,type SearchResult} from '../src/contracts.js';
import {assembleIntelligenceInput,validateEvidenceBoundOutput} from '../src/llm-contract.js';

const product={name:'Smart Home Sensor',category:'Smart Home Sensor',targetRoles:['WHOLESALER' as const]};
const targetMarket={countryCode:'DE',languages:['de','en']};
const input={product,targetMarket,provenance:'MOCK' as const,maxQueries:3,requestBudget:3};
test('advisory planning uses a bounded local-language query and cannot change strict tier',async()=>{
 const queries:string[]=[];const base=new MockSearchProvider('overseas',[fixture('ai-1','Synthetic Wholesale','WHOLESALER')]);
 const overseas={...base,id:'overseas',capabilities:base.capabilities,search:async(req:Parameters<typeof base.search>[0])=>{queries.push(req.query);return base.search(req)}};
 let calls=0;
 const model={analyze:async(x:Parameters<import('../src/llm-contract.js').EvidenceBoundLLM['analyze']>[0])=>{calls++;if(x.tasks.length===2&&x.tasks.includes('QUERY_UNDERSTANDING'))return {querySuggestions:[{query:'Smart Home Sensoren Großhandel Deutschland B2B',language:'de',purpose:'COMPANY_DISCOVERY'},{query:'https://private.example',language:'de',purpose:'COMPANY_DISCOVERY'}],companyAssessments:[],marketSummary:[]};return {querySuggestions:[],companyAssessments:[],marketSummary:[{section:'CHANNELS' as const,text:'Source lists a company',evidenceIds:[x.marketEvidence![0]!.evidenceId]}]}}};
 const service=new IntelligenceSearchService(new SearchIntelligenceService({zhihu:new MockSearchProvider('zhihu',[]),overseas}),model);
 const out=await service.run(input);
 assert.equal(calls,2);assert.equal(out.queryPlanning.queriesUsed,1);assert.ok(queries.some(q=>q.includes('Smart Home Sensoren')));assert.equal(out.intelligence.status,'PASS');assert.equal(out.marketIntelligence.status,'MOCK_PASS');assert.equal(out.search.candidates[0]?.purchaseIntent.value,'UNKNOWN');
});
test('mixed rights, domestic citation, and unsupported semantic facts are rejected',async()=>{
 const a=fixture('ai-2','Public Wholesale','WHOLESALER');const b=fixture('ai-3','Private Wholesale','WHOLESALER','DE',{policy:{...mockPolicy,llmProcessingAllowed:false}});
 const zhihu:SearchResult={id:'dom-1',title:'Chinese domestic channel insight',url:'https://example.cn/post',snippet:'Domestic channel experience',sourceType:'ZHIHU',providerId:'zhihu',originalRank:1,retrievedAt:'2026-11-28T00:00:00Z',provenance:'MOCK',usagePolicy:mockPolicy};
 const search=await new SearchIntelligenceService({zhihu:new MockSearchProvider('zhihu',[zhihu]),overseas:new MockSearchProvider('overseas',[a,b])}).run(input);
 const assembled=assembleIntelligenceInput(search,product,targetMarket,['MARKET_DEMAND','PRODUCT_MATCH']);
 assert.equal(assembled.companies.length,1);assert.ok(!JSON.stringify(assembled).includes('Private Wholesale'));
 const domestic=assembled.domesticEvidence![0]!,overseas=assembled.marketEvidence![0]!;
 const bad={querySuggestions:[],companyAssessments:[{candidateId:assembled.companies[0]!.candidateId,roles:[],factSuggestions:[{field:'role' as const,value:'IMPORTER',quote:'invented',evidenceId:assembled.companies[0]!.evidence[0]!.evidenceId,temporalStatus:'CURRENT' as const}],matchReasons:[],unknownFields:[]}],marketSummary:[{section:'DEMAND' as const,text:'Domestic claim in Germany',evidenceIds:[domestic.evidenceId]}]};
 const errors=validateEvidenceBoundOutput(assembled,bad);
 assert.ok(errors.includes('UNSUPPORTED_FACT_SUGGESTION'));assert.ok(errors.includes('INVALID_MARKET_EVIDENCE'));
 const good={querySuggestions:[],companyAssessments:[],marketSummary:[{section:'DOMESTIC_INSIGHT' as const,text:'Domestic experience only',evidenceIds:[domestic.evidenceId]},{section:'CHANNELS' as const,text:'Overseas source',evidenceIds:[overseas.evidenceId]}]};
 assert.deepEqual(validateEvidenceBoundOutput(assembled,good),[]);
});
test('missing model leaves deterministic search and intelligence NOT RUN',async()=>{
 const out=await new IntelligenceSearchService(new SearchIntelligenceService({zhihu:new MockSearchProvider('zhihu',[]),overseas:new MockSearchProvider('overseas',[fixture('ai-4','Rule Wholesale','WHOLESALER')])})).run(input);
 assert.equal(out.queryPlanning.status,'NOT_RUN');assert.equal(out.intelligence.status,'NOT_RUN');assert.equal(out.search.diagnostics?.deliverableCandidates,1);
});
test('labeled negation and third-party role cannot be promoted by model output',()=>{
 const evidence=[{evidenceId:'neg',supportedField:'business',observedValue:'We do not offer smart home sensors.',sourceUrl:'https://example.test/products',sourceType:'OFFICIAL_SITE' as const},{evidenceId:'partner',supportedField:'business',observedValue:'Contact our distributor for purchases.',sourceUrl:'https://example.test/about',sourceType:'OFFICIAL_SITE' as const}];
 const modelInput={product,market:targetMarket,companies:[{candidateId:'example',name:'Example GmbH',roles:[],evidence}],marketEvidence:[],tasks:['PRODUCT_MATCH' as const,'ROLE_REVIEW' as const]};
 const labeledWrong={querySuggestions:[],companyAssessments:[{candidateId:'example',roles:[],factSuggestions:[{field:'productCategory' as const,value:'Smart Home Sensor',quote:evidence[0]!.observedValue,evidenceId:'neg',temporalStatus:'CURRENT' as const},{field:'role' as const,value:'DISTRIBUTOR',quote:evidence[1]!.observedValue,evidenceId:'partner',temporalStatus:'CURRENT' as const}],productRelation:'DIRECT' as const,matchReasons:[],unknownFields:[]}],marketSummary:[]};
 const errors=validateEvidenceBoundOutput(modelInput,labeledWrong);
 assert.ok(errors.includes('NONCURRENT_FACT_PROMOTED'));assert.ok(errors.includes('ROLE_SUBJECT_UNVERIFIED'));assert.ok(errors.includes('UNSOURCED_PRODUCT_RELATION'));
});
test('model planning deadline falls back to rules without hanging the business run',async()=>{
 const model={analyze:async()=>new Promise<never>(()=>{})};
 const service=new IntelligenceSearchService(new SearchIntelligenceService({zhihu:new MockSearchProvider('zhihu',[]),overseas:new MockSearchProvider('overseas',[])}),model);
 const started=Date.now();const out=await service.run({...input,deadlineMs:25});
 assert.ok(Date.now()-started<1000);assert.equal(out.queryPlanning.status,'ERROR');assert.equal(out.intelligence.status,'NOT_RUN');
});
test('model may surface a cited search lead only for review',async()=>{
 const source:SearchResult={id:'lead-1',title:'Example Distribution GmbH | Sensors',url:'https://example-distribution.test/',snippet:'Example Distribution GmbH offers sensor products.',sourceType:'OVERSEAS_WEB',providerId:'overseas',originalRank:1,retrievedAt:'2026-11-28T00:00:00Z',provenance:'MOCK',usagePolicy:mockPolicy};
 const core=new SearchIntelligenceService({zhihu:new MockSearchProvider('zhihu',[]),overseas:new MockSearchProvider('overseas',[source])});
 const model={analyze:async(x:Parameters<import('../src/llm-contract.js').EvidenceBoundLLM['analyze']>[0])=>x.tasks.length===2?{querySuggestions:[],companyAssessments:[],marketSummary:[]}:{querySuggestions:[],companyAssessments:[],marketSummary:[],discoveredLeads:[{name:'Example Distribution GmbH',sourceEvidenceId:x.marketEvidence![0]!.evidenceId,sourceUrl:x.marketEvidence![0]!.sourceUrl,quote:'Example Distribution GmbH'}]}};
 const out=await new IntelligenceSearchService(core,model).run(input);
 assert.equal(out.advisoryLeads.length,1);assert.equal(out.advisoryLeads[0]?.status,'NEEDS_REVIEW');assert.equal(out.search.diagnostics?.deliverableCandidates,0);
 const assembled=assembleIntelligenceInput(out.search,product,targetMarket,['PRODUCT_MATCH']);
 const invalid={querySuggestions:[],companyAssessments:[],marketSummary:[],discoveredLeads:[{name:'Invented Ltd',sourceEvidenceId:assembled.marketEvidence![0]!.evidenceId,sourceUrl:assembled.marketEvidence![0]!.sourceUrl,quote:'Example Distribution GmbH'}]};
 assert.ok(validateEvidenceBoundOutput(assembled,invalid).includes('UNSUPPORTED_DISCOVERED_LEAD'));
});
