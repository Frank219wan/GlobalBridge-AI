import {canDisplay,canProcess,type CompanyCandidate,type EvidenceRecord,type ProductContext,type TargetMarket,type VerificationResult,type MatchResult,type RecommendationStatus} from './contracts.js';
import {validateEvidence} from './entities.js';
import {normalizedHost} from './normalize.js';

export function categoryMatches(candidate:string,product:ProductContext):boolean {const norm=(v:string)=>v.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();const observed=norm(candidate);return observed===norm(product.name)||Boolean(product.category&&observed===norm(product.category))}
const trusted=(e:EvidenceRecord)=>canProcess(e.usagePolicy)&&canDisplay(e.usagePolicy)&&(e.verificationMethod==='MOCK_FIXTURE'||e.sourceType==='OFFICIAL_SITE'&&e.acquisitionMethod==='DIRECT_OFFICIAL_WEBSITE');
function belongsToCandidate(c:CompanyCandidate,e:EvidenceRecord):boolean {if(e.verificationMethod==='MOCK_FIXTURE')return true;try{return Boolean(c.website.value&&normalizedHost(e.sourceUrl)===normalizedHost(c.website.value))}catch{return false}}
function fieldTrusted(c:CompanyCandidate,field:string,ids:string[]):boolean{return ids.some(id=>c.evidence.some(e=>e.evidenceId===id&&e.supportedField===field&&trusted(e)&&belongsToCandidate(c,e)))}
export interface CompanyVerifier {verify(candidate:CompanyCandidate,product:ProductContext,market:TargetMarket):VerificationResult}
export class RuleCompanyVerifier implements CompanyVerifier {
 verify(c:CompanyCandidate,p:ProductContext,m:TargetMarket):VerificationResult{
  const valid=validateEvidence(c).length===0;
  const supported=(field:'legalName'|'website'|'countryCode'|'productCategories')=>c[field].status==='SUPPORTED'&&fieldTrusted(c,field,c[field].evidenceIds);
  const official=c.evidence.some(e=>e.sourceType==='OFFICIAL_SITE'&&trusted(e)&&e.supportedField==='legalName'&&belongsToCandidate(c,e));
  const countryValues=new Set(c.evidence.filter(e=>e.supportedField==='countryCode'&&canProcess(e.usagePolicy)).map(e=>e.observedValue));
  const countryConflict=countryValues.size>1||countryValues.size===1&&c.countryCode.value!==[...countryValues][0];
  const countryKnown=supported('countryCode')&&Boolean(c.countryCode.value);
  const roleTrusted=(role:string,ids:string[])=>ids.some(id=>c.evidence.some(e=>e.evidenceId===id&&e.supportedField==='role'&&e.observedValue===role&&trusted(e)&&belongsToCandidate(c,e)));
  const roleKnown=c.roles.some(r=>r.role!=='UNKNOWN'&&roleTrusted(r.role,r.evidenceIds));
  const dimensions:VerificationResult['dimensions']={
   identity:supported('legalName')&&official?'SUPPORTED':'MISSING',
   website:supported('website')&&official?'SUPPORTED':'MISSING',
   country:countryConflict||countryKnown&&c.countryCode.value!==m.countryCode?'CONFLICT':countryKnown?'SUPPORTED':'MISSING',
   product:supported('productCategories')&&c.productCategories.value?.length?c.productCategories.value.some(x=>categoryMatches(x,p))?'SUPPORTED':'CONFLICT':'MISSING',
   role:c.roles.some(r=>p.targetRoles.includes(r.role)&&roleTrusted(r.role,r.evidenceIds))?'SUPPORTED':roleKnown?'CONFLICT':'MISSING',
   traceability:valid&&c.evidence.some(trusted)?'SUPPORTED':'MISSING',
   reason:valid&&roleKnown?'SUPPORTED':'MISSING'
  };
  const missingFields=Object.entries(dimensions).filter(([,v])=>v!=='SUPPORTED').map(([k])=>k);
  const status=dimensions.country==='CONFLICT'?'REJECTED':valid&&missingFields.length===0?'VERIFIED':valid&&missingFields.length<7?'PARTIALLY_VERIFIED':'UNVERIFIED';
  return {status,dimensions,evidenceIds:c.evidence.map(e=>e.evidenceId),missingFields,reasons:[...(!valid?['Invalid evidence reference']:[]),...(countryConflict?['Conflicting country evidence']:[]),...(countryKnown&&c.countryCode.value!==m.countryCode?['Outside target country']:[])]};
 }
}
export function recommendationFor(c:CompanyCandidate):RecommendationStatus {const d=c.verification?.dimensions;if(c.verification?.status==='VERIFIED'&&c.match?.matchReasons.length)return 'RECOMMENDED';if(c.verification?.reasons.includes('Conflicting country evidence'))return 'NEEDS_REVIEW';if(d&&(['country','product','role'] as const).some(key=>d[key]==='CONFLICT'))return 'LOW_RELEVANCE';return 'NEEDS_REVIEW'}
export interface MatchWeights {product:number;role:number;country:number;evidence:number;competitionRisk:number}
export const defaultWeights:MatchWeights={product:35,role:30,country:20,evidence:15,competitionRisk:20};
export function matchCompany(c:CompanyCandidate,p:ProductContext,m:TargetMarket,w:MatchWeights=defaultWeights):MatchResult{
 let score=0;const reasons:string[]=[];const ids:string[]=[];const add=(points:number,reason:string,evidenceIds:string[])=>{if(evidenceIds.length){score+=points;reasons.push(reason);ids.push(...evidenceIds)}};
 if(c.productCategories.status==='SUPPORTED'&&c.productCategories.value?.some(x=>categoryMatches(x,p))&&fieldTrusted(c,'productCategories',c.productCategories.evidenceIds))add(w.product,'Product category aligns',c.productCategories.evidenceIds);
 for(const r of c.roles)if(p.targetRoles.includes(r.role)&&fieldTrusted(c,'role',r.evidenceIds)){add(w.role,'Target commercial role is evidenced',r.evidenceIds);break}
 if(c.countryCode.value===m.countryCode&&c.countryCode.status==='SUPPORTED'&&fieldTrusted(c,'countryCode',c.countryCode.evidenceIds))add(w.country,'Target country is evidenced',c.countryCode.evidenceIds);
 if(c.verification?.status==='VERIFIED')add(w.evidence,'Core evidence is complete',c.verification.evidenceIds);
 const riskFlags:string[]=[];const missingFields=[...(c.verification?.missingFields??[])];
 if(p.protocols?.length){if(c.technicalProtocols?.status==='SUPPORTED'&&c.technicalProtocols.value?.length){const overlap=c.technicalProtocols.value.filter(x=>p.protocols!.some(y=>y.toLowerCase()===x.toLowerCase()));if(overlap.length)add(0,`Technical protocol ${overlap.join(', ')} aligns`,c.technicalProtocols.evidenceIds);else{score-=20;riskFlags.push('No evidenced protocol compatibility')}}else missingFields.push('technicalProtocols')}
 if(c.verification?.dimensions.country==='CONFLICT'){score=0;riskFlags.push('Conflicting country evidence')}
 if(c.competition.value==='DIRECT_COMPETITOR'){score-=w.competitionRisk;riskFlags.push('Direct competitor evidence')}
 if(c.roles.some(r=>r.role==='MANUFACTURER'))riskFlags.push('Manufacturer role requires competition review');
 return {matchScore:Math.max(0,Math.min(100,score)),matchReasons:reasons,riskFlags,evidenceIds:[...new Set(ids)],missingFields,meaning:'RANKING_SUGGESTION_ONLY'};
}
