import type { MarketRunInput, SearchRequest, CompanyRole } from './contracts.js';
export interface PlannedQuery { provider: 'zhihu' | 'overseas'; kind: 'insight' | 'market' | 'directory' | 'verification'; request: SearchRequest }
const deRoles: Partial<Record<CompanyRole,string>> = {DISTRIBUTOR:'Vertrieb',WHOLESALER:'Großhandel',IMPORTER:'Importeur',RETAILER:'Fachhändler',SYSTEM_INTEGRATOR:'Systemintegrator'};
export function planQueries(input: MarketRunInput): {queries: PlannedQuery[]; specialization: 'DE_SMART_HOME' | 'GENERIC'; truncated: boolean} {
 const {product,targetMarket,provenance}=input; const specialist=targetMarket.countryCode==='DE' && /smart home|sensor|智能家居|传感器/i.test(product.name+' '+(product.category??''));
 const roles=product.targetRoles.filter(r=>r!=='UNKNOWN'); const roleText=roles.map(r=>r.toLowerCase().replaceAll('_',' ')).join(' OR ');
 const base: [PlannedQuery['provider'],PlannedQuery['kind'],string,string|undefined,string|undefined][] = [
  ['zhihu','insight',`${product.name} 出海 ${targetMarket.countryCode} 渠道 经销商`,'zh',undefined],
  ['overseas','market',`${product.name} ${roleText} B2B channel partners ${targetMarket.countryCode}`,'en',undefined]
 ];
 const countryName=new Intl.DisplayNames(['en'],{type:'region'}).of(targetMarket.countryCode)??targetMarket.countryCode;
 const productTerms=[product.name,product.category,...(product.uses??[])].filter((x):x is string=>Boolean(x?.trim())).slice(0,3);
 const mainProduct=productTerms.join(' ');
 if(!specialist){base.push(['overseas','directory',`${mainProduct} ${roleText} suppliers wholesalers distributors ${countryName}`,'en',undefined]);
 for(const language of targetMarket.languages.filter(x=>x!=='en'&&x!=='zh').slice(0,2)){
  let localCountry=countryName;try{localCountry=new Intl.DisplayNames([language],{type:'region'}).of(targetMarket.countryCode)??countryName}catch{}
  base.push(['overseas','directory',`${mainProduct} B2B ${roleText} ${localCountry}`,language,undefined]);
 }}
 if(specialist){base.push(['overseas','market','Smart Home Sensoren Großhandel Deutschland B2B','de',undefined]);base.push(['overseas','market','KNX Sensoren Großhändler Deutschland','de',undefined]);base.push(['overseas','market','Smart Home Fachhandel B2B Deutschland','de',undefined]);base.push(['overseas','market','German building automation equipment distributors sensors','en',undefined]);base.push(['overseas','market','Germany smart home sensor importers','en',undefined]);base.push(['overseas','market','KNX Smart Home Elektrogroßhandel Deutschland B2B','de',undefined]);base.push(['overseas','market','KNX Smart Home Elektrogroßhandel Fachbetriebe Sensoren Deutschland','de',undefined]);base.push(['overseas','market','IoT smart sensor value added distributors Germany B2B','en',undefined]);base.push(['overseas','market','German IoT wireless sensor distribution services B2B','en',undefined]);base.push(['overseas','market','Smart sensors distribution Germany B2B','en',undefined]);}
 const allowedLanguages=new Set(['en','zh',...targetMarket.languages]);const additions:typeof base=[];
 for(const suggestion of (input.querySuggestions??[]).slice(0,6)){
  const q=suggestion.query.trim();
  if(q.length<8||q.length>180||!allowedLanguages.has(suggestion.language)||/https?:|www\.|\bsite:|["'`]|\b(?:GmbH|LLC|Ltd\.?|Inc\.?|Co\.\s*KG)\b/i.test(q))continue;
  if(!/COMPANY_DISCOVERY|MARKET_RESEARCH|INSIGHT/.test(suggestion.purpose))continue;
  const provider=suggestion.purpose==='INSIGHT'?'zhihu':'overseas';
  additions.push([provider,suggestion.purpose==='INSIGHT'?'insight':suggestion.purpose==='MARKET_RESEARCH'?'market':'directory',q,suggestion.language,undefined]);
 }
 base.splice(1,0,...additions);
 const limit=Math.max(0,Math.min(input.maxQueries??5,input.requestBudget??5,20));const offset=Math.max(0,Math.min(input.queryOffset??0,base.length));
 return {queries:base.slice(offset,offset+limit).map(([provider,kind,query,language,site])=>({provider,kind,request:{query,countryCode:targetMarket.countryCode,language,site:provider==='overseas'?input.siteFilter??site:site,maxResults:10,provenance,purpose:provider==='zhihu'?'INSIGHT':kind==='verification'?'WEB_EVIDENCE':kind==='insight'?'MARKET_RESEARCH':'COMPANY_DISCOVERY'}})),specialization:specialist?'DE_SMART_HOME':'GENERIC',truncated:offset+limit<base.length};
}
