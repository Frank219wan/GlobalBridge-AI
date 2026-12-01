import {safeFetchPublicPage} from './security.js';
import {officialPageResult,type OfficialPageKind} from './official-site.js';
import {localAcceptancePolicy} from './local-acceptance-policy.js';
import {ZhihuRealProvider} from './zhihu-live.js';
import {TavilyProvider} from './live-providers.js';
import {SearchIntelligenceService} from './service.js';
import type {SearchProvider,SearchRequest,SearchResponse,SearchResult} from './contracts.js';

const target={name:'m2m Germany GmbH',website:'https://www.m2mgermany.de/'};
const pages:[string,OfficialPageKind][]=[
 ['https://www.m2mgermany.de/en/imprint/','IMPRESSUM'],
 ['https://www.m2mgermany.de/smart-sensors/','PRODUCT'],
 ['https://www.m2mgermany.de/en/','ABOUT'],
];
const independentSources:SearchResult[]=[];
const pageOutcomes:{kind:OfficialPageKind;status:string;durationMs:number}[]=[];
for(const [url,kind] of pages){
 const started=Date.now();
 try{
  const page=await safeFetchPublicPage(url,{timeoutMs:12000,maxBytes:700000,
   accessAllowed:async u=>u.protocol==='https:'&&u.hostname==='www.m2mgermany.de'&&pages.some(([allowed])=>allowed===u.toString())});
  const result=officialPageResult(page,target,kind,localAcceptancePolicy('official-site'));
  if(result)independentSources.push(result);
  pageOutcomes.push({kind,status:result?'ACCEPTED':'INSUFFICIENT_EVIDENCE',durationMs:Date.now()-started});
 }catch(e){pageOutcomes.push({kind,status:e instanceof Error?e.message:'FETCH_ERROR',durationMs:Date.now()-started})}
 await new Promise(resolve=>setTimeout(resolve,1100));
}

const zhihu=new ZhihuRealProvider({usagePolicy:localAcceptancePolicy('zhihu')});
const tavily=new TavilyProvider({usagePolicy:localAcceptancePolicy('tavily')});
let requests=0;
const outcomes:{provider:string;status:string;httpStatus:number|null;durationMs:number|null;results:number;credits:number|null}[]=[];
function counted(provider:SearchProvider):SearchProvider{return {id:provider.id,supportsLive:provider.supportsLive,capabilities:provider.capabilities,
 search:async(request:SearchRequest):Promise<SearchResponse>=>{
  if(requests>=3)return {providerId:provider.id,status:'error',results:[],unsupportedFilters:[],retrievedAt:new Date().toISOString(),provenance:request.provenance,error:{kind:'QUOTA',message:'Phase 3.1 request cap reached',retryable:false}};
  requests++;const response=await provider.search(request);outcomes.push({provider:provider.id,status:response.status,httpStatus:response.metrics?.httpStatus??null,durationMs:response.metrics?.durationMs??null,results:response.results.length,credits:response.metrics?.usageCredits??null});return response;
 }};}
const result=await new SearchIntelligenceService({zhihu:counted(zhihu),overseas:counted(tavily)}).run({
 product:{name:'Smart Home Sensor',category:'Smart Home Sensor',targetRoles:['DISTRIBUTOR','WHOLESALER','IMPORTER']},
 targetMarket:{countryCode:'DE',languages:['en','de']},provenance:'LIVE',maxQueries:3,requestBudget:3,deadlineMs:25000,independentSources
});
console.log(JSON.stringify({timestamp:new Date().toISOString(),requests,outcomes,pageOutcomes,
 independentInputs:independentSources.length,displayableSources:result.sources.length,
 officialEvidenceRecords:result.candidates.flatMap(c=>c.evidence).filter(e=>e.sourceType==='OFFICIAL_SITE').length,
 status:result.status,permissionStatus:result.permissionStatus,providerStatuses:result.sourceStatuses,
 candidates:result.candidates.map(c=>({name:c.legalName.value,website:c.website.value,country:c.countryCode.value,
 roles:c.roles.map(r=>r.role),verification:c.verification?.status,dimensions:c.verification?.dimensions,
 matchScore:c.match?.matchScore,matchReasons:c.match?.matchReasons,missingFields:c.match?.missingFields,
 purchaseIntent:c.purchaseIntent.value,sourceUrls:c.evidence.map(e=>e.sourceUrl).filter((v,i,a)=>a.indexOf(v)===i)})),
 errors:result.errors.map(e=>({kind:e.kind,message:e.message})),tavilyCredits:outcomes.reduce((n,x)=>n+(x.credits??0),0)},null,2));
