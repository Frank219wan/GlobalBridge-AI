import {SearchIntelligenceService,IntelligenceSearchService,MockSearchProvider,fixtures,ZhihuRealProvider,ExaProvider,TavilyProvider,OverseasRouter,resolveOfficialSites} from '@globalbridge/search-intelligence';
import {marketCustomerBusiness,MarketFailure} from './market-customer.mjs';
import {marketRepository} from './market-repository.mjs';
import {configuredTeamModel} from './market-model-config.mjs';

const behavior=value=>value==='error'||value==='timeout'?value:'ok';
const disabled=()=>{throw new MarketFailure(503,'SEARCH_NOT_CONFIGURED','市场搜索尚未配置获准的正式数据策略');};
const policyFor=(policies,id)=>{
  const policy=policies?.[id];
  const scope=policy?.authorizationScope;
  return policy?.provenance==='LIVE'&&policy.authorization==='CONFIRMED'&&typeof policy.authorizationBasis==='string'&&policy.authorizationBasis.trim()&&policy.processingAllowed===true&&policy.displayAllowed===true&&policy.metadataStorageAllowed===true&&policy.derivedDataStorageAllowed===true&&scope?.environment==='PRODUCTION'&&scope.providerId===id&&typeof scope.accountRef==='string'&&scope.accountRef.trim()&&scope.purpose==='MARKET_CUSTOMER_PRODUCTION'?policy:null;
};
const policiesFrom=env=>{try{return JSON.parse(env.MARKET_SOURCE_POLICIES_JSON??'{}')}catch{return {}}};

/** Injectable for offline HTTP contract tests. Local acceptance policies are never imported. */
export function createMarketRuntime({env=process.env,repository=marketRepository,transports={},model}={}){
  const mode=(env.SEARCH_INTELLIGENCE_MODE??(env.NODE_ENV==='production'?'disabled':'mock')).toUpperCase();
  // Preview Mock requires an explicit opt-in and Vercel's own runtime identity.
  const previewMock=env.VERCEL==='1'&&env.VERCEL_ENV==='preview'&&env.MARKET_PREVIEW_MOCK_ENABLED==='true';
  const policies=policiesFrom(env);
  const authorizationCheck=policy=>{const id=policy?.authorizationScope?.providerId,current=policyFor(policies,id);return Boolean(current&&current.authorizationBasis===policy.authorizationBasis&&current.authorizationScope.accountRef===policy.authorizationScope.accountRef)};
  const businessOptions={authorizationCheck,productionEnvironment:env.NODE_ENV==='production',allowPreviewMock:previewMock};
  const read=marketCustomerBusiness(repository,null,businessOptions);
  if(mode==='DISABLED')return {mode,read,search:disabled};
  if(mode==='MOCK'){
    if(env.NODE_ENV==='production'&&!previewMock)return {mode:'DISABLED',read,search:disabled};
    const mockFixtures=env.SEARCH_MOCK_SCENARIO==='SAME_DOMAIN_LEGAL_ENTITIES'?[...fixtures.filter(x=>x.id==='conflict10'),...fixtures.filter(x=>x.id!=='conflict10')]:fixtures;
    const core=new SearchIntelligenceService({zhihu:new MockSearchProvider('zhihu',[],behavior(env.SEARCH_MOCK_ZHIHU_BEHAVIOR)),overseas:new MockSearchProvider('overseas',mockFixtures,behavior(env.SEARCH_MOCK_OVERSEAS_BEHAVIOR))});
    const intelligence=new IntelligenceSearchService(core,model,'MOCK');
    return {mode,read,search:marketCustomerBusiness(repository,{provenance:'MOCK',run:input=>intelligence.run(input)},businessOptions)};
  }
  if(mode!=='LIVE')return {mode:'DISABLED',read,search:disabled};
  const zhihu=policyFor(policies,'zhihu'),exa=policyFor(policies,'exa'),tavily=policyFor(policies,'tavily');
  if(!zhihu||!exa||!tavily||!env.ZHIHU_ACCESS_SECRET?.trim()||!env.EXA_API_KEY?.trim()||!env.TAVILY_API_KEY?.trim())return {mode:'DISABLED',read,search:disabled};
  const providers={zhihu:new ZhihuRealProvider({accessSecret:env.ZHIHU_ACCESS_SECRET,usagePolicy:zhihu,transport:transports.zhihu}),overseas:new OverseasRouter(new ExaProvider({apiKey:env.EXA_API_KEY,usagePolicy:exa,transport:transports.exa}),new TavilyProvider({apiKey:env.TAVILY_API_KEY,usagePolicy:tavily,transport:transports.tavily}))};
  const sitePolicy=policyFor(policies,'official-site');
  const resolver=sitePolicy?(results,signal,report,product,market)=>resolveOfficialSites(results,signal,4,report,sitePolicy,{},undefined,product,market):undefined;
  const core=new SearchIntelligenceService(providers,undefined,undefined,resolver);
  const teamModel=model??configuredTeamModel(env);
  const intelligence=new IntelligenceSearchService(core,teamModel,'LIVE');
  return {mode,read,search:marketCustomerBusiness(repository,{provenance:'LIVE',run:input=>intelligence.run(input)},businessOptions)};
}

export const marketHistoryBusiness=()=>createMarketRuntime({env:{...process.env,SEARCH_INTELLIGENCE_MODE:'disabled'}}).read;
export const marketBusiness=()=>{const runtime=createMarketRuntime();if(typeof runtime.search==='function')return runtime.search();return runtime.search};
