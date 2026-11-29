import {assertInput,canDisplay,canPersist,canProcess,type CandidateDiagnostics,type CandidateRejectionReason,type CompanyCandidate,type Fact,type MarketRunInput,type MarketRunResult,type OfficialSelectionDiagnostics,type SearchProvider,type SearchResponse,type SearchResult} from './contracts.js';
import {planQueries} from './planner.js';
import {normalizeResult} from './normalize.js';
import {normalizedDomain} from './normalize.js';
import {RuleEntityExtractor,candidateDomain,classify,type EntityExtractor} from './entities.js';
import {RuleCompanyVerifier,type CompanyVerifier,matchCompany,recommendationFor} from './verify.js';

const same=(a?:string,b?:string)=>Boolean(a&&b&&a.toLocaleLowerCase().trim()===b.toLocaleLowerCase().trim());
function observedDomain(c:CompanyCandidate):string|undefined {const direct=candidateDomain(c);if(direct)return direct;const providerName=c.evidence.find(e=>e.sourceType==='OVERSEAS_WEB'&&e.supportedField==='name');try{return providerName?normalizedDomain(providerName.sourceUrl):undefined}catch{return undefined}}
function sameEntity(a:CompanyCandidate,b:CompanyCandidate):boolean {if(a.legalName.value&&b.legalName.value)return same(a.legalName.value,b.legalName.value);return same(a.name.value,b.name.value)&&Boolean(a.name.value)}
function mergeFact<T>(target:Fact<T>,incoming:Fact<T>):void {
 if(incoming.status==='SUPPORTED'&&target.status!=='SUPPORTED')Object.assign(target,incoming);
}
export function deduplicate(candidates:CompanyCandidate[]):{candidates:CompanyCandidate[];conflicts:MarketRunResult['conflicts']} {
 const out:CompanyCandidate[]=[];const conflicts:MarketRunResult['conflicts']=[];
 for(const c of candidates){
  const domain=observedDomain(c);
  const prior=out.find(x=>x.provenance===c.provenance&&x.candidateId===c.candidateId)
   ??out.find(x=>x.provenance===c.provenance&&domain&&observedDomain(x)===domain&&sameEntity(x,c));
  if(!prior){
   const conflicting=out.find(x=>x.provenance===c.provenance&&domain&&observedDomain(x)===domain&&x.legalName.value&&c.legalName.value&&!same(x.legalName.value,c.legalName.value));
   if(conflicting)conflicts.push({domain:domain!,candidateIds:[conflicting.candidateId,c.candidateId],legalNames:[conflicting.legalName.value!,c.legalName.value!]});
   out.push(c);continue;
  }
  for(const e of c.evidence)if(!prior.evidence.some(x=>x.evidenceId===e.evidenceId))prior.evidence.push(e);
  for(const id of c.sourceIds)if(!prior.sourceIds.includes(id))prior.sourceIds.push(id);
  for(const r of c.roles)if(r.role!=='UNKNOWN'&&!prior.roles.some(x=>x.role===r.role))prior.roles.push(r);
  if(prior.roles.some(r=>r.role!=='UNKNOWN'))prior.roles=prior.roles.filter(r=>r.role!=='UNKNOWN');
  for(const field of ['name','legalName','website','countryCode','business','productCategories','technicalProtocols'] as const){
   const existing=prior[field],newFact=c[field];if(existing&&newFact)mergeFact(existing as Fact<unknown>,newFact as Fact<unknown>);
   else if(!existing&&newFact&&field==='technicalProtocols')prior.technicalProtocols=newFact as Fact<string[]>;
  }
  for(const field of ['productCategories','technicalProtocols'] as const){const a=prior[field],b=c[field];if(a?.status==='SUPPORTED'&&b?.status==='SUPPORTED'&&a.value&&b.value){a.value=[...new Set([...a.value,...b.value])];a.evidenceIds=[...new Set([...a.evidenceIds,...b.evidenceIds])]}}
 }
 return {candidates:out,conflicts};
}
function withDeadline<T>(promise:Promise<T>,ms:number,controller:AbortController):Promise<T>{return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{controller.abort();reject(Error('deadline'))},ms);promise.then(x=>{clearTimeout(timer);resolve(x)},e=>{clearTimeout(timer);reject(e)})})}
export class SearchIntelligenceService {
 constructor(private readonly providers:{zhihu:SearchProvider;overseas:SearchProvider},private readonly extractor:EntityExtractor=new RuleEntityExtractor(),private readonly verifier:CompanyVerifier=new RuleCompanyVerifier(),private readonly officialResolver?:(results:SearchResult[],signal:AbortSignal,report:(partial:{sources:SearchResult[];attempted:number;succeeded:number;failures:CandidateRejectionReason[];selection?:OfficialSelectionDiagnostics})=>void,product?:MarketRunInput['product'],market?:MarketRunInput['targetMarket'])=>Promise<{sources:SearchResult[];attempted:number;succeeded:number;failures:CandidateRejectionReason[];selection?:OfficialSelectionDiagnostics}> ){}
 async run(input:MarketRunInput):Promise<MarketRunResult>{
  assertInput(input);
  if(input.provenance==='LIVE'&&(!this.providers.zhihu.supportsLive||!this.providers.overseas.supportsLive))throw Error('LIVE mode requires live-capable providers');
  const plan=planQueries(input),controller=new AbortController(),responses:SearchResponse[]=[];
  const abort=()=>controller.abort();input.signal?.addEventListener('abort',abort,{once:true});
  const deadline=Math.max(1,input.deadlineMs??25000),started=Date.now(),overallTimer=setTimeout(()=>controller.abort(),deadline);
  const grouped=new Map<SearchProvider,typeof plan.queries>();
  for(const q of plan.queries){const p=this.providers[q.provider];grouped.set(p,[...(grouped.get(p)??[]),q])}
  let fallbackAssigned=false;const fallbackAvailable=(input.requestBudget??5)>plan.queries.length;
  try{await Promise.all([...grouped].map(async([provider,queries])=>{
   for(const q of queries){const remaining=deadline-(Date.now()-started);if(remaining<=0){controller.abort();break}
    const local=new AbortController(),relay=()=>local.abort();controller.signal.addEventListener('abort',relay,{once:true});
    try{const response=await withDeadline(provider.search({...q.request,timeoutMs:Math.min(8000,remaining),signal:local.signal,allowFallback:provider===this.providers.overseas&&fallbackAvailable&&!fallbackAssigned}),Math.min(8000,remaining),local);responses.push(response);if(provider===this.providers.overseas&&fallbackAvailable)fallbackAssigned=true}
    catch{responses.push({providerId:provider.id,status:'timeout',results:[],unsupportedFilters:[],retrievedAt:new Date().toISOString(),provenance:input.provenance,error:{kind:'TIMEOUT',message:'Request deadline reached',retryable:true}});break}
    finally{controller.signal.removeEventListener('abort',relay)}
   }
  }))}finally{clearTimeout(overallTimer);input.signal?.removeEventListener('abort',abort)}
  const sourceStatuses:MarketRunResult['sourceStatuses']={},providerMetrics:NonNullable<MarketRunResult['providerMetrics']>={};
  for(const r of responses)for(const a of r.attempts??[r]){const prev=sourceStatuses[a.providerId];sourceStatuses[a.providerId]=a.status==='ok'?'ok':prev==='ok'?prev:a.status;if(a.metrics)(providerMetrics[a.providerId]??=[]).push(a.metrics)}
  const normalized:SearchResult[]=[];
  const rawResults=responses.flatMap(r=>r.results);
  let resolved:{sources:SearchResult[];attempted:number;succeeded:number;failures:CandidateRejectionReason[];selection?:OfficialSelectionDiagnostics}={sources:[],attempted:0,succeeded:0,failures:[]};
  if(this.officialResolver&&input.provenance==='LIVE'){
   const remaining=deadline-(Date.now()-started);
   if(remaining>0)try{resolved=await withDeadline(this.officialResolver(rawResults.filter(x=>canProcess(x.usagePolicy)&&canDisplay(x.usagePolicy)),controller.signal,p=>{resolved=p},input.product,input.targetMarket),remaining,controller)}catch{resolved.failures.push('WEBSITE_TIMEOUT')}
  }
  const independent=[...(input.independentSources??[]),...resolved.sources].filter(x=>x.providerId==='official-site'&&x.sourceType==='OFFICIAL_SITE');
  if(independent.length)sourceStatuses['official-site']='ok';
  let invalidUrls=0;for(const item of [...rawResults,...independent]){if(item.provenance!==input.provenance)continue;try{if(!normalized.some(x=>x.id===item.id&&x.providerId===item.providerId))normalized.push(normalizeResult(item))}catch{invalidUrls++}}
  const visible=normalized.filter(x=>canDisplay(x.usagePolicy));
  const extracted:CompanyCandidate[]=[],unextracted:SearchResult[]=[];
  for(const item of normalized.filter(x=>canProcess(x.usagePolicy))){const c=this.extractor.extract(item,input.product);if(c)extracted.push(classify(c));else unextracted.push(item)}
  const merged=deduplicate(extracted);
  for(const c of merged.candidates){c.verification=this.verifier.verify(c,input.product,input.targetMarket);c.match=matchCompany(c,input.product,input.targetMarket);c.recommendationStatus=recommendationFor(c);c.discoveryStatus=c.verification.status==='VERIFIED'?'VERIFIED':c.verification.status==='REJECTED'?'REJECTED':c.verification.status==='PARTIALLY_VERIFIED'?'NEEDS_REVIEW':'DISCOVERED'}
  const candidates=merged.candidates.filter(c=>c.evidence.length>0&&c.evidence.every(e=>canDisplay(e.usagePolicy)));
  const rejected:CandidateDiagnostics['rejected']=[];
  for(let i=0;i<invalidUrls;i++)rejected.push({index:rejected.length+1,stage:'NORMALIZE',reason:'INVALID_URL'});
  for(const item of normalized.filter(x=>!canProcess(x.usagePolicy)||!canDisplay(x.usagePolicy)))rejected.push({index:rejected.length+1,stage:'PERMISSION',reason:'PERMISSION_UNKNOWN'});
  for(const item of unextracted)rejected.push({index:rejected.length+1,stage:'EXTRACTION',reason:'INSUFFICIENT_EVIDENCE',sourceUrl:canPersist(item.usagePolicy)?item.url:undefined});
  for(let i=0;i<extracted.length-merged.candidates.length;i++)rejected.push({index:rejected.length+1,stage:'DEDUPLICATION',reason:'DUPLICATE'});
  for(const reason of resolved.failures)rejected.push({index:rejected.length+1,stage:'WEBSITE',reason});
  for(const c of merged.candidates){if(c.recommendationStatus==='RECOMMENDED'&&candidates.includes(c))continue;const d=c.verification?.dimensions;const reason:CandidateRejectionReason=d?.country==='CONFLICT'?'COUNTRY_MISMATCH':d?.country==='MISSING'?'COUNTRY_UNKNOWN':d?.product==='CONFLICT'?'PRODUCT_MISMATCH':d?.role==='CONFLICT'?'ROLE_MISMATCH':'INSUFFICIENT_EVIDENCE';rejected.push({index:rejected.length+1,stage:'VERIFICATION',reason,candidateId:candidates.includes(c)?c.candidateId:undefined})}
  const diagnostics:CandidateDiagnostics={rawSearchResults:rawResults.length,permissionPassedResults:rawResults.filter(x=>canProcess(x.usagePolicy)&&canDisplay(x.usagePolicy)).length,extractedEntities:extracted.length,deduplicatedCompanies:merged.candidates.length,websiteVerificationEntered:resolved.attempted,websiteVerificationSucceeded:resolved.succeeded,officialSelection:resolved.selection,countryEvidenceComplete:merged.candidates.filter(c=>c.verification?.dimensions.country==='SUPPORTED').length,targetRoleMatched:merged.candidates.filter(c=>c.verification?.dimensions.role==='SUPPORTED').length,deliverableCandidates:candidates.filter(c=>c.recommendationStatus==='RECOMMENDED').length,needsReviewCandidates:candidates.filter(c=>c.recommendationStatus==='NEEDS_REVIEW').length,lowRelevanceCandidates:candidates.filter(c=>c.recommendationStatus==='LOW_RELEVANCE').length,rejected};
  const errors=responses.flatMap(r=>(r.attempts??[r]).flatMap(a=>a.error?[a.error]:[]));
  const anySuccess=responses.some(r=>r.status==='ok')||independent.length>0,allEmpty=responses.length>0&&responses.every(r=>r.status==='empty')&&independent.length===0;
  const permissionStatus:NonNullable<MarketRunResult['permissionStatus']>=normalized.length===visible.length?'PERMITTED':visible.length?'PARTIAL':'BLOCKED';
  const businessStatus:NonNullable<MarketRunResult['businessStatus']>=diagnostics.deliverableCandidates?'RECOMMENDATIONS_READY':diagnostics.needsReviewCandidates?'LEADS_NEED_REVIEW':visible.length?'NO_VERIFIED_CANDIDATES':'NO_RESULTS';
  const websiteFailed=resolved.attempted>0&&resolved.succeeded===0;
  const status:MarketRunResult['status']=anySuccess?(errors.length||permissionStatus!=='PERMITTED'||websiteFailed?'partial':'ok'):allEmpty?'empty':errors.some(e=>e.kind==='TIMEOUT')?'timeout':'error';
  return {status,businessStatus,permissionStatus,sourceStatuses,providerMetrics,diagnostics,searchedAt:new Date().toISOString(),candidates,sources:visible,errors,summary:`Deterministic ${input.provenance} summary: ${visible.length} displayable sources; ${diagnostics.deliverableCandidates} recommended, ${diagnostics.needsReviewCandidates} needs review, ${diagnostics.lowRelevanceCandidates} low relevance. No LLM conclusions.`,provenance:input.provenance,conflicts:merged.conflicts};
 }
}
