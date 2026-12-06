import type { ReactNode } from 'react';
import Link from 'next/link';
import { session } from '../lib/api';
import './style.css';

export const metadata = {title: 'GlobalBridge AI'};
export default async function Layout({children}: {children: ReactNode}) {
  const current = await session();
  return <html lang="zh-CN"><body><header className="workspace-header">
    <span>GlobalBridge AI</span>{current && <><Link href="/quotes">报价</Link><Link href="/assistant">问问助手</Link></>}
  </header><main>{children}</main></body></html>;
}
