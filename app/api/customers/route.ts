import {body,workspace} from '../../../lib/api';
import {cursorFrom,marketHandle,requiredUuid} from '../../../lib/market-api';
import {marketHistoryBusiness} from '../../../lib/market-runtime.mjs';

export const GET=(request:Request)=>marketHandle(async()=>{const workspaceId=await workspace();return marketHistoryBusiness().listCustomers(workspaceId,cursorFrom(request));});
export const POST=(request:Request)=>marketHandle(async()=>{
  const workspaceId=await workspace(),input=await body(request);
  return marketHistoryBusiness().saveCustomer(workspaceId,{runId:requiredUuid(input,'runId'),candidateId:requiredUuid(input,'candidateId')});
},201);
