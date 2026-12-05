import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from '../src/fixtures.js';
import {RuleEntityExtractor} from '../src/entities.js';
import {categoryRelation,categoryMatches,RuleCompanyVerifier,matchCompany,recommendationFor} from '../src/verify.js';
import {officialPageResult} from '../src/official-site.js';
import {localAcceptancePolicy} from '../src/local-acceptance-policy.js';
import type {ProductContext,SearchResult} from '../src/contracts.js';

const market={countryCode:'DE',languages:['de','en']};
const product=(name:string,category?:string):ProductContext=>({name,category,targetRoles:['WHOLESALER']});
const base=fixture('wholesale1','Nordlicht Wholesale','WHOLESALER');
function verified(category:string,context:ProductContext,source:SearchResult=base){
 const candidate=new RuleEntityExtractor().extract({...source,metadata:{...source.metadata,productCategory:category}},context)!;
 candidate.verification=new RuleCompanyVerifier().verify(candidate,context,market);
 candidate.match=matchCompany(candidate,context,market);
 candidate.recommendationStatus=recommendationFor(candidate);
 return candidate;
}

test('explicit evidenced smart-home categories survive model and acceptance suffixes',()=>{
 for(const name of ['Smart Home Sensor','Smart Home Sensor V2','Smart Home Sensor — Preview 验收','智能家居传感器']){
  const context=product(name);
  for(const observed of ['Smart Home Sensor','KNX temperature humidity sensor','building automation sensor']){
   const c=verified(observed,context);
   assert.equal(c.verification?.dimensions.product,'SUPPORTED',`${name} / ${observed}`);
   assert.equal(c.recommendationStatus,'RECOMMENDED',`${name} / ${observed}`);
  }
 }
});
test('explicit standard category wins over a misleading product name',()=>{
 const context=product('Industrial Pressure Sensor V2','Smart Home Sensor');
 assert.equal(categoryRelation('building automation sensor',context),'MATCH');
 assert.equal(categoryRelation('Industrial Pressure Sensor',context),'CONFLICT');
});
test('unrelated industrial, automotive and medical categories remain conflicts',()=>{
 for(const observed of ['Industrial Pressure Sensor','Automotive Sensor','医疗传感器']){
  const c=verified(observed,product('Smart Home Sensor V2'));
  assert.equal(c.verification?.dimensions.product,'CONFLICT');
  assert.equal(c.recommendationStatus,'LOW_RELEVANCE');
 }
});
test('generic, negative and contradictory category evidence requires review',()=>{
 const context=product('Smart Home Sensor');
 for(const observed of ['Sensor','Smart Device','not Smart Home Sensor',"don't offer Smart Home Sensor",'非智能家居传感器','Smart Home Sensor and Automotive Sensor']){
  const c=verified(observed,context);
  assert.equal(c.verification?.dimensions.product,'MISSING',observed);
  assert.equal(c.recommendationStatus,'NEEDS_REVIEW',observed);
  assert.equal(categoryMatches(observed,context),false);
 }
 const mixed=verified('Smart Home Sensor',context);
 const categoryEvidence=mixed.evidence.find(e=>e.supportedField==='productCategories')!;
 mixed.evidence.push({...categoryEvidence,evidenceId:categoryEvidence.evidenceId+':conflict',observedValue:'Automotive Sensor'});
 mixed.productCategories.evidenceIds.push(categoryEvidence.evidenceId+':conflict');
 mixed.productCategories.value=['Smart Home Sensor','Automotive Sensor'];
 mixed.verification=new RuleCompanyVerifier().verify(mixed,context,market);
 assert.equal(mixed.verification.dimensions.product,'MISSING');
 assert.equal(recommendationFor(mixed),'NEEDS_REVIEW');
});
test('category match cannot override source authorization or official identity',()=>{
 const context=product('Smart Home Sensor');
 const denied=new RuleEntityExtractor().extract({...base,usagePolicy:{...base.usagePolicy,authorization:'UNKNOWN',processingAllowed:false,displayAllowed:false}},context);
 assert.equal(denied,null);
 const noIdentity=verified('Smart Home Sensor',context);
 noIdentity.evidence=noIdentity.evidence.filter(e=>e.supportedField!=='legalName');
 assert.notEqual(new RuleCompanyVerifier().verify(noIdentity,context,market).status,'VERIFIED');
});
test('official product category comes from page text, not requested product name',()=>{
 const target={name:'Example GmbH',website:'https://example.de/'};
 const page=(body:string)=>({url:'https://example.de/products',status:200,contentType:'text/html',body:`<main>Example GmbH ${body}</main>`,retrievedAt:'2026-12-05T00:00:00Z'});
 const context=product('Smart Home Sensor — Preview 验收');
 const policy=localAcceptancePolicy('official-site');
 assert.equal(officialPageResult(page('offers smart sensors.'),target,'PRODUCT',policy,context)?.metadata?.productCategory,undefined);
 assert.equal(officialPageResult(page('offers building automation sensors.'),target,'PRODUCT',policy,context)?.metadata?.productCategory,'Smart Home Sensor');
 assert.equal(officialPageResult(page('offers industrial pressure sensors.'),target,'PRODUCT',policy,context)?.metadata?.productCategory,'Industrial Pressure Sensor');
});
