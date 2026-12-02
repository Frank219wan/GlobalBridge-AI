import {SearchIntelligenceService,IntelligenceSearchService,MockSearchProvider,fixtures} from '@globalbridge/search-intelligence';
import {marketCustomerBusiness,MarketFailure} from './market-customer.mjs';
import {marketRepository} from './market-repository.mjs';

let singleton;
export function marketBusiness(){
  if(singleton)return singleton;
  const mode=process.env.SEARCH_INTELLIGENCE_MODE??(process.env.NODE_ENV==='production'?'disabled':'mock');
  if(mode!=='mock'||process.env.NODE_ENV==='production')throw new MarketFailure(503,'SEARCH_NOT_CONFIGURED','市场搜索尚未配置获准的正式数据策略');
  // Local HTTP acceptance may exercise provider failures without external calls.
  const behavior=value=>value==='error'||value==='timeout'?value:'ok';
  const mockFixtures=process.env.SEARCH_MOCK_SCENARIO==='SAME_DOMAIN_LEGAL_ENTITIES'
    ? [...fixtures.filter(x=>x.id==='conflict10'),...fixtures.filter(x=>x.id!=='conflict10')]
    : fixtures;
  const core=new SearchIntelligenceService({zhihu:new MockSearchProvider('zhihu',[],behavior(process.env.SEARCH_MOCK_ZHIHU_BEHAVIOR)),overseas:new MockSearchProvider('overseas',mockFixtures,behavior(process.env.SEARCH_MOCK_OVERSEAS_BEHAVIOR))});
  const intelligence=new IntelligenceSearchService(core);
  singleton=marketCustomerBusiness(marketRepository,{provenance:'MOCK',run:async input=>(await intelligence.run(input)).search});
  return singleton;
}
