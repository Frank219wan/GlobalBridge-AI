import Link from 'next/link';
import {redirect} from 'next/navigation';
import {session} from '../../lib/api';
import {database} from '../../lib/db.mjs';
import MarketClient from './market-client';

export default async function MarketPage(){const current=await session();if(!current)redirect('/login');const products=await database().product.findMany({where:{workspaceId:current.account.workspace.id,archivedAt:null},select:{id:true,name:true},orderBy:{createdAt:'desc'},take:100});return <><div className="bar"><div><small>{current.account.workspace.name}</small><h1>市场发现与客户情报</h1><Link href="/catalog">返回产品资料</Link> · <Link href="/customers">已保存客户</Link></div></div><MarketClient products={products}/></>}
