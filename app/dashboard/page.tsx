import Link from "next/link";
import { redirect } from "next/navigation";
import { session } from "../../lib/api";
import { database } from "../../lib/db.mjs";

// 报价为演示工作区（D 模块单演示工作区）
const QUOTE_WORKSPACE = "ws_demo_de";

export default async function Dashboard() {
  const current = await session();
  if (!current) redirect("/login");
  const workspaceId = current.account.workspace.id;
  const db = database();

  const [company, productCount, customerCount, inquiryCount, quoteCount, savedReports, recentCustomers, recentInquiries, recentQuotes] =
    await Promise.all([
      db.company.findUnique({ where: { workspaceId }, select: { name: true } }),
      db.product.count({ where: { workspaceId, archivedAt: null } }),
      db.customer.count({ where: { workspaceId } }),
      db.inquiry.count({ where: { workspaceId } }),
      db.quote.count({ where: { workspaceId: QUOTE_WORKSPACE } }),
      db.marketRun.count({ where: { workspaceId, savedAt: { not: null } } }),
      db.customer.findMany({ where: { workspaceId }, orderBy: { updatedAt: "desc" }, take: 5, select: { id: true, name: true } }),
      db.inquiry.findMany({
        where: { workspaceId },
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: { id: true, version: true, customer: { select: { name: true } }, product: { select: { name: true } } },
      }),
      db.quote.findMany({
        where: { workspaceId: QUOTE_WORKSPACE },
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: { id: true, no: true, status: true, title: true },
      }),
    ]);

  const stats = [
    { label: "产品", value: productCount, href: "/catalog" },
    { label: "市场报告（已保存）", value: savedReports, href: "/market/saved" },
    { label: "客户", value: customerCount, href: "/customers" },
    { label: "询盘", value: inquiryCount, href: "/inquiries" },
    { label: "报价（演示）", value: quoteCount, href: "/quotes" },
  ];

  return (
    <>
      <div className="bar">
        <div>
          <small>{current.account.workspace.name}</small>
          <h1>业务仪表盘</h1>
        </div>
        <div>
          <Link href="/catalog">企业与产品</Link> · <Link href="/market">市场发现</Link> · <Link href="/customers">
            客户
          </Link>{" "}
          · <Link href="/inquiries">询盘</Link> · <Link href="/quotes">报价</Link>
        </div>
      </div>

      {!company && (
        <section>
          <p role="alert">工作区尚未录入企业资料，请先前往 <Link href="/catalog">企业与产品</Link> 录入。</p>
        </section>
      )}

      <section>
        <h2>业务概览</h2>
        <div className="grid">
          {stats.map((s) => (
            <Link key={s.label} href={s.href}>
              <strong>{s.value}</strong>
              <span>{s.label}</span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <h2>最近客户</h2>
        {recentCustomers.length ? (
          <ul>
            {recentCustomers.map((c) => (
              <li key={c.id}>
                <Link href={"/customers/" + c.id}>{c.name}</Link>
              </li>
            ))}
          </ul>
        ) : (
          <p>暂无客户。</p>
        )}
      </section>

      <section>
        <h2>最近询盘</h2>
        {recentInquiries.length ? (
          <ul>
            {recentInquiries.map((i) => (
              <li key={i.id}>
                <Link href={"/inquiries/" + i.id}>
                  {i.customer?.name ?? "客户"} · {i.product?.name ?? "产品"} · v{i.version}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p>暂无询盘。</p>
        )}
      </section>

      <section>
        <h2>最近报价（演示）</h2>
        {recentQuotes.length ? (
          <ul>
            {recentQuotes.map((q) => (
              <li key={q.id}>
                <Link href="/quotes">{q.no}</Link> <span>{q.status} · {q.title}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p>暂无报价。</p>
        )}
      </section>
    </>
  );
}
