import {body,field,workspace,Failure} from '../../../lib/api';
import {cursorFrom,marketHandle,requiredUuid} from '../../../lib/market-api';
import {marketBusiness,marketHistoryBusiness} from '../../../lib/market-runtime.mjs';

export const GET=(request:Request)=>marketHandle(async()=>{const workspaceId=await workspace();return marketHistoryBusiness().listRuns(workspaceId,cursorFrom(request),new URL(request.url).searchParams.get('saved')==='true');});
export const POST=(request:Request)=>marketHandle(async()=>{
  const workspaceId=await workspace(),input=await body(request);
  const productId=requiredUuid(input,'productId'),countryCode=field(input,'countryCode',true,2)!.toUpperCase();
  const run=await marketBusiness().createRun(workspaceId,{productId,countryCode});
  if(run.status==='timeout'&&run.candidates.length===0)throw new Failure(504,'SEARCH_TIMEOUT','市场搜索超时');
  if(run.status==='error'&&run.candidates.length===0)throw new Failure(503,'SEARCH_UNAVAILABLE','搜索供应商暂时不可用');
  return run;
},201);
