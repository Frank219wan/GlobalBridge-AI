import {SearchIntelligenceService} from './service.js';
import {TavilyProvider} from './live-providers.js';
import {ZhihuRealProvider} from './zhihu-live.js';
import {localAcceptancePolicy} from './local-acceptance-policy.js';
import {resolveOfficialSites,type OfficialDiscoveryResult} from './official-discovery.js';
import type {SearchProvider,SearchRequest,SearchResponse} from './contracts.js';

let requests=0,credits=0;const calls:{provider:string;status:string;httpStatus:number|null;durationMs:number|null;results:number;credits:number|null}[]=[];
function capped(provider:SearchProvider):SearchProvider{return {id:provider.id,supportsLive:provider.supportsLive,capabilities:provider.capabilities,search:async(r:SearchRequest):Promise<SearchResponse>=>{
 if(requests>=4||credits>=5)return {providerId:provider.id,status:'error',results:[],unsupportedFilters:[],retrievedAt:new Date().toISOString(),provenance:r.provenance,error:{kind:'QUOTA',message:'Phase 3.2 local cap',retryable:false}};
 requests++;const x=await provider.search(r);credits+=x.metrics?.usageCredits??0;calls.push({provider:provider.id,status:x.status,httpStatus:x.metrics?.httpStatus??null,durationMs:x.metrics?.durationMs??null,results:x.results.length,credits:x.metrics?.usageCredits??null});return x;
}}}
const zhihu=capped(new ZhihuRealProvider({usagePolicy:localAcceptancePolicy('zhihu')}));
const tavily=capped(new TavilyProvider({usagePolicy:localAcceptancePolicy('tavily')}));
const outputs=[];
const slices=process.argv.slice(2).length?process.argv.slice(2).map(s=>{const [offset,count]=s.split(':').map(Number);if(!Number.isInteger(offset)||offset!<0||!Number.isInteger(count)||count!<1||count!>3)throw Error('Expected offset:count');return {offset:offset!,count:count!}}):[{offset:5,count:2},{offset:3,count:2}];
for(const {offset,count} of slices){
 let discovery:OfficialDiscoveryResult|undefined;
 const service=new SearchIntelligenceService({zhihu,overseas:tavily},undefined,undefined,async(results,signal,_report,product,market)=>{
  discovery=await resolveOfficialSites(results,signal,2,undefined,localAcceptancePolicy('official-site'),{},undefined,product,market);return discovery;
 });
 const result=await service.run({product:{name:'Smart Home Sensor',category:'Smart Home Sensor',targetRoles:['DISTRIBUTOR','WHOLESALER','IMPORTER']},targetMarket:{countryCode:'DE',languages:['en','de']},provenance:'LIVE',siteFilter:process.env.PHASE32_SITE_FILTER,queryOffset:offset,maxQueries:count,requestBudget:count,deadlineMs:25000});
 outputs.push({offset,status:result.status,permissionStatus:result.permissionStatus,providerStatuses:result.sourceStatuses,diagnostics:result.diagnostics,
  discovery:discovery?.outcomes??[],candidates:result.candidates.map(c=>({name:c.legalName.value,website:c.website.value,country:c.countryCode.value,roles:c.roles.map(r=>r.role),verification:c.verification?.status,dimensions:c.verification?.dimensions,matchReasons:c.match?.matchReasons,purchaseIntent:c.purchaseIntent.value,sourceUrls:[...new Set(c.evidence.map(e=>e.sourceUrl))]}))});
}
console.log(JSON.stringify({timestamp:new Date().toISOString(),requests,credits,calls,outputs},null,2));
