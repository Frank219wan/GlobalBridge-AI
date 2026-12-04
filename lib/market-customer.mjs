import {canPersist, validateEvidence, RuleCompanyVerifier, recommendationFor, normalizedDomain} from '@globalbridge/search-intelligence';

export class MarketFailure extends Error {
  constructor(status, code, message, field) { super(message); this.status=status; this.code=code; this.field=field; }
}

const roles=['DISTRIBUTOR','WHOLESALER','IMPORTER'];
const productionReady=(policy, provenance)=>provenance!=='LIVE' || policy.authorizationScope?.environment==='PRODUCTION' && Boolean(policy.authorizationScope.accountRef && policy.authorizationScope.purpose);
const persistable=(policy, provenance)=>canPersist(policy)&&productionReady(policy,provenance);
const contextFor=product=>({name:product.name,category:product.category??undefined,uses:product.introduction?[product.introduction]:[],features:product.specifications?[product.specifications]:[],protocols:[],targetRoles:roles});
export const legalKey=(website,legalName)=>{
  let domain;
  try{domain=normalizedDomain(website);}catch{throw new MarketFailure(422,'INVALID_CANDIDATE','企业主体或官网无效');}
  const name=legalName.normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  if(!name)throw new MarketFailure(422,'INVALID_CANDIDATE','企业主体或官网无效');
  return domain+'|'+name;
};
const candidateView=c=>({id:c.id,marketRunId:c.marketRunId,productId:c.productId,name:c.name,legalName:c.legalName,website:c.website,countryCode:c.countryCode,business:c.business,roles:c.roles,verificationStatus:c.verificationStatus,recommendationStatus:c.recommendationStatus,purchaseIntent:c.purchaseIntent,matchReasons:c.matchReasons,missingFields:c.missingFields,evidence:(c.evidence??[]).map(e=>({evidenceId:e.evidenceId,sourceUrl:e.sourceUrl,sourceType:e.sourceType,supportedField:e.supportedField,observedValue:e.observedValue,retrievedAt:e.retrievedAt,provenance:e.provenance}))});

/** External search runs before the repository transaction; every repository call includes workspaceId. */
export function marketCustomerBusiness(repository,runner,{authorizationCheck,productionEnvironment=process.env.NODE_ENV==='production',allowPreviewMock=false}={}) {
  const currentlyPersistable=(policy,provenance)=>persistable(policy,provenance)&&(provenance!=='LIVE'||authorizationCheck?.(policy)===true);
  return {
    async createRun(workspaceId,{productId,countryCode}) {
      if(!runner)throw new MarketFailure(503,'SEARCH_NOT_CONFIGURED','市场搜索尚未配置获准的数据策略');
      if(!/^[0-9a-f-]{36}$/i.test(productId??''))throw new MarketFailure(422,'INVALID','产品 ID 无效','productId');
      if(!/^[A-Z]{2}$/.test(countryCode??''))throw new MarketFailure(422,'INVALID','国家代码须为两位大写字母','countryCode');
      const product=await repository.getProduct(workspaceId,productId);
      if(!product||product.archivedAt)throw new MarketFailure(404,'NOT_FOUND','产品不存在');
      const execution=await runner.run({product:contextFor(product),targetMarket:{countryCode,languages:countryCode==='DE'?['de','en']:['en']},provenance:runner.provenance,maxQueries:3,requestBudget:3,deadlineMs:25_000});
      const result=execution.search??execution;
      const permittedSources=result.sources.filter(s=>persistable(s.usagePolicy,result.provenance));
      const sourceSet=new Set(permittedSources.map(s=>s.id+'|'+s.url));
      const sources=permittedSources.map(s=>({evidenceId:`market:${s.providerId}:${s.id}`,sourceId:s.id,sourceUrl:s.url,sourceType:s.sourceType,providerId:s.providerId,supportedField:'marketSearchResult',observedValue:s.title.slice(0,500),provenance:s.provenance,acquisitionMethod:s.sourceType==='OFFICIAL_SITE'?'DIRECT_OFFICIAL_WEBSITE':'PROVIDER_PAGE_EXCERPT',usagePolicy:s.usagePolicy,retrievedAt:s.retrievedAt}));
      const candidates=result.candidates.filter(c=>c.evidence.length&&c.evidence.every(e=>persistable(e.usagePolicy,result.provenance)&&sourceSet.has(e.sourceId+'|'+e.sourceUrl))).map(c=>({
        coreCandidateId:c.candidateId,name:c.name.value??'',legalName:c.legalName.value??null,website:c.website.value??null,countryCode:c.countryCode.value??null,business:c.business.value??null,roles:c.roles.map(r=>r.role),verificationStatus:c.verification?.status??'UNVERIFIED',recommendationStatus:c.recommendationStatus??'NEEDS_REVIEW',purchaseIntent:c.purchaseIntent.value,matchReasons:c.match?.matchReasons??[],missingFields:c.verification?.missingFields??[],coreSnapshot:c,evidence:c.evidence.map(e=>({evidenceId:e.evidenceId,sourceId:e.sourceId,sourceUrl:e.sourceUrl,sourceType:e.sourceType,providerId:e.evidenceId.split(':')[0],supportedField:e.supportedField,observedValue:e.observedValue,provenance:e.provenance,acquisitionMethod:e.acquisitionMethod,usagePolicy:e.usagePolicy,retrievedAt:e.retrievedAt}))
      }));
      const persistedIds=new Set([...permittedSources.filter(s=>s.usagePolicy.excerptStorageAllowed===true||!s.snippet).flatMap(s=>[`market:${s.providerId}:${s.id}`,`domestic:${s.providerId}:${s.id}`]),...candidates.flatMap(c=>c.evidence.map(e=>e.evidenceId))]);
      const sections=(execution.marketIntelligence?.sections??[]).filter(s=>s.evidenceIds.length&&s.evidenceIds.every(id=>persistedIds.has(id)));
      const marketIntelligence={status:sections.length?execution.marketIntelligence.status:'NOT_RUN',modelExecutionStatus:execution.intelligence?.status??'NOT_RUN',sections,queryPlanning:execution.queryPlanning??{status:'NOT_RUN',queriesUsed:0,errors:[]},errors:execution.intelligence?.errors??[]};
      const run=await repository.saveRun(workspaceId,{productId,countryCode,provenance:result.provenance,status:result.status,businessStatus:result.businessStatus??'NO_RESULTS',permissionStatus:result.permissionStatus??'BLOCKED',providerStatuses:result.sourceStatuses,summary:result.summary,searchedAt:result.searchedAt,candidates,sources,marketIntelligence});
      return {runId:run.id,provenance:run.provenance,status:run.status,businessStatus:run.businessStatus,permissionStatus:run.permissionStatus,sourceStatuses:run.providerStatuses,searchedAt:run.searchedAt,summary:run.summary,sources:run.evidence.map(e=>({evidenceId:e.evidenceId,sourceUrl:e.sourceUrl,sourceType:e.sourceType,observedValue:e.observedValue,retrievedAt:e.retrievedAt})),candidates:run.candidates.map(candidateView),marketIntelligenceStatus:marketIntelligence.status,modelExecutionStatus:marketIntelligence.modelExecutionStatus,marketIntelligence:marketIntelligence.sections,queryPlanning:marketIntelligence.queryPlanning,modelErrors:marketIntelligence.errors,savedAt:run.savedAt,version:run.version,updatedAt:run.updatedAt};
    },
    async listRuns(workspaceId,cursor,savedOnly=false) {return repository.listRuns(workspaceId,cursor,savedOnly);},
    async getRun(workspaceId,id) {const run=await repository.getRun(workspaceId,id);if(!run)throw new MarketFailure(404,'NOT_FOUND','市场报告不存在');const {evidence,...publicRun}=run;return {...publicRun,sources:evidence.map(e=>({evidenceId:e.evidenceId,sourceUrl:e.sourceUrl,sourceType:e.sourceType,observedValue:e.observedValue,retrievedAt:e.retrievedAt})),candidates:run.candidates.map(candidateView),marketIntelligenceStatus:run.marketIntelligence?.status??'NOT_RUN',modelExecutionStatus:run.marketIntelligence?.modelExecutionStatus??'NOT_RUN',marketIntelligence:run.marketIntelligence?.sections??[],queryPlanning:run.marketIntelligence?.queryPlanning??{status:'NOT_RUN',queriesUsed:0,errors:[]},modelErrors:run.marketIntelligence?.errors??[]};},
    async saveReport(workspaceId,id,version) {if(!Number.isSafeInteger(version)||version<1)throw new MarketFailure(422,'INVALID','报告版本无效','version');const run=await repository.saveReport(workspaceId,id,version);if(!run)throw new MarketFailure(404,'NOT_FOUND','市场报告不存在');return {id:run.id,savedAt:run.savedAt,version:run.version,updatedAt:run.updatedAt,alreadySaved:run.alreadySaved};},
    async saveCustomer(workspaceId,{runId,candidateId}) {
      const candidate=await repository.getCandidate(workspaceId,runId,candidateId);
      if(!candidate)throw new MarketFailure(404,'NOT_FOUND','候选不存在');
      const product=await repository.getProduct(workspaceId,candidate.productId);
      if(!product)throw new MarketFailure(404,'NOT_FOUND','产品不存在');
      const snapshot=candidate.coreSnapshot;
      if(snapshot.provenance==='MOCK'&&productionEnvironment&&!allowPreviewMock)throw new MarketFailure(403,'MOCK_NOT_PERSISTABLE','正式环境禁止保存 Mock 客户');
      if(candidate.recommendationStatus!=='RECOMMENDED'||candidate.verificationStatus!=='VERIFIED'||snapshot.purchaseIntent.value!=='UNKNOWN'&&snapshot.purchaseIntent.value!=='EVIDENCE_FOUND')throw new MarketFailure(422,'NOT_VERIFIED','仅可保存已核验的推荐企业');
      const evidenceById=new Map(candidate.evidence.map(e=>[e.evidenceId,e]));
      if(validateEvidence(snapshot).length||!snapshot.evidence.length||snapshot.evidence.some(e=>{const stored=evidenceById.get(e.evidenceId);return !stored||stored.sourceUrl!==e.sourceUrl||stored.supportedField!==e.supportedField||stored.observedValue!==e.observedValue||!currentlyPersistable(stored.usagePolicy,snapshot.provenance)||!currentlyPersistable(e.usagePolicy,snapshot.provenance)}))throw new MarketFailure(403,'EVIDENCE_NOT_PERSISTABLE','证据不可保存或不完整');
      const verified=new RuleCompanyVerifier().verify(snapshot,contextFor(product),{countryCode:candidate.marketRun.countryCode,languages:[]});
      if(verified.status!=='VERIFIED'||recommendationFor({...snapshot,verification:verified})!=='RECOMMENDED')throw new MarketFailure(422,'NOT_VERIFIED','企业事实未达到推荐门槛');
      if(!snapshot.legalName.value||!snapshot.website.value||!snapshot.countryCode.value)throw new MarketFailure(422,'NOT_VERIFIED','企业主体、官网或国家待核实');
      const canonicalKey=legalKey(snapshot.website.value,snapshot.legalName.value);
      return repository.saveCustomer(workspaceId,{productId:candidate.productId,candidateId:candidate.id,canonicalKey,name:candidate.name,legalName:snapshot.legalName.value,website:snapshot.website.value,countryCode:snapshot.countryCode.value,business:candidate.business,roles:candidate.roles,matchReasons:candidate.matchReasons,verificationStatus:'VERIFIED',customerOrigin:snapshot.provenance==='MOCK'?'MOCK':'SEARCH'});
    },
    async getCustomer(workspaceId,id) {const customer=await repository.getCustomer(workspaceId,id);if(!customer)throw new MarketFailure(404,'NOT_FOUND','客户不存在');const {candidate,...publicCustomer}=customer;return {...publicCustomer,evidence:(candidate?.evidence??[]).map(e=>({evidenceId:e.evidenceId,sourceUrl:e.sourceUrl,supportedField:e.supportedField,observedValue:e.observedValue,retrievedAt:e.retrievedAt,provenance:e.provenance}))};},
    async listCustomers(workspaceId,cursor) {return repository.listCustomers(workspaceId,cursor);},
  };
}
