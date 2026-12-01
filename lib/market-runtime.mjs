import {SearchIntelligenceService,IntelligenceSearchService,MockSearchProvider,fixtures} from '@globalbridge/search-intelligence';
import {marketCustomerBusiness,MarketFailure} from './market-customer.mjs';
import {marketRepository} from './market-repository.mjs';

let singleton;
export function marketBusiness(){
  if(singleton)return singleton;
  const mode=process.env.SEARCH_INTELLIGENCE_MODE??(process.env.NODE_ENV==='production'?'disabled':'mock');
  if(mode!=='mock'||process.env.NODE_ENV==='production')throw new MarketFailure(503,'SEARCH_NOT_CONFIGURED','市场搜索尚未配置获准的正式数据策略');
  const core=new SearchIntelligenceService({zhihu:new MockSearchProvider('zhihu',[]),overseas:new MockSearchProvider('overseas',fixtures)});
  const intelligence=new IntelligenceSearchService(core);
  singleton=marketCustomerBusiness(marketRepository,{provenance:'MOCK',run:async input=>(await intelligence.run(input)).search});
  return singleton;
}
