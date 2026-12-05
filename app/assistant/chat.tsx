'use client';
import { useRef, useState } from 'react';
import type { FormEvent } from 'react';

type Message = {role:'user'|'assistant'; text:string};
export default function Chat({options}:{options:{value:string;label:string}[]}) {
  const [messages,setMessages] = useState<Message[]>([]);
  const [reference,setReference] = useState('');
  const [question,setQuestion] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const pending = useRef(false);
  async function ask(e:FormEvent) {
    e.preventDefault();
    const text = question.trim();
    if (pending.current || !text) return;
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({question:text,reference,history:messages.slice(-6)})});
      const data = await res.json();
      if (!res.ok) throw new Error([data.message,data.requestId].filter(Boolean).join(' · '));
      setMessages(old=>[...old,{role:'user',text},{role:'assistant',text:data.answer}]);
      setQuestion('');
    } catch(e) {setError(e instanceof Error ? e.message : '连接失败，请重试');}
    finally {pending.current=false;setBusy(false);}
  }
  return <>
    <label>关联资料（可选）<select value={reference} disabled={busy} onChange={e=>{setReference(e.target.value);setMessages([]);setError('');}}>
      <option value="">通用问答</option>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
    </select></label>
    <small>可选最近 50 条产品及 50 条询盘。切换资料会开始新对话。提问、最近三轮对话及所选资料将发送至团队模型。</small>
    <div role="log" aria-label="对话记录">{messages.map((m,i)=><article key={i}><strong>{m.role==='user'?'你':'助手'}</strong><p>{m.text}</p></article>)}</div>
    <form onSubmit={ask}><label>你的问题<textarea rows={3} maxLength={1600} value={question} disabled={busy} onChange={e=>setQuestion(e.target.value)} placeholder="例如：根据这条询盘，我还需要向买家确认什么？"/></label>
    <div className="assistant-actions"><button disabled={busy||!question.trim()}>{busy?'正在回答…':'发送问题'}</button>
    {messages.length>0 && <button type="button" disabled={busy} onClick={()=>{setMessages([]);setQuestion('');setError('');}}>清空对话</button>}</div></form>
    {error && <p role="alert">{error}</p>}
  </>;
}
