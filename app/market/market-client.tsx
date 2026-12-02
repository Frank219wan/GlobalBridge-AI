'use client';
import {useEffect,useState,type FormEvent} from 'react';
import Link from 'next/link';
import MarketReport,{type Report} from './market-report';

type Product={id:string;name:string};type History={id:string;productId:string;countryCode:string;provenance:string;businessStatus:string;searchedAt:string};
export default function MarketClient({products}:{products:Product[]}){
 const [productId,setProductId]=useState(products[0]?.id??''),[countryCode,setCountryCode]=useState('DE'),[busy,setBusy]=useState(false),[error,setError]=useState(''),[run,setRun]=useState<Report|null>(null),[history,setHistory]=useState<History[]>([]);
 useEffect(()=>{fetch('/api/market-runs').then(r=>r.json()).then(data=>{if(Array.isArray(data.items))setHistory(data.items)}).catch(()=>{})},[]);
 async function submit(event:FormEvent){event.preventDefault();setBusy(true);setError('');setRun(null);try{const response=await fetch('/api/market-runs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({productId,countryCode})});const data=await response.json();if(!response.ok)throw Error(data.message??'市场分析失败');setRun(data);setHistory(items=>[{id:data.runId,productId,countryCode,provenance:data.provenance??'MOCK',businessStatus:data.businessStatus,searchedAt:data.searchedAt},...items])}catch(e){setError(e instanceof Error?e.message:'市场分析失败')}finally{setBusy(false)}}
 return <><section><h2>开始市场发现</h2><form onSubmit={submit}><label>产品<select value={productId} onChange={e=>setProductId(e.target.value)} required>{products.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>目标国家<select value={countryCode} onChange={e=>setCountryCode(e.target.value)}><option value="DE">德国 DE</option><option value="MY">马来西亚 MY</option><option value="AU">澳大利亚 AU</option></select></label><button disabled={busy||!productId}>{busy?'搜索与核验中…':'运行市场分析'}</button></form>{error&&<p role="alert">{error}</p>}<p><small>当前未配置正式搜索授权；本地开发以清楚标记的 Mock 来源联调。运行状态与客户核验状态分别展示。</small></p></section>{run&&<MarketReport run={run}/>}<section><h2>市场历史</h2>{history.length?<ul>{history.map(item=><li key={item.id}><Link href={'/market/'+item.id}>{item.countryCode} · {item.businessStatus} · {new Date(item.searchedAt).toLocaleString('zh-CN')}</Link><span>{item.provenance}</span></li>)}</ul>:<p>暂无市场运行记录。</p>}</section></>;
}
