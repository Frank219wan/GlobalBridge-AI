import type {MarketRunInput,MarketRunResult} from './contracts.js';
import type {EvidenceBoundLLM,IntelligenceResult,EvidenceBoundAnalysisOutput} from './llm-contract.js';
import {runIntelligence} from './llm-contract.js';
import {SearchIntelligenceService} from './service.js';

export interface IntelligenceRunResult {search:MarketRunResult;queryPlanning:{status:'NOT_RUN'|'PASS'|'REJECTED'|'ERROR';queriesUsed:number;errors:string[]};intelligence:IntelligenceResult;advisoryLeads:({status:'NEEDS_REVIEW'}&NonNullable<EvidenceBoundAnalysisOutput['discoveredLeads']>[number])[];marketIntelligence:{status:'NOT_RUN'|'MOCK_PASS'|'LIVE_PASS';sections:EvidenceBoundAnalysisOutput['marketSummary']};customerIntelligence:{status:'NOT_RUN'|'MOCK_PASS'|'LIVE_PASS';assessments:EvidenceBoundAnalysisOutput['companyAssessments']}}
/** Additive business entry: model suggestions never modify rule verification or recommendation tiers. */
export class IntelligenceSearchService {
 constructor(private readonly search:SearchIntelligenceService,private readonly model?:EvidenceBoundLLM,private readonly modelKind:'MOCK'|'LIVE'='MOCK'){}
 async run(input:MarketRunInput,options:{maxModelCalls?:number}={}):Promise<IntelligenceRunResult>{
  const started=Date.now(),deadline=Math.max(1,input.deadlineMs??25_000),overall=new AbortController(),relay=()=>overall.abort();
  input.signal?.addEventListener('abort',relay,{once:true});const overallTimer=setTimeout(()=>overall.abort(),deadline);
  const remaining=()=>Math.max(1,deadline-(Date.now()-started));
  const modelCall=(data:Parameters<EvidenceBoundLLM['analyze']>[0])=>{
   const local=new AbortController(),forward=()=>local.abort();overall.signal.addEventListener('abort',forward,{once:true});
   const limit=Math.min(5_000,remaining());let timer:ReturnType<typeof setTimeout>;
   const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>{local.abort();reject(Error('MODEL_DEADLINE'))},limit)});
   return Promise.race([this.model!.analyze(data,local.signal),timeout]).finally(()=>{clearTimeout(timer);overall.signal.removeEventListener('abort',forward)});
  };
  try{
  const maxCalls=Math.min(2,Math.max(0,options.maxModelCalls??(this.model?2:0)));
  let queryPlanning:IntelligenceRunResult['queryPlanning']={status:'NOT_RUN',queriesUsed:0,errors:[]};
  let suggestions:MarketRunInput['querySuggestions'];
  if(this.model&&maxCalls>0){
   try{
    const planned=await modelCall({product:input.product,market:input.targetMarket,companies:[],marketEvidence:[],domesticEvidence:[],tasks:['QUERY_UNDERSTANDING','QUERY_EXPANSION']});
    if(planned.companyAssessments.length||planned.marketSummary.length||planned.discoveredLeads?.length)queryPlanning={status:'REJECTED',queriesUsed:0,errors:['PLANNER_RETURNED_FACTS']};
    else {suggestions=(planned.querySuggestions??[]).filter(q=>q.query.length>=8&&q.query.length<=180&&['COMPANY_DISCOVERY','MARKET_RESEARCH','INSIGHT'].includes(q.purpose)&&['en','zh',...input.targetMarket.languages].includes(q.language)&&!/https?:|www\.|\bsite:|["'`]|\b(?:GmbH|LLC|Ltd\.?|Inc\.?|Co\.\s*KG)\b/i.test(q.query)).slice(0,3);queryPlanning={status:'PASS',queriesUsed:suggestions.length,errors:[]}}
   }catch{queryPlanning={status:'ERROR',queriesUsed:0,errors:['QUERY_MODEL_FAILED']}}
  }
  const search=await this.search.run({...input,querySuggestions:suggestions,maxQueries:overall.signal.aborted?0:input.maxQueries,requestBudget:overall.signal.aborted?0:input.requestBudget,deadlineMs:remaining(),signal:overall.signal});
  const boundedModel=this.model?{analyze:(data:Parameters<EvidenceBoundLLM['analyze']>[0])=>modelCall(data)}:undefined;
  const intelligence=maxCalls>1&&!overall.signal.aborted?await runIntelligence(search,input.product,input.targetMarket,boundedModel,this.modelKind,overall.signal):{status:'NOT_RUN' as const,errors:[]};
  const accepted=intelligence.status==='PASS'&&intelligence.output;
  return {search,queryPlanning,intelligence,advisoryLeads:accepted?(intelligence.output!.discoveredLeads??[]).map(x=>({...x,status:'NEEDS_REVIEW' as const})):[],marketIntelligence:{status:accepted&&intelligence.output!.marketSummary.length?(this.modelKind==='LIVE'?'LIVE_PASS':'MOCK_PASS'):'NOT_RUN',sections:accepted?intelligence.output!.marketSummary:[]},customerIntelligence:{status:accepted&&intelligence.output!.companyAssessments.length?(this.modelKind==='LIVE'?'LIVE_PASS':'MOCK_PASS'):'NOT_RUN',assessments:accepted?intelligence.output!.companyAssessments:[]}};
  }finally{clearTimeout(overallTimer);input.signal?.removeEventListener('abort',relay)}
 }
}
