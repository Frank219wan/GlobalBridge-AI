import Link from 'next/link';
import {notFound,redirect} from 'next/navigation';
import {session} from '../../../lib/api';
import {marketRepository} from '../../../lib/market-repository.mjs';
import MarketReport,{type Report} from '../market-report';

export default async function MarketDetail({params}:{params:Promise<{id:string}>}){const current=await session();if(!current)redirect('/login');const id=(await params).id;if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id))notFound();const run=await marketRepository.getRun(current.account.workspace.id,id);if(!run)notFound();const report={...run,sources:run.evidence.map(e=>({...e,retrievedAt:e.retrievedAt.toISOString()})),candidates:run.candidates.map(c=>({...c,evidence:c.evidence.map(e=>({...e,retrievedAt:e.retrievedAt.toISOString()}))})),searchedAt:run.searchedAt.toISOString(),marketIntelligenceStatus:'NOT_RUN'} as unknown as Report;return <><div className="bar"><div><h1>市场运行详情</h1><Link href="/market">返回市场发现</Link></div></div><MarketReport run={report}/></>}
