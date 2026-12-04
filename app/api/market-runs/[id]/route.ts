import {body,workspace} from '../../../../lib/api';
import {marketHandle,uuid} from '../../../../lib/market-api';
import {marketHistoryBusiness} from '../../../../lib/market-runtime.mjs';

export const GET=(_request:Request,{params}:{params:Promise<{id:string}>})=>marketHandle(async()=>{const workspaceId=await workspace();return marketHistoryBusiness().getRun(workspaceId,uuid((await params).id,'id'));});
export const PATCH=(request:Request,{params}:{params:Promise<{id:string}>})=>marketHandle(async()=>{const workspaceId=await workspace(),input=await body(request);return marketHistoryBusiness().saveReport(workspaceId,uuid((await params).id,'id'),input.version);});
