import { cookies } from 'next/headers';
import { randomBytes } from 'node:crypto';
import { body, cookieName, digest, Failure, field, handle, sameOrigin, session } from '../../../lib/api';
import { database } from '../../../lib/db.mjs';
import { verifyPassword } from '../../../lib/password.mjs';
export const GET = () => handle(async () => {
  const current = await session();
  if (!current) throw new Failure(401,'UNAUTHENTICATED','请先登录');
  return current.account;
});
export const POST = (r:Request) => handle(async () => {
  const input = await body(r);
  const username = field(input,'username',true,100)!;
  const password = input.password;
  if (typeof password !== 'string' || !password || password.length > 256) throw new Failure(422,'INVALID','请输入有效口令','password');
  const db = database();
  const account = await db.demoAccount.findUnique({where:{username},include:{workspace:true}});
  const ok = await verifyPassword(password, account?.passwordHash ?? ('0'.repeat(32)+':'+ '0'.repeat(128)));
  if (!ok || !account?.workspace.active) throw new Failure(401,'LOGIN_FAILED','账号或口令有误');
  const token = randomBytes(32).toString('hex');
  const expires = new Date(Date.now()+8*3600000);
  await db.session.create({data:{accountId:account.id, tokenDigest:digest(token), expiresAt:expires}});
  (await cookies()).set(cookieName, token,{httpOnly:true, sameSite:'lax',secure:process.env.NODE_ENV==='production', path:'/', expires});
  return {username,workspace:{id:account.workspace.id,name:account.workspace.name}};
});
export const DELETE = (r:Request) => handle(async () => {
  sameOrigin(r);
  const jar = await cookies();
  const token = jar.get(cookieName)?.value;
  if (token) await database().session.deleteMany({where:{tokenDigest:digest(token)}});
  jar.delete(cookieName);
  return {ok:true};
});
