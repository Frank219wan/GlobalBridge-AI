import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { session } from '../../../lib/api';
import { readInquiry } from '../../../lib/inquiry-records.mjs';
import { RecordError } from '../../../modules/inquiry/records/confirmed.mjs';
import InquiryForm, { type Saved } from '../inquiry-form';

export default async function Detail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const current = await session();
  if (!current) redirect('/login');
  let r;
  try {
    r = await readInquiry(current.account.workspace.id, (await params).id);
  } catch (e) {
    if (e instanceof RecordError && e.status === 404) notFound();
    throw e;
  }
  const saved = {
    id: r.id,
    version: r.version,
    customerId: r.customerId,
    productId: r.productId,
    fields: r.fields,
    risks: r.risks,
    followUpItems: r.followUpItems,
  } as Saved;
  return (
    <section>
      <Link href="/inquiries">返回询盘列表</Link>
      <div className="bar"><h1>询盘详情</h1><Link href="/quotes">发起报价 →</Link></div>
      <InquiryForm key={r.id} customers={[]} products={[]} saved={saved} />
    </section>
  );
}
