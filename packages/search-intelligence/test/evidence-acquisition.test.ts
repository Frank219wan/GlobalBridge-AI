import test from 'node:test';
import assert from 'node:assert/strict';
import {gzipSync,brotliCompressSync} from 'node:zlib';
import {Readable} from 'node:stream';
import {decodeBoundedBody,readBoundedResponse,resolveFetchLimits,safeFetchPublicPage,type SafePage,type TransportObservation,type HttpReadable} from '../src/security.js';
import {planOfficialSites,resolveOfficialSites,robotsAllows} from '../src/official-discovery.js';
import {localAcceptancePolicy} from '../src/local-acceptance-policy.js';
import {ExaProvider,TavilyProvider} from '../src/live-providers.js';
import {RuleEntityExtractor} from '../src/entities.js';
import {validateEvidence} from '../src/entities.js';
import {deduplicate,SearchIntelligenceService} from '../src/service.js';
import {RuleCompanyVerifier,recommendationFor} from '../src/verify.js';
import {officialPageResult} from '../src/official-site.js';
import type {SearchProvider,SearchResult} from '../src/contracts.js';

const at='2026-11-28T00:00:00Z';
const product={name:'Smart Home Sensor',targetRoles:['DISTRIBUTOR' as const]};
const market={countryCode:'DE',languages:['de']};
const result=(url:string,id='r'):SearchResult=>({id,title:'KNX smart home sensor distributor',url,sourceType:'OVERSEAS_WEB',providerId:'tavily',originalRank:1,retrievedAt:at,provenance:'LIVE',usagePolicy:localAcceptancePolicy('tavily'),metadata:{}});
const page=(url:string,status:number,body:string):SafePage=>({url,status,body,contentType:'text/html',retrievedAt:at});
const simulated=(fetch:(url:string)=>SafePage|Promise<SafePage>)=>({resolve:async()=>['8.8.8.8'],transport:async(url:URL)=>{const p=await fetch(url.toString());return {status:p.status,headers:{contentType:p.contentType},body:p.body}}});

test('selection diagnostics separate URL, domain, heuristic, dedup and site cap',()=>{
 const items=[result('ftp://invalid.example/a','bad'),result('https://knx.org/sensor','excluded'),{...result('https://irrelevant.example/article','irrelevant'),title:'Unrelated article'},result('https://one.example/sensors','one'),result('https://one.example/knx','duplicate'),result('https://two.example/sensors','two'),result('https://three.example/sensors','three')];
 const {selection,selected}=planOfficialSites(items,2);
 assert.deepEqual(selection,{inputResults:7,invalidOrNonHttpsUrl:1,excludedDomain:1,relevanceFiltered:1,duplicateDomain:1,eligibleDomains:3,budgetTruncated:1,selectedSites:2});
 assert.equal(selected.length,2);
});

test('robots respects matching user agent, allow precedence and wildcard paths',()=>{
 const rules='User-agent: OtherBot\nDisallow: /\nUser-agent: *\nDisallow: /private/*\nAllow: /private/public\nDisallow: /*.pdf$';
 assert.equal(robotsAllows(rules,'/public'),true);
 assert.equal(robotsAllows(rules,'/private/secret'),false);
 assert.equal(robotsAllows(rules,'/private/public'),true);
 assert.equal(robotsAllows(rules,'/paper.pdf'),false);
 assert.equal(robotsAllows(rules,'/paper.pdf/view'),true);
 assert.equal(robotsAllows('User-agent: *\nDisallow: /','/'),false);
});

test('bounded decoder accepts gzip and br while rejecting expansion beyond cap',()=>{
 assert.equal(decodeBoundedBody(gzipSync('Example GmbH'),'gzip',100),'Example GmbH');
 assert.equal(decodeBoundedBody(brotliCompressSync('Example GmbH'),'br',100),'Example GmbH');
 assert.throws(()=>decodeBoundedBody(gzipSync('x'.repeat(3000)),'gzip',100),/Response too large/);
 assert.throws(()=>decodeBoundedBody(Buffer.from('x'),'zstd',100),/Unsupported content encoding/);
 assert.throws(()=>decodeBoundedBody(Buffer.from('not-gzip'),'gzip',100),/Content decode failed/);
});

test('transfer and decoded limits are separate and hard capped',()=>{
 assert.deepEqual(resolveFetchLimits({maxTransferBytes:2*1024*1024,maxDecodedBytes:4*1024*1024}),{maxTransferBytes:2*1024*1024,maxDecodedBytes:4*1024*1024});
 assert.deepEqual(resolveFetchLimits({maxTransferBytes:999999999,maxDecodedBytes:999999999}),{maxTransferBytes:2*1024*1024,maxDecodedBytes:4*1024*1024});
 assert.deepEqual(resolveFetchLimits({maxBytes:700000}),{maxTransferBytes:700000,maxDecodedBytes:700000});
});

test('response headers and byte counts survive transfer and decode failures',async()=>{
 const compressed=gzipSync('A'.repeat(8000));
 const get=(body:Buffer,headers:Record<string,string>,transfer:number,decoded:number)=>{const observations:TransportObservation[]=[];const response=Object.assign(Readable.from([body]),{statusCode:200,headers}) as HttpReadable;const call=readBoundedResponse(response,transfer,decoded,o=>observations.push(o));return {call,observations}};
 {
  const declared=get(Buffer.alloc(0),{'content-type':'text/html','content-encoding':'gzip','content-length':'1000'},200,500);await assert.rejects(declared.call,/Response too large/);
  assert.equal(declared.observations[0]?.stage,'HEADERS');assert.equal(declared.observations[0]?.httpStatus,200);assert.equal(declared.observations[0]?.contentType,'text/html');assert.equal(declared.observations[0]?.contentEncoding,'gzip');assert.equal(declared.observations[0]?.contentLength,1000);assert.equal(declared.observations.at(-1)?.stage,'BODY');
  const streamed=get(Buffer.from('B'.repeat(300)),{'content-type':'text/html','content-encoding':'identity'},200,500);await assert.rejects(streamed.call,/Response too large/);assert.equal(streamed.observations.at(-1)?.transferBytes,300);
  const expanded=get(compressed,{'content-type':'text/html','content-encoding':'gzip'},1000,500);await assert.rejects(expanded.call,/Response too large/);assert.equal(expanded.observations.at(-1)?.stage,'DECODE');assert.ok((expanded.observations.at(-1)?.transferBytes??0)<1000);
  const success=get(compressed,{'content-type':'text/html','content-encoding':'gzip'},1000,9000);assert.equal((await success.call).body.length,8000);assert.equal(success.observations.at(-1)?.decodedBytes,8000);
 }
});

test('larger local limits do not bypass SSRF validation',async()=>{
 let called=false;
 await assert.rejects(()=>safeFetchPublicPage('https://private.example/',{resolve:async()=>['127.0.0.1'],accessAllowed:async()=>true,maxTransferBytes:2*1024*1024,maxDecodedBytes:4*1024*1024,transport:async()=>{called=true;return {status:200,headers:{contentType:'text/html'},body:'ok'}}}),/Unsafe DNS result/);
 assert.equal(called,false);
});

test('failed search page can use allowed homepage and bind independent official facts through service',async()=>{
 const search=result('https://example.de/products/sensors');const calls:string[]=[];
 const fetcher=simulated(url=>{calls.push(url);const u=new URL(url);if(u.pathname==='/robots.txt')return page(url,200,'User-agent: *\nDisallow: /private');if(u.pathname==='/products/sensors')return page(url,404,'');if(u.pathname==='/')return page(url,200,'<main>Example GmbH offers KNX smart home sensors as an authorised distributor.</main><a href="/impressum/">Impressum</a>');if(u.pathname==='/impressum/')return page(url,200,'<main>Example GmbH</main><p>Berlin, Germany</p>');return page(url,404,'')});
 const capabilities={countries:true,languages:true,siteFilter:true,maxResults:true,supportedSearchTypes:['web' as const]};
 const overseas:SearchProvider={id:'tavily',supportsLive:true,capabilities,search:async()=>({providerId:'tavily',status:'ok',results:[search],unsupportedFilters:[],retrievedAt:at,provenance:'LIVE'})};
 const zhihu:SearchProvider={...overseas,id:'zhihu',search:async()=>({providerId:'zhihu',status:'empty',results:[],unsupportedFilters:[],retrievedAt:at,provenance:'LIVE'})};
 const service=new SearchIntelligenceService({zhihu,overseas},undefined,undefined,(items,signal,report)=>resolveOfficialSites(items,signal,1,report,localAcceptancePolicy('official-site'),fetcher));
 const output=await service.run({product,targetMarket:market,provenance:'LIVE',queryOffset:1,maxQueries:1,requestBudget:1});
 assert.ok(calls.some(x=>x.endsWith('/products/sensors')));assert.ok(calls.some(x=>x==='https://example.de/'));
 assert.equal(output.diagnostics?.officialSelection?.selectedSites,1);
 assert.equal(output.diagnostics?.websiteVerificationSucceeded,1);
 assert.equal(output.diagnostics?.deliverableCandidates,1);
 assert.equal(output.candidates[0]?.recommendationStatus,'RECOMMENDED');
 assert.deepEqual(new Set(output.candidates[0]?.evidence.map(e=>e.sourceUrl)),new Set(['https://example.de/','https://example.de/impressum/']));
});

test('access restrictions stop same-site fallback',async()=>{
 const calls:string[]=[];const fetcher=simulated(url=>{calls.push(url);return url.endsWith('robots.txt')?page(url,200,'User-agent: *\nAllow: /'):page(url,403,'')});
 const output=await resolveOfficialSites([result('https://blocked.example/products/sensors')],new AbortController().signal,1,undefined,localAcceptancePolicy('official-site'),fetcher);
 assert.equal(output.outcomes[0]?.status,'ACCESS_RESTRICTED');assert.equal(output.outcomes[0]?.stage,'SEARCH_PAGE');assert.equal(output.outcomes[0]?.httpStatus,403);assert.equal(calls.length,2);
});

test('response size safety limit stops same-site fallback',async()=>{
 const calls:string[]=[];
 const fetcher={resolve:async()=>['8.8.8.8'],transport:async(url:URL)=>{calls.push(url.toString());if(url.pathname==='/robots.txt')return {status:200,headers:{contentType:'text/plain'},body:'User-agent: *\nAllow: /'};throw Error('Response too large')}};
 const output=await resolveOfficialSites([result('https://oversize.example/products/sensors')],new AbortController().signal,1,undefined,localAcceptancePolicy('official-site'),fetcher);
 assert.equal(output.outcomes[0]?.status,'RESPONSE_TOO_LARGE');
 assert.deepEqual(calls,['https://oversize.example/robots.txt','https://oversize.example/products/sensors']);
});

test('an inaccessible optional page does not discard permitted imprint and product evidence',async()=>{
 const fetcher=simulated(url=>{const path=new URL(url).pathname;if(path==='/robots.txt')return page(url,200,'User-agent: *\nAllow: /');if(path==='/sensors')return page(url,200,'<main>Example GmbH offers KNX smart home sensors as an authorised distributor.</main><a href="/impressum/">Impressum</a>');if(path==='/impressum/')return page(url,200,'Example GmbH Germany');if(path==='/extra')return page(url,404,'');return page(url,404,'')});
 const r=await resolveOfficialSites([result('https://partial.example/sensors','p1'),result('https://partial.example/extra','p2')],new AbortController().signal,1,undefined,localAcceptancePolicy('official-site'),fetcher);
 assert.equal(r.succeeded,1);assert.ok(r.sources.some(x=>x.metadata?.pageKind==='IMPRESSUM'));assert.ok(r.sources.some(x=>x.metadata?.productCategory==='Smart Home Sensor'));
});

test('provider entity and excerpt are not direct official evidence; country conflict stays review',async()=>{
 const exa=new ExaProvider({apiKey:'mock-only',usagePolicy:localAcceptancePolicy('exa'),transport:async()=>new Response(JSON.stringify({results:[{id:'ex1',title:'Example GmbH',url:'https://example.de/',entities:[{type:'company',properties:{name:'Example GmbH',description:'Sensor distributor',headquarters:{country:'FR'}}}],highlights:['Provider excerpt']}],costDollars:{total:0}}),{status:200})});
 const er=(await exa.search({query:'sensor',provenance:'LIVE'})).results[0]!;const extractor=new RuleEntityExtractor();const ec=extractor.extract(er,product)!;
 assert.equal(ec.name.status,'NEEDS_REVIEW');assert.equal(ec.evidence[0]?.acquisitionMethod,'PROVIDER_COMPANY_DATA');assert.equal(ec.verification,undefined);assert.equal(er.snippet,undefined);
 const tavily=new TavilyProvider({apiKey:'mock-only',usagePolicy:localAcceptancePolicy('tavily'),transport:async()=>new Response(JSON.stringify({results:[{title:'Example GmbH',url:'https://example.de/',content:'Provider page excerpt',score:0.95}],usage:{credits:1}}),{status:200})});
 const tr=(await tavily.search({query:'sensor',provenance:'LIVE'})).results[0]!;
 assert.equal(tr.snippet,'Provider page excerpt');const lead=extractor.extract(tr,product);assert.equal(lead?.discoveryStatus,'DISCOVERED');assert.equal(lead?.name.status,'NEEDS_REVIEW');assert.equal(lead?.evidence[0]?.acquisitionMethod,'PROVIDER_PAGE_EXCERPT');
 const target={name:'Example GmbH',website:'https://example.de/'};const policy=localAcceptancePolicy('official-site');
 const official=[officialPageResult(page('https://example.de/impressum/',200,'Example GmbH Berlin, Germany'),target,'IMPRESSUM',policy)!,officialPageResult(page('https://example.de/sensors',200,'<main>Example GmbH KNX smart home sensors</main>'),target,'PRODUCT',policy)!,officialPageResult(page('https://example.de/about',200,'<main>Example GmbH is an authorised distributor.</main>'),target,'ABOUT',policy)!];
 const merged=deduplicate([ec,...official.map(x=>extractor.extract(x,product)!)]).candidates;
 assert.equal(merged.length,1);assert.ok(merged[0]!.evidence.some(e=>e.acquisitionMethod==='PROVIDER_COMPANY_DATA'));assert.ok(merged[0]!.evidence.some(e=>e.acquisitionMethod==='DIRECT_OFFICIAL_WEBSITE'));
 merged[0]!.verification=new RuleCompanyVerifier().verify(merged[0]!,product,market);assert.equal(merged[0]!.verification.dimensions.country,'CONFLICT');assert.equal(recommendationFor(merged[0]!),'NEEDS_REVIEW');
 const inferred={...merged[0]!,evidence:[...merged[0]!.evidence,{...merged[0]!.evidence[0]!,evidenceId:'ai-claim',acquisitionMethod:'AI_INFERENCE' as const}]};assert.ok(validateEvidence(inferred).includes('evidence:ai-claim'));
});

test('missing provider IDs remain distinct across queries at the same rank',async()=>{
 let n=0;const tavily=new TavilyProvider({apiKey:'mock-only',usagePolicy:localAcceptancePolicy('tavily'),transport:async()=>new Response(JSON.stringify({results:[{title:'Sensor distributor',url:`https://result${++n}.example/sensors`,content:'Company channel page'}],usage:{credits:1}}),{status:200})});
 const capabilities={countries:true,languages:true,siteFilter:true,maxResults:true,supportedSearchTypes:['web' as const]};
 const zhihu:SearchProvider={id:'zhihu',supportsLive:true,capabilities,search:async()=>({providerId:'zhihu',status:'empty',results:[],unsupportedFilters:[],retrievedAt:at,provenance:'LIVE'})};
 const output=await new SearchIntelligenceService({zhihu,overseas:tavily}).run({product,targetMarket:market,provenance:'LIVE',queryOffset:1,maxQueries:2,requestBudget:2});
 assert.equal(output.diagnostics?.rawSearchResults,2);assert.equal(output.sources.length,2);assert.notEqual(output.sources[0]?.id,output.sources[1]?.id);
});
