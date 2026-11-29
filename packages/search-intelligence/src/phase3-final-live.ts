import {SearchIntelligenceService} from './service.js';
import {TavilyProvider} from './live-providers.js';
import {ZhihuRealProvider} from './zhihu-live.js';
import {localAcceptancePolicy} from './local-acceptance-policy.js';
import {resolveOfficialSites,type OfficialDiscoveryResult} from './official-discovery.js';
import type {SearchProvider,SearchRequest,SearchResponse} from './contracts.js';

const maxRequests=12,maxCredits=12;let requests=0,credits=0;
const calls:{provider:string;purpose:string;status:string;httpStatus:number|null;durationMs:number|null;results:number;credits:number|null;errorKind:string|null}[]=[];
function bounded(p:SearchProvider):SearchProvider{return {id:p.id,supportsLive:p.supportsLive,capabilities:p.capabilities,search:async(r:SearchRequest):Promise<SearchResponse>=>{
 if(requests>=maxRequests||credits>=maxCredits)return {providerId:p.id,status:'error',results:[],unsupportedFilters:[],retrievedAt:new Date().toISOString(),provenance:r.provenance,error:{kind:'QUOTA',message:'Final local request cap reached',retryable:false}};
 requests++;const x=await p.search(r);credits+=x.metrics?.usageCredits??0;calls.push({provider:p.id,purpose:r.purpose??'UNKNOWN',status:x.status,httpStatus:x.metrics?.httpStatus??null,durationMs:x.metrics?.durationMs??null,results:x.results.length,credits:x.metrics?.usageCredits??null,errorKind:x.error?.kind??null});return x;
}}}
const providers={zhihu:bounded(new ZhihuRealProvider({usagePolicy:localAcceptancePolicy('zhihu')})),overseas:bounded(new TavilyProvider({usagePolicy:localAcceptancePolicy('tavily')}))};
const accepted=new Map<string,{name:string;website:string;country:string|undefined;roles:string[];sourceUrls:string[];matchReasons:string[];missingFields:string[]}>();
const runs=[];
const slices=process.argv.slice(2).length?process.argv.slice(2).map(x=>{const [offset,count]=x.split(':').map(Number);if(!Number.isInteger(offset)||!Number.isInteger(count)||offset!<0||count!<1||count!>4)throw Error('Expected offset:count');return {offset:offset!,count:count!}}):[{offset:0,count:4},{offset:5,count:3},{offset:8,count:3}];
for(const {offset,count} of slices){
 let discovery:OfficialDiscoveryResult|undefined;
 const service=new SearchIntelligenceService(providers,undefined,undefined,async(results,signal,report,product,market)=>{discovery=await resolveOfficialSites(results,signal,4,p=>{discovery=p;report(p)},localAcceptancePolicy('official-site'),{},undefined,product,market);return discovery});
 const r=await service.run({product:{name:'Smart Home Sensor',category:'Smart Home Sensor',targetRoles:['DISTRIBUTOR','WHOLESALER','IMPORTER']},targetMarket:{countryCode:'DE',languages:['en','de']},provenance:'LIVE',queryOffset:offset,maxQueries:count,requestBudget:count,deadlineMs:25000});
 const verified=r.candidates.filter(c=>c.verification?.status==='VERIFIED'&&c.purchaseIntent.value==='UNKNOWN');
 for(const c of verified){const key=(c.legalName.value??'')+'|'+(c.website.value??'');accepted.set(key,{name:c.legalName.value??'',website:c.website.value??'',country:c.countryCode.value,roles:c.roles.map(x=>x.role),sourceUrls:[...new Set(c.evidence.map(e=>e.sourceUrl))],matchReasons:c.match?.matchReasons??[],missingFields:c.match?.missingFields??[]})}
 const rejectionCounts=Object.fromEntries([...new Set(r.diagnostics?.rejected.map(x=>x.stage+':'+x.reason)??[])].map(key=>[key,r.diagnostics?.rejected.filter(x=>x.stage+':'+x.reason===key).length??0]));
 runs.push({offset,count,status:r.status,permissionStatus:r.permissionStatus,providerStatuses:r.sourceStatuses,diagnostics:{...r.diagnostics,rejected:rejectionCounts},websiteOutcomes:discovery?.outcomes??[],verifiedThisRun:verified.length,acceptedCumulative:accepted.size,candidates:r.candidates.map(c=>({name:c.legalName.value,website:c.website.value,verification:c.verification?.status,dimensions:c.verification?.dimensions,roles:c.roles.map(x=>x.role),missingFields:c.verification?.missingFields,purchaseIntent:c.purchaseIntent.value,sourceUrls:[...new Set(c.evidence.map(e=>e.sourceUrl))]}))});
 if(accepted.size>=3)break;
}
console.log(JSON.stringify({timestamp:new Date().toISOString(),requests,credits,calls,runs,accepted:[...accepted.values()],strictStatus:accepted.size>=3?'LIVE PASS':'PARTIAL',llm:'NOT RUN',scope:'LOCAL_ACCEPTANCE_ONLY'},null,2));
