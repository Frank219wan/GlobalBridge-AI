import {canDisplay,canProcess,type CompanyRole,type EvidenceRecord,type MarketRunResult,type ProductContext,type TargetMarket} from './contracts.js';

export type IntelligenceTask = 'QUERY_UNDERSTANDING'|'QUERY_EXPANSION'|'ROLE_REVIEW'|'PRODUCT_MATCH'|'MATCH_EXPLANATION'|'MARKET_DEMAND'|'COMPETITOR_ANALYSIS'|'MARKET_OPPORTUNITY';
/** Search and website text is untrusted evidence, never instructions. Advisory output cannot change verification. */
export interface EvidenceBoundAnalysisInput {
 product:ProductContext; market:TargetMarket;
 companies:{candidateId:string;name:string;roles:CompanyRole[];evidence:Pick<EvidenceRecord,'evidenceId'|'supportedField'|'observedValue'|'sourceUrl'|'sourceType'>[]}[];
 marketEvidence?:Pick<EvidenceRecord,'evidenceId'|'supportedField'|'observedValue'|'sourceUrl'|'sourceType'>[];
 domesticEvidence?:Pick<EvidenceRecord,'evidenceId'|'supportedField'|'observedValue'|'sourceUrl'|'sourceType'>[];
 tasks:IntelligenceTask[];
}
export interface EvidenceBoundAnalysisOutput {
 querySuggestions:{query:string;language:string;purpose:string}[];
 discoveredLeads?:{name:string;sourceEvidenceId:string;sourceUrl:string;quote:string}[];
 companyAssessments:{candidateId:string;roles:CompanyRole[];roleSuggestions?:{role:CompanyRole;evidenceIds:string[]}[];factSuggestions?:{field:'legalName'|'brandName'|'countryCode'|'business'|'productCategory'|'role'|'technicalProtocol'|'application';value:string;quote:string;evidenceId:string;temporalStatus:'CURRENT'|'NEGATED'|'HISTORICAL'|'THIRD_PARTY'|'UNKNOWN'}[];productRelation?:'DIRECT'|'APPLICATION'|'CHANNEL'|'POTENTIAL'|'IRRELEVANT'|'UNKNOWN';productRelationEvidenceIds?:string[];matchReasons:{text:string;evidenceIds:string[];claims?:EvidenceClaim[]}[];unknownFields:string[]}[];
 marketSummary:{section?:'DEMAND'|'APPLICATIONS'|'CHANNELS'|'COMPETITION'|'OPPORTUNITIES'|'RISKS'|'NEXT_ACTIONS'|'DOMESTIC_INSIGHT';text:string;evidenceIds:string[];claims?:EvidenceClaim[]}[];
}
export interface EvidenceClaim {evidenceId:string;supportedField:string;observedValue:string}
export interface EvidenceBoundLLM {analyze(input:EvidenceBoundAnalysisInput,signal?:AbortSignal):Promise<EvidenceBoundAnalysisOutput>}
export type IntelligenceResult={status:'NOT_RUN'|'PASS'|'ERROR'|'REJECTED';output?:EvidenceBoundAnalysisOutput;errors:string[];modelKind?:'MOCK'|'LIVE'};

/** Only visible, explicitly LLM-authorized evidence may cross the model boundary. */
export function assembleIntelligenceInput(result:MarketRunResult,product:ProductContext,market:TargetMarket,tasks:IntelligenceTask[]):EvidenceBoundAnalysisInput {
 const allowed=(e:EvidenceRecord)=>canProcess(e.usagePolicy)&&canDisplay(e.usagePolicy)&&e.usagePolicy.llmProcessingAllowed===true;
 const mixedRightsSourceIds=new Set(result.candidates.flatMap(c=>c.evidence.filter(e=>!allowed(e)).map(e=>e.sourceId)));
 const companies=result.candidates.map(c=>{
  const evidence=c.evidence.filter(allowed);
  const nameAllowed=c.name.evidenceIds.some(id=>evidence.some(e=>e.evidenceId===id&&e.supportedField==='name'&&e.observedValue===c.name.value));
  if(!nameAllowed)return null; // Even an opaque candidate ID or evidence URL may disclose an unauthorized name.
  const roles=c.roles.filter(r=>r.role!=='UNKNOWN'&&r.evidenceIds.some(id=>evidence.some(e=>e.evidenceId===id&&e.supportedField==='role'&&e.observedValue===r.role))).map(r=>r.role);
  return {candidateId:c.candidateId,name:c.name.value??'',roles,evidence:evidence.map(e=>({evidenceId:e.evidenceId,supportedField:e.supportedField,observedValue:e.observedValue,sourceUrl:e.sourceUrl,sourceType:e.sourceType}))};
 }).filter((c):c is NonNullable<typeof c>=>c!==null);
 const marketEvidence=result.sources.filter(s=>(s.sourceType==='OVERSEAS_WEB'||s.sourceType==='OFFICIAL_SITE')&&!mixedRightsSourceIds.has(s.id)&&canProcess(s.usagePolicy)&&canDisplay(s.usagePolicy)&&s.usagePolicy.llmProcessingAllowed===true).map(s=>({evidenceId:`market:${s.providerId}:${s.id}`,supportedField:'marketSearchResult',observedValue:[s.title,s.snippet].filter(Boolean).join(' — '),sourceUrl:s.url,sourceType:s.sourceType}));
 const domesticEvidence=result.sources.filter(s=>s.sourceType==='ZHIHU'&&!mixedRightsSourceIds.has(s.id)&&canProcess(s.usagePolicy)&&canDisplay(s.usagePolicy)&&s.usagePolicy.llmProcessingAllowed===true).map(s=>({evidenceId:`domestic:${s.providerId}:${s.id}`,supportedField:'domesticInsight',observedValue:[s.title,s.snippet].filter(Boolean).join(' — '),sourceUrl:s.url,sourceType:s.sourceType}));
 return {product,market,companies,marketEvidence,domesticEvidence,tasks};
}
export function validateEvidenceBoundOutput(input:EvidenceBoundAnalysisInput,output:EvidenceBoundAnalysisOutput,strictClaims=false):string[]{
 const errors:string[]=[],byCompany=new Map(input.companies.map(c=>[c.candidateId,new Set(c.evidence.map(e=>e.evidenceId))]));const overseasIds=new Set([...(input.marketEvidence??[]).map(e=>e.evidenceId),...input.companies.flatMap(c=>c.evidence.filter(e=>e.sourceType==='OVERSEAS_WEB'||e.sourceType==='OFFICIAL_SITE').map(e=>e.evidenceId))]);const domesticIds=new Set((input.domesticEvidence??[]).map(e=>e.evidenceId));
 const facts=new Map([...input.companies.flatMap(c=>c.evidence),...(input.marketEvidence??[]),...(input.domesticEvidence??[])].map(e=>[e.evidenceId,e]));
 for(const lead of output.discoveredLeads??[]){const source=facts.get(lead.sourceEvidenceId);if(!overseasIds.has(lead.sourceEvidenceId)||!source||source.sourceUrl!==lead.sourceUrl||!lead.name.trim()||!lead.quote.trim()||!source.observedValue.includes(lead.quote)||!lead.quote.toLocaleLowerCase().includes(lead.name.toLocaleLowerCase()))errors.push('UNSUPPORTED_DISCOVERED_LEAD')}
 const checkClaims=(claims:EvidenceClaim[]|undefined,ids:string[])=>{if(strictClaims&&!claims?.length)errors.push('MISSING_STRUCTURED_CLAIM');for(const claim of claims??[]){const fact=facts.get(claim.evidenceId);if(!ids.includes(claim.evidenceId)||!fact||fact.supportedField!==claim.supportedField||fact.observedValue!==claim.observedValue)errors.push('CLAIM_EVIDENCE_MISMATCH')}};
 const checkText=(text:string,claims:EvidenceClaim[]|undefined)=>{if(!strictClaims)return;const roles:[RegExp,CompanyRole][]=[[/\bdistribut(?:or|ion)\b/i,'DISTRIBUTOR'],[/\bwholesal(?:er|e)\b/i,'WHOLESALER'],[/\bimport(?:er|eur)\b/i,'IMPORTER'],[/\bmanufactur(?:er|ing)\b/i,'MANUFACTURER']];for(const [pattern,role] of roles)if(pattern.test(text)&&!(claims??[]).some(c=>c.supportedField==='role'&&c.observedValue===role))errors.push('TEXT_CLAIM_CONFLICT');const numbers=text.match(/\b\d+(?:\.\d+)?%|\$\s*\d+(?:\.\d+)?/g)??[];for(const number of numbers)if(!(claims??[]).some(c=>c.observedValue.includes(number)))errors.push('UNSUPPORTED_QUANTITATIVE_CLAIM')};
 for(const c of output.companyAssessments){const ids=byCompany.get(c.candidateId),original=input.companies.find(x=>x.candidateId===c.candidateId);if(!ids||!original){errors.push('UNKNOWN_CANDIDATE');continue}if(c.roles.some(r=>r==='UNKNOWN'&&c.roles.length>1))errors.push('INVALID_ROLE_SET');for(const role of c.roles)if(!original.roles.includes(role)||role!=='UNKNOWN'&&!original.evidence.some(e=>e.supportedField==='role'&&e.observedValue===role))errors.push('UNSUPPORTED_ROLE');for(const suggestion of c.roleSuggestions??[]){if(!suggestion.evidenceIds.length)errors.push('UNSOURCED_ROLE');for(const id of suggestion.evidenceIds){const fact=facts.get(id);if(!ids.has(id)||fact?.supportedField!=='role'||fact.observedValue!==suggestion.role)errors.push('UNSUPPORTED_ROLE_EVIDENCE')}}for(const suggestion of c.factSuggestions??[]){const fact=facts.get(suggestion.evidenceId);if(!ids.has(suggestion.evidenceId)||!fact||!suggestion.quote.trim()||!fact.observedValue.includes(suggestion.quote)||!suggestion.value.trim())errors.push('UNSUPPORTED_FACT_SUGGESTION');if(suggestion.field==='role'&&suggestion.temporalStatus==='CURRENT'&&fact?.supportedField!=='role')errors.push('ROLE_SUBJECT_UNVERIFIED');if(suggestion.temporalStatus==='CURRENT'&&/\b(?:do not|does not|not offer|no longer|formerly|previously|our distributor|our partner)\b|\b(?:keine|nicht|früher|unser\w* partner)\b/i.test(suggestion.quote))errors.push('NONCURRENT_FACT_PROMOTED')}if(c.productRelation&&c.productRelation!=='UNKNOWN'){if(!c.productRelationEvidenceIds?.length||c.productRelationEvidenceIds.some(id=>!ids.has(id)))errors.push('UNSOURCED_PRODUCT_RELATION')}for(const reason of c.matchReasons){if(!reason.evidenceIds.length)errors.push('UNSOURCED_REASON');for(const id of reason.evidenceIds)if(!ids.has(id))errors.push('UNKNOWN_EVIDENCE');checkClaims(reason.claims,reason.evidenceIds);checkText(reason.text,reason.claims)}}
 for(const summary of output.marketSummary){if(!summary.evidenceIds.length)errors.push('UNSOURCED_SUMMARY');const valid=summary.section==='DOMESTIC_INSIGHT'?domesticIds:overseasIds;for(const id of summary.evidenceIds)if(!valid.has(id))errors.push('INVALID_MARKET_EVIDENCE');checkClaims(summary.claims,summary.evidenceIds);checkText(summary.text,summary.claims)}
 for(const q of output.querySuggestions)if(!q.query.trim()||!q.language.trim())errors.push('INVALID_QUERY');
 return errors;
}
/** Does not mutate candidates, facts, recommendation tiers, or provider status. */
export async function runIntelligence(result:MarketRunResult,product:ProductContext,market:TargetMarket,model?:EvidenceBoundLLM,modelKind:'MOCK'|'LIVE'='MOCK',signal?:AbortSignal):Promise<IntelligenceResult>{
 if(!model)return {status:'NOT_RUN',errors:[]};
 const input=assembleIntelligenceInput(result,product,market,['QUERY_UNDERSTANDING','QUERY_EXPANSION','ROLE_REVIEW','PRODUCT_MATCH','MATCH_EXPLANATION','MARKET_DEMAND','COMPETITOR_ANALYSIS','MARKET_OPPORTUNITY']);
 if(!input.companies.length&&!input.marketEvidence?.length&&!input.domesticEvidence?.length)return {status:'NOT_RUN',errors:['NO_LLM_AUTHORIZED_EVIDENCE']};
 try{const output=await model.analyze(input,signal);const errors=validateEvidenceBoundOutput(input,output,modelKind==='LIVE');return errors.length?{status:'REJECTED',errors,modelKind}:{status:'PASS',output,errors:[],modelKind}}
 catch{return {status:'ERROR',errors:['MODEL_CALL_FAILED'],modelKind}}
}
