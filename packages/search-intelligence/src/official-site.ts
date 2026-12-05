import {cleanUrl,normalizedHost} from './normalize.js';
import type {SafePage} from './security.js';
import type {CompanyRole,ProductContext,SearchResult,SourceUsagePolicy,TargetMarket} from './contracts.js';
import {categoryRelation,evidencedCategory} from './verify.js';

export interface OfficialSiteTarget {name:string;website:string;verifiedIdentityUrl?:string;brandAliases?:{name:string;evidenceUrl:string}[]}
export type OfficialPageKind='IMPRESSUM'|'PRODUCT'|'ABOUT';
function plain(html:string):string{return html.replace(/<script\b[\s\S]*?<\/script>/gi,' ').replace(/<style\b[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/gi,' ').replace(/&amp;/gi,'&').replace(/\s+/g,' ').trim()}
function primary(html:string):string{const main=/<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html)?.[1]??html.replace(/<(?:nav|header|footer)\b[^>]*>[\s\S]*?<\/(?:nav|header|footer)>/gi,' ');return plain(main)}
const norm=(text:string)=>text.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').replace(/\s+/g,' ').trim();
const escapeRegex=(value:string)=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function countryFromImprint(text:string,market?:TargetMarket):string|undefined{
 const code=market?.countryCode??'DE';
 const names=new Set<string>([new Intl.DisplayNames(['en'],{type:'region'}).of(code)??'']);
 for(const language of market?.languages??[])try{names.add(new Intl.DisplayNames([language],{type:'region'}).of(code)??'')}catch{}
 if(code==='DE')names.add('Deutschland');
 if([...names].some(name=>name.length>3&&new RegExp(`(^|[^\\p{L}])${escapeRegex(name)}($|[^\\p{L}])`,'iu').test(text)))return code;
 return undefined;
}
function productSentence(body:string,product?:ProductContext):string|undefined{
 const requested=[product?.name,product?.category].filter((x):x is string=>Boolean(x?.trim()));
 const sentences=body.split(/[.!?。]+/).map(x=>x.trim()).filter(Boolean);
 const excluded=(sentence:string)=>/\b(?:do not|don't|does not|no longer|not offered|not offer|without|formerly|previously|used to)\b|\b(?:nicht|keine|kein|früher)\b/i.test(sentence)||/\b(?:partner|third.party|another company|supplier)\b.{0,45}\b(?:offers?|sells?|manufactures?)\b/i.test(sentence);
 for(const sentence of sentences){
  if(excluded(sentence))continue;
  const normalized=norm(sentence);
  if(requested.some(term=>{const phrase=norm(term);return Boolean(phrase)&&(normalized.includes(phrase)||normalized.includes(phrase+'s'))}))return sentence;
  if(product&&categoryRelation(sentence,product)==='MATCH')return sentence;
  if(!product&&evidencedCategory(sentence))return sentence;
  if(product&&/smart.?home.*sensor|sensor.*smart.?home/i.test(product.name+' '+(product.category??''))&&/\bknx\b.{0,50}\bsensors?\b|\bsensors?\b.{0,50}\bknx\b/i.test(sentence))return sentence;
  if(!product&&/\bsensors?\b|\bsensoren\b/i.test(sentence))return sentence;
 }
 return sentences.find(sentence=>!excluded(sentence)&&Boolean(evidencedCategory(sentence)));
}
function observedProductSentence(body:string):string|undefined{return body.split(/[.!?。]+/).map(x=>x.trim()).find(sentence=>!/\b(?:do not|don't|does not|no longer|not offer|without|formerly|previously|used to)\b|\b(?:nicht|keine|kein|früher)\b/i.test(sentence)&&/\bsmart\s+sensors?\b|\bsensors?\s+intelligents?\b/i.test(sentence))}
function ownRoles(body:string,name:string):CompanyRole[]{
 const roles=new Set<CompanyRole>();
 for(const sentence of body.split(/[.!?。]+/).map(x=>x.trim()).filter(Boolean)){
  if(/^(?:contact|ask|find|reach|buy from)\b/i.test(sentence)||/\b(?:our|unsere[nr]?)\s+(?:authorised|authorized|autorisierter)?\s*(?:distributor|vertriebspartner|systemintegrator)/i.test(sentence))continue;
  const self=new RegExp(`(?:^|\\b)(?:we|wir|as a|als|${escapeRegex(name)})\\b`,'iu').test(sentence);
  if(!self)continue;
  if(/\b(?:we manufacture|our manufacturing|wir fertigen|manufactures?|herstellen)\b/i.test(sentence))roles.add('MANUFACTURER');
  if(/\b(?:act as|are|is|as an?|als)\s+(?:an?\s+)?(?:authorised\s+|authorized\s+|autorisierter\s+|value[\s-]*added\s+)?distributor\b|\bwe distribute\b|\bvertriebspartner\b/i.test(sentence))roles.add('DISTRIBUTOR');
  if(/\b(?:we wholesale|wholesal(?:er|e)|großhändler|elektrogroßhandel)\b/i.test(sentence))roles.add('WHOLESALER');
  if(/\b(?:we import|importer|importeur)\b/i.test(sentence))roles.add('IMPORTER');
  if(/\b(?:we integrate|system integrator|systemintegrator|systemintegration)\b/i.test(sentence))roles.add('SYSTEM_INTEGRATOR');
 }
 return [...roles].sort((a,b)=>['DISTRIBUTOR','WHOLESALER','IMPORTER','RETAILER','SYSTEM_INTEGRATOR','MANUFACTURER'].indexOf(a)-['DISTRIBUTOR','WHOLESALER','IMPORTER','RETAILER','SYSTEM_INTEGRATOR','MANUFACTURER'].indexOf(b));
}
export function officialPageResult(page:SafePage,target:OfficialSiteTarget,kind:OfficialPageKind,policy:SourceUsagePolicy,product?:ProductContext,market?:TargetMarket):SearchResult|null {
 if(page.status!==200||normalizedHost(page.url)!==normalizedHost(target.website))return null;
 const text=plain(page.body),body=primary(page.body),lower=text.toLocaleLowerCase(),name=target.name.toLocaleLowerCase();
 const alias=target.brandAliases?.find(a=>{try{return normalizedHost(a.evidenceUrl)===normalizedHost(page.url)&&lower.includes(a.name.toLocaleLowerCase())}catch{return false}});
 const linked=Boolean(target.verifiedIdentityUrl&&normalizedHost(target.verifiedIdentityUrl)===normalizedHost(page.url));
 if(!lower.includes(name)&&!alias&&!linked)return null;
 if(linked&&!lower.includes(name)&&!alias){const legalNames=[...text.matchAll(/\b[A-ZÄÖÜ][\p{L}&. -]{2,60}\s+(?:GmbH|AG|Ltd\.?|Inc\.?|LLC)\b/gu)].map(x=>x[0].trim());if(legalNames.some(x=>norm(x)!==norm(target.name)))return null}
 const metadata:Record<string,unknown>={entityType:'COMPANY',companyName:target.name,website:target.website,pageKind:kind};
 if(kind==='IMPRESSUM'&&lower.includes(name))metadata.legalName=target.name;
 if(linked)metadata.identityLinkedBy=target.verifiedIdentityUrl;
 if(alias)metadata.brandAliasEvidenceUrl=alias.evidenceUrl;
 if(kind==='IMPRESSUM'){const code=countryFromImprint(text,market);if(code)metadata.countryCode=code}
 if(kind==='PRODUCT'){
  const sentence=productSentence(body,product);
  const observed=sentence??observedProductSentence(body);
  if(observed){metadata.rawProductFact=observed.slice(0,300);metadata.business=observed.slice(0,300);const category=evidencedCategory(observed);if(category)metadata.productCategory=category;else metadata.observedProductLabel=/\bsmart sensors?\b/i.test(observed)?'Smart Sensor':'Unclassified Product';const protocols=['KNX','LoRaWAN','Bluetooth','Matter'].filter(x=>new RegExp(`\\b${x}\\b`,'i').test(observed));if(protocols.length)metadata.technicalProtocols=protocols}
 }
 if(kind==='ABOUT'){const roles=ownRoles(body,target.name);if(roles.length)metadata.roles=roles}
 return {id:`official:${cleanUrl(page.url)}:${kind}`,title:`${target.name} ${kind}`,url:page.url,sourceType:'OFFICIAL_SITE',providerId:'official-site',originalRank:1,retrievedAt:page.retrievedAt,provenance:'LIVE',usagePolicy:policy,metadata};
}
