import { redirect } from 'next/navigation';
import Link from 'next/link';
import { session } from '../../../lib/api';
import { database } from '../../../lib/db.mjs';
import InquiryForm from '../inquiry-form';

export default async function InquiryPage({
  searchParams,
}: {
  searchParams: Promise<{ customerId?: string; productId?: string }>;
}) {
  const current = await session();
  if (!current) redirect('/login');
  const initial = await searchParams;
  const workspaceId = current.account.workspace.id;
  const db = database();
  const select = { id: true, name: true } as const;
  const orderBy = [{ name: 'asc' }, { id: 'asc' }] as const;
  const [customers, products] = await Promise.all([
    db.customer.findMany({
      where: { workspaceId },
      select,
      orderBy: [...orderBy],
    }),
    db.product.findMany({
      where: { workspaceId, archivedAt: null },
      select,
      orderBy: [...orderBy],
    }),
  ]);
  return (
    <>
      <Link href="/inquiries">返回询盘列表</Link>
      <section>
        <h1>外贸询盘分析</h1>
        <p>使用阿里云百炼分析询盘。请先移除联系人、电话和其他保密信息。</p>
        {customers.length && products.length ? (
          <InquiryForm
            customers={customers}
            products={products}
            initial={{
              customerId: customers.find((c) => c.id === initial.customerId)
                ?.id,
              productId: products.find((p) => p.id === initial.productId)?.id,
            }}
          />
        ) : (
          <p>请先为当前工作区准备客户和产品资料。</p>
        )}
      </section>
    </>
  );
}
