import Link from 'next/link';
import {redirect} from 'next/navigation';
import {session} from '../../lib/api';
import {marketRepository} from '../../lib/market-repository.mjs';

export default async function CustomersPage(){const current=await session();if(!current)redirect('/login');const list=await marketRepository.listCustomers(current.account.workspace.id,null);return <><div className="bar"><div><small>{current.account.workspace.name}</small><h1>已保存客户</h1><Link href="/market">返回市场发现</Link></div></div><section>{list.items.length?<ul>{list.items.map(c=><li key={c.id}><Link href={'/customers/'+c.id}><strong>{c.name}</strong></Link><span>{c.customerOrigin} · {c.countryCode??'国家待核实'} · {c.verificationStatus} · {c.website??'官网待核实'}</span></li>)}</ul>:<p>尚无已保存客户。</p>}</section></>}
