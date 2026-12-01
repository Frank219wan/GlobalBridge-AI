import {body,workspace} from '../../../lib/api';
import {cursorFrom,marketHandle,requiredUuid} from '../../../lib/market-api';
import {marketBusiness} from '../../../lib/market-runtime.mjs';

export const GET=(request:Request)=>marketHandle(async()=>{const workspaceId=await workspace();return marketBusiness().listCustomers(workspaceId,cursorFrom(request));});
export const POST=(request:Request)=>marketHandle(async()=>{
  const workspaceId=await workspace(),input=await body(request);
  return marketBusiness().saveCustomer(workspaceId,{runId:requiredUuid(input,'runId'),candidateId:requiredUuid(input,'candidateId')});
},201);
