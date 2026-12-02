'use client';
import {useState} from 'react';
import Link from 'next/link';

export default function SaveCustomerButton({runId,candidateId}:{runId:string;candidateId:string}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[customerId,setCustomerId]=useState('');
 async function save(){setBusy(true);setError('');try{const response=await fetch('/api/customers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({runId,candidateId})});const data=await response.json();if(!response.ok)throw Error(data.message??'保存失败');setCustomerId(data.id)}catch(e){setError(e instanceof Error?e.message:'保存失败')}finally{setBusy(false)}}
 return <div>{customerId?<Link href={'/customers/'+customerId}>查看已保存客户</Link>:<button type="button" onClick={save} disabled={busy}>{busy?'保存中…':'保存合格客户'}</button>}{error&&<p role="alert">{error}</p>}</div>;
}
