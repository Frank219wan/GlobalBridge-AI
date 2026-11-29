'use client';

import { useState, type FormEvent } from 'react';

const labels: Record<string, string> = {
  product: '产品', quantity: '数量', specifications: '规格',
  destination: '目的地', delivery: '交货期', tradeTerms: '贸易条款',
};

type Analysis = {
  fields: { key: string; value: string | null; evidence: string | null; status: string }[];
  risks: string[];
  questions: string[];
};

export default function InquiryForm() {
  const [result, setResult] = useState<Analysis | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const text = new FormData(event.currentTarget).get('text');
    setPending(true);
    setResult(null);
    setError('');
    try {
      const response = await fetch('/api/inquiry-analyses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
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
      <label>询盘正文<textarea name="text" rows={8} maxLength={6000} required /></label>
      <button disabled={pending}>{pending ? '分析中…' : '分析询盘'}</button>
      {error && <p role="alert">{error}</p>}
    </form>
    {result && <div aria-live="polite">
      <h2>采购信息</h2>
      <ul>{result.fields.map(field => <li key={field.key}>
        <strong>{labels[field.key]}</strong>
        <span>{field.value ?? (field.status === 'needs_review' ? '需人工核对' : '待补充')}</span>
        {field.evidence && <span>原文「{field.evidence}」</span>}
      </li>)}</ul>
      <h2>风险提示</h2>
      {result.risks.length ? <ul>{result.risks.map((risk, index) => <li key={index}>{risk}</li>)}</ul> : <p>暂无提示</p>}
      <h2>建议追问</h2>
      {result.questions.length ? <ul>{result.questions.map((question, index) => <li key={index}>{question}</li>)}</ul> : <p>暂无追问</p>}
    </div>}
  </>;
}
