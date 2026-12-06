import Link from 'next/link';
import { redirect } from 'next/navigation';
import { session } from '../../lib/api';
import { database } from '../../lib/db.mjs';
import Chat from './chat';

export default async function Assistant() {
  const current = await session();
  if (!current) redirect('/login');
  const workspaceId = current.account.workspace.id;
  const db = database();
  const [products,inquiries] = await Promise.all([
    db.product.findMany({where:{workspaceId,archivedAt:null},select:{id:true,name:true},orderBy:[{updatedAt:'desc'},{id:'desc'}],take:50}),
    db.inquiry.findMany({where:{workspaceId},select:{id:true,version:true,product:{select:{name:true}},customer:{select:{name:true}}},orderBy:[{updatedAt:'desc'},{id:'desc'}],take:50})
  ]);
  const options = [
    ...products.map(p=>({value:'product:'+p.id,label:'产品 · '+p.name})),
    ...inquiries.map(i=>({value:'inquiry:'+i.id,label:'询盘 · '+i.customer.name+' / '+i.product.name+' · v'+i.version+' · '+i.id.slice(-6)}))
  ];
  return <section className="assistant"><Link href="/catalog">返回工作区</Link><h1>问问助手</h1>
    <Chat options={options}/></section>;
}
