import {Failure,field,handle} from './api';
import {MarketFailure} from './market-customer.mjs';

export const uuid=(value:string,name:string)=>{if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value))throw new Failure(422,'INVALID',`${name} 无效`,name);return value;};
export const requiredUuid=(input:Record<string,unknown>,name:string)=>uuid(field(input,name,true,40)!,name);
export const cursorFrom=(request:Request)=>{const value=new URL(request.url).searchParams.get('cursor');return value?uuid(value,'cursor'):null;};
export const marketHandle=(run:()=>Promise<unknown>,status=200)=>handle(async()=>{try{return await run()}catch(error){if(error instanceof MarketFailure)throw new Failure(error.status,error.code,error.message,error.field);throw error}},status);
