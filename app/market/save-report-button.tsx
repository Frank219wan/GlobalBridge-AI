'use client';
import {useState} from 'react';
import Link from 'next/link';

export default function SaveReportButton({runId,version,savedAt}:{runId:string;version:number;savedAt?:string|null}){
 const [saved,setSaved]=useState(Boolean(savedAt)),[busy,setBusy]=useState(false),[error,setError]=useState('');
 async function save(){setBusy(true);setError('');try{const response=await fetch(`/api/market-runs/${runId}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({version})});const result=await response.json();if(!response.ok)throw Error(result.message??'保存失败');setSaved(true)}catch(e){setError(e instanceof Error?e.message:'保存失败')}finally{setBusy(false)}}
 return <div>{saved?<span>报告已保存 · <Link href={`/market/${runId}`}>查看市场历史报告</Link></span>:<button type="button" onClick={save} disabled={busy}>{busy?'保存中…':'保存市场报告'}</button>}{error&&<p role="alert">{error}</p>}</div>;
}
