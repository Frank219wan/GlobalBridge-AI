import Link from 'next/link';
import { redirect } from 'next/navigation';
import { session } from '../../lib/api';
import { listInquiries } from '../../lib/inquiry-records.mjs';

export default async function InquiryList({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  const current = await session();
  if (!current) redirect('/login');
  const { items, nextCursor } = await listInquiries(
    current.account.workspace.id,
    (await searchParams).cursor
  );
  return (
    <section>
      <h1>已确认询盘</h1>
      <Link href="/catalog">企业与产品资料</Link> ·{' '}
      <Link href="/inquiries/new">新建询盘</Link>
      {items.length === 0 && <p>暂无已确认询盘。</p>}
      <ul>
        {items.map((item) => (
          <li key={item.id}>
            <Link href={'/inquiries/' + item.id}>
              {item.customer.name} · {item.product.name}
            </Link>
            <small>
              版本 {item.version} · {item.updatedAt.toISOString()}
            </small>
          </li>
        ))}
      </ul>
      {nextCursor && (
        <Link href={'?cursor=' + encodeURIComponent(nextCursor)}>下一页</Link>
      )}
    </section>
  );
}
