'use client';
import { useState, useRef } from 'react';
import { useRouter } from 'next/navigation';

const labels = {
  product: '产品',
  quantity: '数量',
  specification: '规格',
  destination: '目的地',
  deliveryDate: '交期',
  paymentTerms: '付款条件',
};
type Key = keyof typeof labels;
const keys = Object.keys(labels) as Key[];
type Field = {
  value: string | number | null;
  unit?: string | null;
  status: 'extracted' | 'missing' | 'needs_review';
  evidenceText: string | null;
  resolution?: 'accepted' | 'edited' | 'unresolved';
};
type Analysis = {
  fields: Record<Key, Field>;
  risks: string[];
  followUpItems: string[];
};
export type Saved = Analysis & {
  id: string;
  version: number;
  customerId: string;
  productId: string;
};
type Ref = { id: string; name: string };
type Props = {
  customers: Ref[];
  products: Ref[];
  initial?: { customerId?: string; productId?: string };
  saved?: Saved;
};
type Reply = {
  version: number;
  language: string;
  subject: string;
  body: string;
  followUpItems: string[];
  mode: string;
};
const blank = () =>
  Object.fromEntries(
    keys.map((k) => [
      k,
      {
        value: null,
        status: 'missing',
        evidenceText: null,
        ...(k === 'quantity' ? { unit: null } : {}),
      },
    ])
  ) as Analysis['fields'];
export default function InquiryForm({
  customers,
  products,
  initial,
  saved,
}: Props) {
  const router = useRouter();
  const [record, setRecord] = useState(saved),
    [analysis, setAnalysis] = useState<Analysis | undefined>(saved);
  const [fields, setFields] = useState(saved?.fields ?? blank());
  const [customerId, setCustomer] = useState(
      saved?.customerId ?? initial?.customerId ?? ''
    ),
    [productId, setProduct] = useState(
      saved?.productId ?? initial?.productId ?? ''
    );
  const [text, setText] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [manual, setManual] = useState(false);
  const [language, setLanguage] = useState('en'),
    [draft, setDraft] = useState<Reply>(),
    [edited, setEdited] = useState(false),
    [dirty, setDirty] = useState(!saved),
    [stale, setStale] = useState(false),
    [notice, setNotice] = useState('');
  const key = useRef('');
  async function request(url: string, method: string, input?: unknown) {
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': key.current,
      },
      body: JSON.stringify(input),
    });
    if (res.status === 401) {
      router.replace('/login');
      throw new Error('请重新登录');
    }
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 409 && record) setStale(true);
      throw new Error(
        [data.message, data.requestId].filter(Boolean).join(' · ')
      );
    }
    return data;
  }
  async function act(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : '请求失败，请重试。');
    } finally {
      setBusy(false);
    }
  }
  function begin(a: Analysis) {
    setAnalysis(a);
    setFields(a.fields);
    setDirty(true);
  }
  function change(k: Key, patch: Partial<Field>) {
    setFields((previous) => ({
      ...previous,
      [k]: { ...previous[k], ...patch },
    }));
    setDirty(true);
  }
  async function save() {
    if (!analysis) return;
    const confirmed = Object.fromEntries(
      keys.map((k) => {
        const field = fields[k],
          source = analysis.fields[k];
        let value: string | number | null =
          String(field.value ?? '').trim() || null;
        const unit = field.unit?.trim() || null;
        if (k === 'quantity' && value !== null) {
          if (
            !/^[1-9]\d*$/.test(value) ||
            !Number.isSafeInteger(Number(value)) ||
            !unit
          )
            throw new Error('请填写正整数数量和单位。');
          value = Number(value);
        }
        const changed =
          value !== source.value ||
          (k === 'quantity' && unit !== (source.unit ?? null));
        const resolved =
          value !== null &&
          (changed ||
            field.resolution === 'accepted' ||
            field.resolution === 'edited' ||
            (field.status === 'extracted' &&
              field.resolution !== 'unresolved'));
        return [
          k,
          {
            status: field.status,
            value: resolved ? value : null,
            evidenceText: null,
            resolution: resolved
              ? changed
                ? 'edited'
                : (field.resolution ?? 'accepted')
              : 'unresolved',
            ...(k === 'quantity' ? { unit: resolved ? unit : null } : {}),
          },
        ];
      })
    );
    if (!key.current) key.current = crypto.randomUUID();
    const r = (await request(
      record ? '/api/inquiries/' + record.id : '/api/inquiries',
      record ? 'PATCH' : 'POST',
      record
        ? { fields: confirmed, version: record.version }
        : {
            customerId,
            productId,
            fields: confirmed,
            risks: analysis.risks,
            followUpItems: analysis.followUpItems,
          }
    )) as Saved;
    if (!record) {
      router.replace('/inquiries/' + r.id);
    }
    setRecord(r);
    begin(r);
    setDirty(false);
    setNotice('已保存版本 ' + r.version);
  }
  return (
    <fieldset disabled={busy}>
      <legend>{record ? '确认版本 ' + record.version : '询盘录入'}</legend>
      {!record && (
        <>
          <label>
            客户
            <select
              data-testid="inquiry-customer"
              disabled={!!analysis}
              value={customerId}
              onChange={(e) => setCustomer(e.target.value)}
            >
              <option value="">选择客户</option>
              {customers.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            产品
            <select
              disabled={!!analysis}
              value={productId}
              onChange={(e) => setProduct(e.target.value)}
            >
              <option value="">选择产品</option>
              {products.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            已脱敏的客户正文
            <textarea
              data-testid="inquiry-body"
              readOnly={!!analysis}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <small>{[...text].length} / 12,000</small>
          {!analysis && (
            <>
              <button
                data-testid="inquiry-analyze"
                disabled={
                  !customerId ||
                  !productId ||
                  !text.trim() ||
                  [...text].length > 12000
                }
                onClick={() =>
                  act(async () => {
                    setManual(false);
                    try {
                      begin(
                        await request('/api/inquiry-analyses', 'POST', {
                          customerId,
                          productId,
                          inquiryText: text,
                        })
                      );
                    } catch (e) {
                      setManual(true);
                      throw e;
                    }
                  })
                }
              >
                AI 分析
              </button>
              {manual && (
                <button
                  disabled={
                    !customerId ||
                    !productId ||
                    !text.trim() ||
                    [...text].length > 12000
                  }
                  onClick={() => {
                    setError('');
                    begin({ fields: blank(), risks: [], followUpItems: [] });
                  }}
                >
                  保留原文，手工核实
                </button>
              )}
            </>
          )}
        </>
      )}
      {analysis && (
        <>
          <h2>核实采购条件</h2>
          {keys.map((k) => {
            const f = fields[k];
            return (
              <div
                key={k}
                data-testid="inquiry-field"
                data-field={
                  (
                    {
                      specification: 'spec',
                      paymentTerms: 'payment',
                      deliveryDate: 'delivery',
                    } as Partial<Record<Key, string>>
                  )[k] ?? k
                }
              >
                <label>
                  {labels[k]}
                  <input
                    value={f.value ?? ''}
                    onChange={(e) => change(k, { value: e.target.value })}
                  />
                </label>
                {k === 'quantity' && (
                  <label>
                    单位
                    <input
                      value={f.unit ?? ''}
                      onChange={(e) => change(k, { unit: e.target.value })}
                    />
                  </label>
                )}
                <small>
                  {
                    {
                      extracted: '原文已提取',
                      missing: '原文缺项',
                      needs_review: '原文需核实',
                    }[f.status]
                  }
                  {f.evidenceText && ' · ' + f.evidenceText}
                </small>
                {f.status === 'needs_review' && f.value != null && (
                  <label>
                    <input
                      type="checkbox"
                      checked={
                        f.resolution === 'accepted' || f.resolution === 'edited'
                      }
                      onChange={(e) =>
                        change(k, {
                          resolution: e.target.checked
                            ? 'accepted'
                            : 'unresolved',
                        })
                      }
                    />
                    已核实这个值
                  </label>
                )}
              </div>
            );
          })}
          {[...analysis.risks, ...analysis.followUpItems].map((s, i) => (
            <p key={i}>{s}</p>
          ))}
          <button
            data-testid="inquiry-confirm"
            disabled={!dirty || stale}
            onClick={() => act(save)}
          >
            确认并保存
          </button>
        </>
      )}
      {record && (
        <>
          <h2>商务回复</h2>
          <a
            aria-disabled={dirty || stale}
            href={
              dirty || stale
                ? undefined
                : '/api/inquiries/' + record.id + '/quote-defaults'
            }
          >
            查看已保存的报价预填
          </a>
          <label>
            语言
            <select
              data-testid="reply-tab"
              value={language}
              onChange={(e) => {
                if (edited && !confirm('切换语言会清除已编辑的草稿，继续吗？'))
                  return;
                setLanguage(e.target.value);
                setDraft(undefined);
                setEdited(false);
              }}
            >
              <option value="en" data-lang="en">
                English
              </option>
              <option value="de" data-lang="de">
                Deutsch
              </option>
            </select>
          </label>
          <button
            disabled={dirty || stale}
            onClick={() =>
              act(async () => {
                if (edited && !confirm('覆盖已编辑的草稿？')) return;
                setDraft(
                  await request(
                    '/api/inquiries/' + record.id + '/reply',
                    'POST',
                    { language, version: record.version }
                  )
                );
                setEdited(false);
              })
            }
          >
            生成草稿
          </button>
          {draft && (
            <>
              <p>
                {draft.mode === 'template' ? '本地模板' : '模型辅助编排'} ·{' '}
                {draft.language} · v{draft.version}
              </p>
              <label>
                主题
                <input
                  value={draft.subject}
                  onChange={(e) => {
                    setDraft({ ...draft, subject: e.target.value });
                    setEdited(true);
                  }}
                />
              </label>
              <label>
                正文
                <textarea
                  data-testid="reply-body"
                  rows={10}
                  value={draft.body}
                  onChange={(e) => {
                    setDraft({ ...draft, body: e.target.value });
                    setEdited(true);
                  }}
                />
              </label>
              <button
                data-testid="reply-copy"
                disabled={dirty || stale || draft.version !== record.version}
                onClick={() =>
                  act(async () => {
                    const current = await request(
                      '/api/inquiries/' + record.id,
                      'GET'
                    );
                    if (current.version !== draft.version) {
                      setStale(true);
                      throw new Error('询盘已有新版本，请重新核对后复制。');
                    }
                    await navigator.clipboard.writeText(
                      draft.subject + '\n\n' + draft.body
                    );
                    setNotice('已复制');
                  })
                }
              >
                复制主题和正文
              </button>
            </>
          )}
        </>
      )}
      {busy && (
        <p data-testid="loading-indicator" role="status">
          处理中…
        </p>
      )}
      {notice && (
        <p data-testid="save-success" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p data-testid="form-error" role="alert">
          {error}
        </p>
      )}
      {stale && (
        <button
          onClick={() => {
            if (confirm('重新加载会覆盖当前修改，继续吗？')) location.reload();
          }}
        >
          重新核对最新记录
        </button>
      )}
    </fieldset>
  );
}
