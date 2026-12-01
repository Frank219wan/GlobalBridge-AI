import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../src/fixtures.js';
import {MockSearchProvider} from '../src/providers.js';
import {SearchIntelligenceService} from '../src/service.js';
import {officialPageResult} from '../src/official-site.js';
import {mockPolicy} from '../src/contracts.js';
import {runIntelligence,assembleIntelligenceInput} from '../src/llm-contract.js';

const product={name:'Smart Home Sensor',targetRoles:['WHOLESALER' as const]};
const market={countryCode:'DE',languages:['de']};
const input={product,targetMarket:market,provenance:'MOCK' as const,maxQueries:2,requestBudget:2};
const run=(items:ReturnType<typeof fixture>[])=>new SearchIntelligenceService({zhihu:new MockSearchProvider('zhihu',[]),overseas:new MockSearchProvider('overseas',items)}).run(input);

test('tiered candidates preserve strict recommendation and distinguish unknown from mismatch',async()=>{
 const good=fixture('tier-good','Good Trade','WHOLESALER');
 const unknown={...fixture('tier-unknown','Unknown Trade','WHOLESALER'),metadata:{...fixture('tier-unknown','Unknown Trade','WHOLESALER').metadata,productCategory:undefined}};
 const mismatch=fixture('tier-bad','Industrial Trade','WHOLESALER','DE',{category:'Industrial Sensor'});
 const r=await run([good,unknown,mismatch]);
 assert.equal(r.diagnostics?.deliverableCandidates,1);
 assert.equal(r.diagnostics?.needsReviewCandidates,1);
 assert.equal(r.diagnostics?.lowRelevanceCandidates,1);
 assert.equal(r.candidates.find(c=>c.name.value==='Unknown Trade')?.verification?.dimensions.product,'MISSING');
 assert.equal(r.candidates.find(c=>c.name.value==='Industrial Trade')?.verification?.dimensions.product,'CONFLICT');
 assert.equal(r.candidates.find(c=>c.name.value==='Industrial Trade')?.recommendationStatus,'LOW_RELEVANCE');
 assert.ok(r.diagnostics?.rejected.some(x=>x.reason==='PRODUCT_MISMATCH'&&x.candidateId===r.candidates.find(c=>c.name.value==='Industrial Trade')?.candidateId));
});

test('official evidence IDs include host so equal page paths cannot collide',()=>{
 const page=(host:string)=>officialPageResult({url:`https://${host}/impressum/`,status:200,contentType:'text/html',body:'Example GmbH Germany',retrievedAt:'2026-11-27T00:00:00Z'},{name:'Example GmbH',website:`https://${host}/`},'IMPRESSUM',mockPolicy)!;
 assert.notEqual(page('one.example').id,page('two.example').id);
});

test('LLM Mock sees only authorized evidence and cannot promote rule tiers',async()=>{
 const allowed=fixture('llm-allowed','Allowed Trade','WHOLESALER');
 const disallowed=fixture('llm-hidden','Hidden Trade','WHOLESALER','DE',{policy:{...mockPolicy,llmProcessingAllowed:false}});
 const result=await run([allowed,disallowed]);
 const assembled=assembleIntelligenceInput(result,product,market,['ROLE_REVIEW']);
 assert.equal(assembled.companies.length,1);
 const before=result.candidates.map(c=>c.recommendationStatus);
 const response=await runIntelligence(result,product,market,{analyze:async x=>({querySuggestions:[],companyAssessments:x.companies.map(c=>({candidateId:c.candidateId,roles:['WHOLESALER'],matchReasons:[{text:'Wholesale role',evidenceIds:[c.evidence.find(e=>e.supportedField==='role')!.evidenceId]}],unknownFields:['purchaseIntent']})),marketSummary:[]})},'MOCK');
 assert.equal(response.status,'PASS');assert.equal(response.modelKind,'MOCK');
 assert.deepEqual(result.candidates.map(c=>c.recommendationStatus),before);
 const fabricated=await runIntelligence(result,product,market,{analyze:async()=>({querySuggestions:[],companyAssessments:[{candidateId:'invented',roles:['WHOLESALER'],matchReasons:[],unknownFields:[]}],marketSummary:[]})},'MOCK');
 assert.equal(fabricated.status,'REJECTED');
 const inventedRole=await runIntelligence(result,product,market,{analyze:async x=>({querySuggestions:[],companyAssessments:[{candidateId:x.companies[0]!.candidateId,roles:['IMPORTER'],matchReasons:[],unknownFields:[]}],marketSummary:[]})},'MOCK');
 assert.ok(inventedRole.errors.includes('UNSUPPORTED_ROLE'));
 const failed=await runIntelligence(result,product,market,{analyze:async()=>{throw Error('secret error')}},'MOCK');
 assert.deepEqual(failed.errors,['MODEL_CALL_FAILED']);
});

test('market conclusions cannot cite domestic insight or invented evidence',async()=>{
 const result=await run([fixture('market-safe','Market Trade','WHOLESALER')]);
 const assembled=assembleIntelligenceInput(result,product,market,['MARKET_DEMAND']);
 assert.ok(assembled.marketEvidence?.length);
 const bad=await runIntelligence(result,product,market,{analyze:async()=>({querySuggestions:[],companyAssessments:[],marketSummary:[{text:'Unsupported market growth',evidenceIds:['zhihu:invented']} ]})},'MOCK');
 assert.equal(bad.status,'REJECTED');
 assert.ok(bad.errors.includes('INVALID_MARKET_EVIDENCE'));
 assert.equal((await runIntelligence(result,product,market)).status,'NOT_RUN');
});
