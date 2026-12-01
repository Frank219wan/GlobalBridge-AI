import { cookies } from 'next/headers';
import { createHash, randomUUID } from 'node:crypto';
import { database } from './db.mjs';

export const cookieName = 'gb_session';
export const digest = (token: string) => createHash('sha256').update(token).digest('hex');
export class Failure extends Error {
  constructor(public status: number, public code: string, message: string, public field?: string) { super(message); }
}
export async function session() {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token) return null;
  return database().session.findFirst({
    where: {tokenDigest: digest(token), expiresAt: {gt: new Date()}, account: {workspace: {active:true}}},
    select: {account: {select: {username:true, workspace: {select: {id:true, name:true}}}}}
  });
}
export async function workspace() {
  const current = await session();
  if (!current) throw new Failure(401,'UNAUTHENTICATED','请先登录');
  return current.account.workspace.id as string;
}
export function handle(run: () => Promise<unknown>, status = 200) {
  return run().then(data => Response.json(data, {status, headers:{'Cache-Control':'no-store'}})).catch(error => {
    const e = error instanceof Failure ? error : new Failure(500,'INTERNAL','服务暂时不可用');
    return Response.json({code:e.code, message:e.message, requestId:randomUUID(),
      ...(e.field ? {fieldErrors:{[e.field]:e.message}} : {})}, {status:e.status, headers:{'Cache-Control':'no-store'}});
  });
}
export function sameOrigin(r: Request) {
  const origin = r.headers.get('origin');
  if (!origin) return;
  const url = new URL(r.url);
  const host = r.headers.get('host');
  const requestOrigin = host ? new URL(`${url.protocol}//${host}`).origin : url.origin;
  if (origin !== requestOrigin) throw new Failure(403,'ORIGIN','请求来源无效');
}
export async function body(r: Request): Promise<Record<string,unknown>> {
  sameOrigin(r);
  const obj = await r.json().catch(()=>null);
  if (!obj || Array.isArray(obj) || typeof obj !== 'object') throw new Failure(422,'INVALID','请提交 JSON 对象');
  return obj;
}
export function field(obj: Record<string,unknown>, key: string, required=false, max=2000) {
  const value = obj[key];
  if (!required && (value == null || value === '')) return null;
  if (typeof value !== 'string' || !value.trim() || value.length > max)
    throw new Failure(422,'INVALID','请检查字段 '+key,key);
  return value.trim();
}
