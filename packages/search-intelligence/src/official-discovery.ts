import {safeFetchPublicPage,type SafePage} from './security.js';
import {normalizedDomain,normalizedHost} from './normalize.js';
import {officialPageResult} from './official-site.js';
import {unknownPolicy,type CandidateRejectionReason,type OfficialSelectionDiagnostics,type ProductContext,type SearchResult,type SourceUsagePolicy,type TargetMarket} from './contracts.js';

const excluded=new Set(['knx.org','wlw.de','lieferanten.de','tavily.com','revenuebase.ai']);
const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
const clean=(html:string)=>html.replace(/<script\b[\s\S]*?<\/script>/gi,' ').replace(/<style\b[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/\s+/g,' ').trim();
const terminalAccessFailure=(message:string)=>/ROBOTS_DISALLOWED|CROSS_HOST_REDIRECT|ACCESS_STATUS_|Access conditions not approved|Response too large|Unsafe URL|Unsafe hostname|Unsafe DNS result|Unsupported content encoding|Content decode failed|Per-host rate limit|REQUEST_BUDGET_EXCEEDED/i.test(message);
export function legalNameFromImprint(html:string):string|undefined {
 const stripped=html.replace(/<script\b[\s\S]*?<\/script>/gi,' ').replace(/<style\b[\s\S]*?<\/style>/gi,' ');
 const lines=stripped.replace(/<[^>]+>/g,'\n').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const pattern=/([\p{L}0-9][\p{L}0-9&.\- ]{2,70}?\s+(?:GmbH\s*&\s*Co\.?\s*KG|GmbH|AG|UG\s*\(haftungsbeschränkt\)|e\.K\.|Sdn\.?\s*Bhd\.?|Pty\.?\s*Ltd\.?|Pte\.?\s*Ltd\.?|Ltd\.?|Limited|LLC|Inc\.?|B\.V\.|SARL|SAS))/u;
 const hits=lines.map(line=>pattern.exec(line)?.[1]?.replace(/^(?:Impressum|Imprint)\s+/i,'').replace(/\s+/g,' ').trim()).filter((x):x is string=>Boolean(x));
 return hits.find(x=>!/(Registergericht|Verwaltungs|Geschäftsführer|Storming)/i.test(x));
}
function links(html:string,base:string):string[]{const out:string[]=[];for(const m of html.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
  if(!/impressum|imprint/i.test(m[1]!+' '+clean(m[2]!)))continue;
  try{const u=new URL(m[1]!,base);if(normalizedDomain(u.toString())===normalizedDomain(base)&&u.protocol==='https:')out.push(u.toString())}catch{}
 }return [...new Set(out)];}
export function robotsAllows(body:string,path:string,userAgent='GlobalBridgeAI-Verification'):boolean{
 type Rule={allow:boolean;pattern:string};type Group={agents:string[];rules:Rule[]};
 const groups:Group[]= [];let current:Group={agents:[],rules:[]};
 const flush=()=>{if(current.agents.length||current.rules.length)groups.push(current);current={agents:[],rules:[]}};
 for(const raw of body.split(/\r?\n/)){const line=raw.split('#')[0]!.trim();const colon=line.indexOf(':');if(colon<0)continue;const key=line.slice(0,colon).trim().toLowerCase(),value=line.slice(colon+1).trim();
  if(key==='user-agent'){if(current.rules.length)flush();current.agents.push(value.toLowerCase());continue}
  if((key==='allow'||key==='disallow')&&value){if(!current.agents.length)current.agents.push('*');current.rules.push({allow:key==='allow',pattern:value})}
 }
 flush();const ua=userAgent.toLowerCase();const scored=groups.map(g=>({group:g,score:Math.max(-1,...g.agents.map(a=>a==='*'?0:ua.startsWith(a)?a.length:-1))}));const best=Math.max(-1,...scored.map(x=>x.score));if(best<0)return true;
 const rules=scored.filter(x=>x.score===best).flatMap(x=>x.group.rules);let winner:{allow:boolean;specificity:number}|undefined;
 for(const rule of rules){if(!rule.pattern.startsWith('/'))return false;const anchored=rule.pattern.endsWith('$'),bodyPattern=anchored?rule.pattern.slice(0,-1):rule.pattern;const escaped=bodyPattern.replace(/[.+?^${}()|[\]\\]/g,'\\$&').replace(/\*/g,'.*')+(anchored?'$':'');if(!new RegExp('^'+escaped).test(path))continue;const specificity=rule.pattern.replace(/[\*$]/g,'').length;if(!winner||specificity>winner.specificity||specificity===winner.specificity&&rule.allow)winner={allow:rule.allow,specificity}}
 return winner?.allow??true;
}
export interface OfficialDiscoveryResult {sources:SearchResult[];attempted:number;succeeded:number;failures:CandidateRejectionReason[];selection:OfficialSelectionDiagnostics;outcomes:{searchRank:number;host:string;searchUrl:string;status:string;stage?:'ROBOTS'|'SEARCH_PAGE'|'IMPRINT'|'EVIDENCE';httpStatus?:number;officialUrls:string[]}[]}
export function planOfficialSites(results:SearchResult[],maxSites=4,product?:ProductContext,market?:TargetMarket):{selected:{result:SearchResult;host:string;alternates?:SearchResult[]}[];selection:OfficialSelectionDiagnostics}{
 const selected:{result:SearchResult;host:string;alternates?:SearchResult[]}[]=[];const seen=new Set<string>();
 const selection:OfficialSelectionDiagnostics={inputResults:results.length,invalidOrNonHttpsUrl:0,excludedDomain:0,relevanceFiltered:0,duplicateDomain:0,eligibleDomains:0,budgetTruncated:0,selectedSites:0};
 const terms=[product?.name,product?.category,...(product?.uses??[]),...(product?.features??[])].filter((x):x is string=>Boolean(x?.trim())).flatMap(x=>x.toLocaleLowerCase().match(/[\p{L}\p{N}]{4,}/gu)??[]).filter(x=>!['home','smart','equipment','product'].includes(x));
 const relevant=(value:string)=>product?terms.some(x=>value.toLocaleLowerCase().includes(x))||/distribut|großhandel|wholesal|fachhandel|importer|importeur|supplier|b2b/i.test(value):/(sensor|knx|smart.?home|automation|gebäude|distribut|großhandel|wholesal|fachhandel|building|monitoring|iot)/i.test(value);
 for(const result of results){try{const u=new URL(result.url);if(u.protocol!=='https:'){selection.invalidOrNonHttpsUrl++;continue}const domain=normalizedDomain(result.url),host=normalizedHost(result.url),cue=result.title+' '+u.pathname+' '+(result.snippet??'').slice(0,500);if(excluded.has(domain)){selection.excludedDomain++;continue}if(!relevant(cue)&&!/^\/(?:en\/?)?$/.test(u.pathname)){selection.relevanceFiltered++;continue}selected.push({result,host})}catch{selection.invalidOrNonHttpsUrl++}}
 const priority=(r:SearchResult)=>{const url=new URL(r.url),path=url.pathname,value=r.title+' '+path+' '+(r.snippet??'').slice(0,500);const countryTld=market?.countryCode?.toLowerCase();return Number(Boolean(countryTld&&url.hostname.endsWith('.'+countryTld)))*2+Number(/distribut|großhandel|wholesal|fachhandel|importer|importeur/i.test(value))*3+Number(relevant(value))+Number(/^\/(?:en\/?)?$/.test(path))-Number(/manufacturer/i.test(value))-Number(path.startsWith('/shop/'))*2-Number(/knowledge-base|best-|top-|find-channel-partner|our-distributors|ecosystem/i.test(path))*3};
 selected.sort((a,b)=>priority(b.result)-priority(a.result));const ranked=[...selected];const unique=selected.filter(x=>{const domain=normalizedDomain(x.result.url);if(seen.has(domain)){selection.duplicateDomain++;return false}seen.add(domain);return true});for(const x of unique)x.alternates=ranked.filter(y=>y!==x&&y.host===x.host).slice(0,2).map(y=>y.result);selection.eligibleDomains=unique.length;selection.selectedSites=Math.min(unique.length,Math.max(0,maxSites));selection.budgetTruncated=unique.length-selection.selectedSites;return {selected:unique.slice(0,selection.selectedSites),selection};
}
export interface OfficialFetchLimits {maxTransferBytes:number;maxDecodedBytes:number}
export const LOCAL_EXPERIMENT_FETCH_LIMITS:OfficialFetchLimits={maxTransferBytes:2*1024*1024,maxDecodedBytes:4*1024*1024};
export async function resolveOfficialSites(results:SearchResult[],signal:AbortSignal,maxSites=4,report?:(partial:OfficialDiscoveryResult)=>void,sitePolicy:SourceUsagePolicy|((origin:string)=>SourceUsagePolicy)=()=>unknownPolicy('LIVE'),fetchDependencies:Pick<NonNullable<Parameters<typeof safeFetchPublicPage>[1]>,'resolve'|'transport'|'onObservation'>={},localExperimentLimits?:OfficialFetchLimits,contextProduct?:ProductContext,market?:TargetMarket):Promise<OfficialDiscoveryResult>{
 const {selected,selection}=planOfficialSites(results,maxSites,contextProduct,market);
 const fetchPage=(url:string,options:NonNullable<Parameters<typeof safeFetchPublicPage>[1]>)=>safeFetchPublicPage(url,{...fetchDependencies,...options});
 const productLimits=localExperimentLimits??{maxBytes:700000};
 const imprintLimits=localExperimentLimits??{maxBytes:500000};
 const sources:SearchResult[]=[],failures:CandidateRejectionReason[]=[],outcomes:OfficialDiscoveryResult['outcomes']=[];let succeeded=0;
 await Promise.all(selected.map(async({result,host,alternates},i)=>{
  if(signal.aborted)return;const used:string[]=[],siteSources:SearchResult[]=[];let stage:NonNullable<OfficialDiscoveryResult['outcomes'][number]['stage']>='ROBOTS';
  try{
   const origin=new URL(result.url).origin,robots=await fetchPage(origin+'/robots.txt',{timeoutMs:6000,maxBytes:120000,signal,accessAllowed:async u=>normalizedHost(u.toString())===host});
   if(robots.status!==200&&robots.status!==404)throw Error(`ROBOTS_STATUS_${robots.status}`);
   const permitted=async(u:URL)=>{if(normalizedHost(u.toString())!==host)throw Error('CROSS_HOST_REDIRECT');if(robots.status===200&&!robotsAllows(robots.body,u.pathname+u.search))throw Error('ROBOTS_DISALLOWED');return true};
   stage='SEARCH_PAGE';let product:SafePage|undefined,lastError:unknown;
   const home=new URL(new URL(result.url).pathname.startsWith('/en/')?'/en/':'/',origin).toString();const pageUrls=[result.url,...(alternates??[]).map(x=>x.url),home].filter((url,index,array)=>array.indexOf(url)===index).slice(0,3);
   for(const pageUrl of pageUrls){
    try{await wait(1100);const page=await fetchPage(pageUrl,{timeoutMs:8000,...productLimits,signal,accessAllowed:permitted});if(page.status===401||page.status===403)throw Error(`ACCESS_STATUS_${page.status}`);if(page.status!==200)throw Error(`HTTP_STATUS_${page.status}`);if(!page.body.trim())throw Error('HTML_BODY_EMPTY');product=page;used.push(page.url);break}catch(e){lastError=e;const message=e instanceof Error?e.message:String(e);if(terminalAccessFailure(message))break}
   }
   if(!product)throw lastError??Error('INSUFFICIENT_EVIDENCE');
   stage='IMPRINT';const possible=[...links(product.body,product.url),new URL('/impressum/',origin).toString(),new URL('/en/imprint/',origin).toString()];
   let imprint:SafePage|undefined;
   for(const url of [...new Set(possible)].slice(0,3)){try{await wait(1100);const p=await fetchPage(url,{timeoutMs:8000,...imprintLimits,signal,accessAllowed:permitted});if(p.status===401||p.status===403)throw Error(`ACCESS_STATUS_${p.status}`);if(p.status===200&&legalNameFromImprint(p.body)){imprint=p;used.push(p.url);break}}catch(e){const message=e instanceof Error?e.message:String(e);if(terminalAccessFailure(message))throw e}}
   if(!imprint)throw Error('IMPRINT_NOT_FOUND');
   stage='EVIDENCE';const name=legalNameFromImprint(imprint.body)!;const target={name,website:origin+'/',verifiedIdentityUrl:imprint.url};const policy=typeof sitePolicy==='function'?sitePolicy(origin):sitePolicy;
   for(const [page,kind] of [[imprint,'IMPRESSUM'],[product,'PRODUCT']] as const){const item=officialPageResult(page,target,kind,policy,contextProduct,market);if(item)siteSources.push(item)}
   let optionalAccessStopped=false;
   for(const alternate of alternates??[]){try{await wait(1100);const extra=await fetchPage(alternate.url,{timeoutMs:6000,...productLimits,signal,accessAllowed:permitted});const item=officialPageResult(extra,target,'PRODUCT',policy,contextProduct,market);if(item?.metadata?.productCategory){siteSources.push(item);used.push(extra.url)}}catch(e){if(terminalAccessFailure(e instanceof Error?e.message:String(e))){optionalAccessStopped=true;break}}}
   let about=officialPageResult(product,target,'ABOUT',policy,contextProduct,market);
   if(!optionalAccessStopped&&!about?.metadata?.roles){try{const homePath=new URL(result.url).pathname.startsWith('/en/')?'/en/':'/';await wait(1100);const home=await fetchPage(new URL(homePath,origin).toString(),{timeoutMs:8000,...productLimits,signal,accessAllowed:permitted});const fallback=officialPageResult(home,target,'ABOUT',policy,contextProduct,market);if(fallback?.metadata?.roles){about=fallback;used.push(home.url)}}catch(e){if(terminalAccessFailure(e instanceof Error?e.message:String(e)))optionalAccessStopped=true}}
   if(about)siteSources.push(about);
   sources.push(...siteSources);
   if(siteSources.some(x=>x.metadata?.legalName===name)){succeeded++;outcomes.push({searchRank:i+1,host,searchUrl:result.url,status:'OFFICIAL_EVIDENCE',stage,officialUrls:used})}
   else{failures.push('INSUFFICIENT_EVIDENCE');outcomes.push({searchRank:i+1,host,searchUrl:result.url,status:'INSUFFICIENT_EVIDENCE',stage,officialUrls:used})}
  }catch(e){const message=e instanceof Error?e.message:String(e);const reason:CandidateRejectionReason=/REQUEST_BUDGET_EXCEEDED/i.test(message)?'BUDGET_TRUNCATED':/ROBOTS_STATUS_|ROBOTS_UNKNOWN/i.test(message)?'ROBOTS_UNAVAILABLE':/ROBOTS_DISALLOWED/i.test(message)?'ROBOTS_DISALLOWED':/ACCESS_STATUS_|Access conditions not approved/i.test(message)?'ACCESS_RESTRICTED':/CROSS_HOST_REDIRECT|Redirect limit|HTTPS downgrade/i.test(message)?'REDIRECT_ERROR':/too large/i.test(message)?'RESPONSE_TOO_LARGE':/Unsupported content encoding/i.test(message)?'CONTENT_ENCODING_UNSUPPORTED':/Content decode failed/i.test(message)?'CONTENT_DECODE_ERROR':/Unsupported content type/i.test(message)?'UNSUPPORTED_CONTENT_TYPE':/HTML_BODY_EMPTY/i.test(message)?'HTML_BODY_EMPTY':/IMPRINT_NOT_FOUND/i.test(message)?'IMPRINT_NOT_FOUND':/timeout|aborted/i.test(message)?'WEBSITE_TIMEOUT':/HTTP_STATUS_/i.test(message)?'WEBSITE_HTTP':/ENOTFOUND|EAI_AGAIN|EPROTO|CERT_|TLS|Unsafe DNS result/i.test(message)?'DNS_TLS_ERROR':'INSUFFICIENT_EVIDENCE';const statusMatch=/(?:ROBOTS|HTTP|ACCESS)_STATUS_(\d{3})/.exec(message);failures.push(reason);outcomes.push({searchRank:i+1,host,searchUrl:result.url,status:reason,stage,httpStatus:statusMatch?Number(statusMatch[1]):undefined,officialUrls:used})}
  report?.({sources:[...sources],attempted:selected.length,succeeded,failures:[...failures],selection,outcomes:[...outcomes]});
 }));
 return {sources,attempted:selected.length,succeeded,failures,selection,outcomes};
}
