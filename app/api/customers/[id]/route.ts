import {workspace} from '../../../../lib/api';
import {marketHandle,uuid} from '../../../../lib/market-api';
import {marketHistoryBusiness} from '../../../../lib/market-runtime.mjs';

export const GET=(_request:Request,{params}:{params:Promise<{id:string}>})=>marketHandle(async()=>{const workspaceId=await workspace();return marketHistoryBusiness().getCustomer(workspaceId,uuid((await params).id,'id'));});
