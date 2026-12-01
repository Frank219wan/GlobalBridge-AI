import { body, Failure, field, handle, workspace } from '../../../lib/api';
import { database } from '../../../lib/db.mjs';
export const GET = (r:Request) => handle(async () => {
  const workspaceId = await workspace();
  const cursor = new URL(r.url).searchParams.get('cursor');
  if (cursor && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(cursor)) throw new Failure(422,'INVALID','游标无效','cursor');
  const rows = await database().product.findMany({where:{workspaceId, archivedAt:null,...(cursor?{id:{gt:cursor}}:{})},orderBy:{id:'asc'},take:21});
  return {items:rows.slice(0,20),nextCursor:rows.length>20?rows[19].id:null};
});
export const POST = (r:Request) => handle(async () => {
  const workspaceId = await workspace();
  const input = await body(r);
  const unitPrice = field(input,'unitPrice');
  const currency = field(input,'currency');
  if ((unitPrice===null)!==(currency===null) || (unitPrice && (!/^\d{1,14}(\.\d{1,2})?$/.test(unitPrice)||!/[1-9]/.test(unitPrice))) || (currency && !/^[A-Z]{3}$/.test(currency)))
    throw new Failure(422,'INVALID','单价和三位币种须同时填写；单价须大于零，最多两位小数','unitPrice');
  const data = {workspaceId,name:field(input,'name',true,160)!,unit:field(input,'unit',true,40)!,unitPrice,currency,
    modelNumber:field(input,'modelNumber'),specifications:field(input,'specifications'),introduction:field(input,'introduction')};
  try {return await database().product.create({data});}
  catch(e) {
    if(e && typeof e==='object' && 'code' in e && e.code==='P2003') throw new Failure(409,'COMPANY_REQUIRED','请先保存企业资料');
    throw e;
  }
},201);
