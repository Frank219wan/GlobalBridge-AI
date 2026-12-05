import {canDisplay,canProcess,type CompanyCandidate,type EvidenceRecord,type ProductContext,type TargetMarket,type VerificationResult,type MatchResult,type RecommendationStatus} from './contracts.js';
import {validateEvidence} from './entities.js';
import {normalizedHost} from './normalize.js';

type Category='SMART_HOME_SENSOR'|'INDUSTRIAL_PRESSURE_SENSOR'|'INDUSTRIAL_SENSOR'|'AUTOMOTIVE_SENSOR'|'MEDICAL_SENSOR'|'SOLAR_INVERTER';
type CategoryRelation='MATCH'|'CONFLICT'|'UNKNOWN';
const normalize=(value:string)=>value.normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
/** Only explicit product families are mapped. Generic "sensor" and marketing adjectives carry no category evidence. */
function categoryOf(value:string):Category|undefined {
 const text=normalize(value);
 if(/\b(?:no|not|without|excluding|except|don t|doesn t|do not|does not|formerly|previously)\b|(?:非|不含|排除|不是|不提供)/u.test(text))return undefined;
 const patterns:[Category,RegExp][]=[
  ['SMART_HOME_SENSOR',/智能家居.{0,8}传感器|(?:smart home|home automation|building automation|gebäudeautomation)\s+(?:\w+\s+){0,3}sensors?\b|\bknx\s+(?:(?:temperature|humidity|temp|room)\s+){1,3}sensors?\b|knx.{0,8}(?:温湿度|温度|湿度)传感器/u],
  ['INDUSTRIAL_PRESSURE_SENSOR',/工业.{0,5}压力传感器|\bindustrial pressure sensors?\b/u],
  ['INDUSTRIAL_SENSOR',/工业.{0,5}传感器|\bindustrial sensors?\b/u],
  ['AUTOMOTIVE_SENSOR',/汽车.{0,5}传感器|车载.{0,5}传感器|\bautomotive sensors?\b/u],
  ['MEDICAL_SENSOR',/医疗.{0,5}传感器|医用.{0,5}传感器|\bmedical sensors?\b/u],
  ['SOLAR_INVERTER',/太阳能.{0,5}逆变器|光伏.{0,5}逆变器|\bsolar inverters?\b/u]
 ];
 const matches=patterns.filter(([,pattern])=>pattern.test(text));
 return matches.length===1?matches[0]![0]:undefined;
}
/** Canonical label may only be emitted from observed source text, never copied from the requested product. */
export function evidencedCategory(value:string):string|undefined {
 const category=categoryOf(value);
 return category==='SMART_HOME_SENSOR'?'Smart Home Sensor':category==='INDUSTRIAL_PRESSURE_SENSOR'?'Industrial Pressure Sensor':category==='INDUSTRIAL_SENSOR'?'Industrial Sensor':category==='AUTOMOTIVE_SENSOR'?'Automotive Sensor':category==='MEDICAL_SENSOR'?'Medical Sensor':category==='SOLAR_INVERTER'?'Solar Inverter':undefined;
}
export function categoryRelation(candidate:string,product:ProductContext):CategoryRelation {
 const target=product.category?categoryOf(product.category):categoryOf(product.name)??product.uses?.map(categoryOf).find(Boolean);
 const observed=categoryOf(candidate);
 if(!target||!observed)return 'UNKNOWN';
 return target===observed||target==='INDUSTRIAL_SENSOR'&&observed==='INDUSTRIAL_PRESSURE_SENSOR'||target==='INDUSTRIAL_PRESSURE_SENSOR'&&observed==='INDUSTRIAL_SENSOR'?'MATCH':'CONFLICT';
}
export function categoryMatches(candidate:string,product:ProductContext):boolean{return categoryRelation(candidate,product)==='MATCH'}
function productRelation(categories:string[],product:ProductContext):CategoryRelation {
 const relations=categories.map(value=>categoryRelation(value,product));
 if(relations.includes('MATCH')&&relations.includes('CONFLICT'))return 'UNKNOWN';
 if(relations.includes('MATCH'))return 'MATCH';
 if(relations.includes('UNKNOWN'))return 'UNKNOWN';
 return relations.length?'CONFLICT':'UNKNOWN';
}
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
   product:supported('productCategories')&&c.productCategories.value?.length?({MATCH:'SUPPORTED',CONFLICT:'CONFLICT',UNKNOWN:'MISSING'} as const)[productRelation(c.productCategories.value,p)]:'MISSING',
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
 if(c.productCategories.status==='SUPPORTED'&&productRelation(c.productCategories.value??[],p)==='MATCH'&&fieldTrusted(c,'productCategories',c.productCategories.evidenceIds))add(w.product,'Product category aligns',c.productCategories.evidenceIds);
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
