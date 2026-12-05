import Link from 'next/link';
import { redirect } from 'next/navigation';
import { session } from '../../../lib/api';
import { marketRepository } from '../../../lib/market-repository.mjs';

const formatDate = new Intl.DateTimeFormat('zh-CN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Shanghai',
});

export default async function SavedMarketReports({
  searchParams,
}: {
  searchParams: Promise<{ after?: string | string[] }>;
}) {
  const current = await session();
  if (!current) redirect('/login');

  const { after } = await searchParams;
  if (after !== undefined && (typeof after !== 'string' || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(after))) {
    redirect('/market/saved');
  }
  const { items, nextCursor } = await marketRepository.listRuns(
    current.account.workspace.id,
    after ?? null,
    true,
  );

  return (
    <>
      <div className="bar">
        <div>
          <small>{current.account.workspace.name}</small>
          <h1>已保存市场报告</h1>
          <Link href="/catalog">返回企业与产品资料</Link> · <Link href="/market">市场发现</Link>
        </div>
      </div>
      <section>
        {items.length ? (
          <ul>
            {items.map((report) => (
              <li key={report.id}>
                <Link href={'/market/' + report.id}>{report.countryCode} · {report.businessStatus}</Link>
                <span>{report.summary}</span>
                <span>
                  {report.provenance === 'MOCK' ? '模拟数据' : '真实来源'}
                  {report.savedAt && <> · 保存于 <time dateTime={report.savedAt.toISOString()}>{formatDate.format(report.savedAt)}（北京时间）</time></>}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p>{after ? '此页没有更多报告。' : '暂无已保存的市场报告。'}</p>
        )}
        {after && <Link href="/market/saved">返回第一页</Link>}
        {nextCursor && <> <Link href={'/market/saved?after=' + nextCursor}>下一页</Link></>}
      </section>
    </>
  );
}
