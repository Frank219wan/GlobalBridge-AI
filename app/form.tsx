'use client';
import { useState, type FormEvent, type ReactNode } from 'react';
export default function Form({url,method,label,children}:{url:string,method:string,label:string,children?:ReactNode}) {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if(busy) return;
    const values:Record<string,unknown>=Object.fromEntries(new FormData(e.currentTarget));
    if('version' in values) values.version=Number(values.version);
    setBusy(true);setError('');
    try {
      const response=await fetch(url,{method,headers:{'Content-Type':'application/json'},body:method==='DELETE'?undefined:JSON.stringify(values)});
      if(response.status===401 && url!=='/api/session'){location.assign('/login');return;}
      if(!response.ok) throw new Error((await response.json()).message || '保存失败');
      location.assign(method==='DELETE' && url==='/api/session'?'/login':'/catalog');
    } catch(err){setError(err instanceof Error?err.message:'请求失败');setBusy(false);}
  }
  return <form onSubmit={submit}>{children}{error&&<p role="alert">{error}</p>}<button disabled={busy}>{busy?'处理中…':label}</button></form>;
}
