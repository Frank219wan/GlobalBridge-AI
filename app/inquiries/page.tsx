import { redirect } from 'next/navigation';
import Link from 'next/link';
import { session } from '../../lib/api';
import InquiryForm from './inquiry-form';

export default async function InquiryPage() {
  if (!await session()) redirect('/login');
  return <>
    <Link href="/catalog">返回企业与产品资料</Link>
    <section>
      <h1>外贸询盘分析</h1>
      <p>使用阿里云百炼分析询盘。请先移除联系人、电话和其他保密信息。</p>
      <InquiryForm />
    </section>
  </>;
}
