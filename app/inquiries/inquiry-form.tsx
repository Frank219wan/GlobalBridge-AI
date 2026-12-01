'use client';

import { useState, type FormEvent } from 'react';

const labels: Record<string, string> = {
  product: '产品', quantity: '数量', specification: '规格',
  destination: '目的地', deliveryDate: '交货期', paymentTerms: '付款条件',
};

type Analysis = {
  fields: Record<string, { value: string | number | null; unit?: string | null; evidenceText: string | null; status: string }>;
  risks: string[];
  missingFields: string[];
  followUpItems: string[];
};

type Reference = { id: string; name: string };

export default function InquiryForm({ customers, products }: { customers: Reference[]; products: Reference[] }) {
  const [result, setResult] = useState<Analysis | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const input = Object.fromEntries(new FormData(event.currentTarget));
    setPending(true);
    setResult(null);
    setError('');
    try {
      const response = await fetch('/api/inquiry-analyses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (response.status === 401) {
        location.assign('/login');
        return;
      }
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || '分析失败');
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : '分析失败');
    } finally {
      setPending(false);
    }
  }

  return <>
    <form onSubmit={submit}>
      <label>客户<select name="customerId" required defaultValue="">
        <option value="" disabled>选择客户</option>
        {customers.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>产品<select name="productId" required defaultValue="">
        <option value="" disabled>选择产品</option>
        {products.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>询盘正文<textarea name="inquiryText" rows={8} required /></label>
      <button disabled={pending}>{pending ? '分析中…' : '分析询盘'}</button>
      {error && <p role="alert">{error}</p>}
    </form>
    {result && <div aria-live="polite">
      <h2>采购信息</h2>
      <ul>{Object.entries(result.fields).map(([key, field]) => <li key={key}>
        <strong>{labels[key]}</strong>
        <span>{field.value ?? '待补充'}{field.unit ? ' ' + field.unit : ''}{field.status === 'needs_review' ? '（需人工核对）' : ''}</span>
        {field.evidenceText && <span>原文「{field.evidenceText}」</span>}
      </li>)}</ul>
      {result.missingFields.length > 0 && <p>缺项 · {result.missingFields.map(key => labels[key]).join('、')}</p>}
      <h2>风险提示</h2>
      {result.risks.length ? <ul>{result.risks.map((risk, index) => <li key={index}>{risk}</li>)}</ul> : <p>暂无提示</p>}
      <h2>建议追问</h2>
      {result.followUpItems.length ? <ul>{result.followUpItems.map((question, index) => <li key={index}>{question}</li>)}</ul> : <p>暂无追问</p>}
    </div>}
  </>;
}
