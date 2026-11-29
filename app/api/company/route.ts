import { body, Failure, field, handle, workspace } from '../../../lib/api';
import { database } from '../../../lib/db.mjs';
export const GET = () => handle(async () => database().company.findUnique({where:{workspaceId:await workspace()}}));
export const PUT = (r:Request) => handle(async () => {
  const workspaceId = await workspace();
  const input = await body(r);
  const version = input.version;
  if (typeof version !== 'number' || !Number.isSafeInteger(version) || version<0) throw new Failure(422,'INVALID','请输入有效版本','version');
  const data = {name:field(input,'name',true,160)!,location:field(input,'location'),introduction:field(input,'introduction'),mainBusiness:field(input,'mainBusiness')};
  const db = database();
  try {
    if (version===0) return await db.company.create({data:{...data,workspaceId}});
    return await db.company.update({where:{workspaceId,version},data:{...data,version:{increment:1}}});
  } catch(e) {
    if (e && typeof e==='object' && 'code' in e && (e.code==='P2002'||e.code==='P2025'))
      throw new Failure(409,'VERSION_CONFLICT','资料已变更，请刷新后重试');
    throw e;
  }
});
