import type { ReactNode } from 'react';
import './style.css';
export const metadata = {title:'GlobalBridge AI · 产品资料'};
export default function Layout({children}:{children:ReactNode}) {
  return <html lang="zh-CN"><body><header>GlobalBridge AI</header><main>{children}</main></body></html>;
}
