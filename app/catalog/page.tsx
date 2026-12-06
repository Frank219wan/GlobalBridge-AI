import Link from 'next/link';
import {redirect} from 'next/navigation';
import { session } from '../../lib/api';
import { database } from '../../lib/db.mjs';
import Form from '../form';

export default async function Catalog({searchParams}:{searchParams:Promise<{after?:string}>}) {
  const current=await session();
  if(!current) redirect('/login');
  const workspaceId=current.account.workspace.id;
  const {after}=await searchParams;
  if(after && !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(after)) redirect('/catalog');
  const db=database();
  const [company,rows,savedReportCount]=await Promise.all([
    db.company.findUnique({where:{workspaceId}}),
    db.product.findMany({where:{workspaceId,archivedAt:null,...(after?{id:{gt:after}}:{})},orderBy:{id:'asc'},take:21}),
    db.marketRun.count({where:{workspaceId,savedAt:{not:null}}})
  ]);
  return <><div className="bar"><div><small>{current.account.workspace.name}</small><h1>企业与产品资料</h1><Link href="/inquiries">外贸询盘分析</Link> · <Link href="/market">市场发现</Link> · <Link href="/customers">客户管理</Link></div>
    <Form url="/api/session" method="DELETE" label="退出登录"/></div>
    <section>
      <h2>市场报告</h2>
      <p>已保存 {savedReportCount} 份</p>
      <Link href="/market/saved">查看已保存市场报告</Link>
    </section>
    <div className="grid"><section><h2>企业资料</h2><Form url="/api/company" method="PUT" label="保存企业资料">
      <input type="hidden" name="version" value={company?.version??0}/>
      <label>企业名称<input name="name" required maxLength={160} defaultValue={company?.name}/></label>
      <label>所在地<input name="location" defaultValue={company?.location??''}/></label>
      <label>主营业务<input name="mainBusiness" defaultValue={company?.mainBusiness??''}/></label>
      <label>企业简介<textarea name="introduction" defaultValue={company?.introduction??''}/></label>
    </Form></section><section><h2>添加产品</h2>{company?<Form url="/api/products" method="POST" label="保存产品">
      <label>产品名称<input name="name" required maxLength={160}/></label>
      <div className="pair"><label>型号<input name="modelNumber"/></label><label>单位<input name="unit" placeholder="件" required maxLength={40}/></label></div>
      <label>规格<input name="specifications"/></label><label>产品简介<textarea name="introduction"/></label>
      <div className="pair"><label>单价（选填）<input name="unitPrice" inputMode="decimal"/></label><label>币种<input name="currency" placeholder="如 USD" maxLength={3}/></label></div>
    </Form>:<p>保存企业资料后，即可添加产品。</p>}</section></div>
    <section><h2>已保存的产品</h2>{rows.length?<ul>{rows.slice(0,20).map(p=><li key={p.id}><strong>{p.name}</strong>
      <span>{[p.modelNumber,p.specifications,p.introduction].filter(Boolean).join(' · ')}</span>
      <span>{p.unitPrice==null?'单价待补充':p.currency+' '+p.unitPrice.toFixed(2)} / {p.unit}</span>
      <details><summary>编辑 / 归档</summary>
        <Form url={'/api/products/'+p.id} method="PATCH" label="保存修改">
          <input type="hidden" name="version" value={p.version}/>
          <label>产品名称<input name="name" required maxLength={160} defaultValue={p.name}/></label>
          <div className="pair"><label>型号<input name="modelNumber" defaultValue={p.modelNumber??''}/></label><label>单位<input name="unit" required maxLength={40} defaultValue={p.unit}/></label></div>
          <label>规格<input name="specifications" defaultValue={p.specifications??''}/></label>
          <label>产品简介<textarea name="introduction" defaultValue={p.introduction??''}/></label>
          <div className="pair"><label>单价（选填）<input name="unitPrice" inputMode="decimal" defaultValue={p.unitPrice==null?'':p.unitPrice.toFixed(2)}/></label><label>币种<input name="currency" maxLength={3} defaultValue={p.currency??''}/></label></div>
        </Form>
        <Form url={'/api/products/'+p.id} method="DELETE" label="归档产品"/>
      </details></li>)}</ul>:<p>本页暂无产品。</p>}
      {after&&<Link href="/catalog">返回首页</Link>} {rows.length>20&&<Link href={'/catalog?after='+rows[19].id}>下一页</Link>}
    </section></>;
}
