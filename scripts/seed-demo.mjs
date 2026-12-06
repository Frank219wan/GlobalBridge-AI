import { database } from '../lib/db.mjs';
import { hashPassword } from '../lib/password.mjs';

const username = process.env.DEMO_USERNAME?.trim();
const password = process.env.DEMO_PASSWORD;
if (!username || !password || password.length < 12 || password.length > 256 || username.length > 100)
  throw new Error('Set DEMO_USERNAME and DEMO_PASSWORD (12–256 characters) locally.');

const db = database();

// 固定演示数据 ID（幂等 upsert 用）
const PRODUCT_ID = '11111111-1111-4111-8111-111111111111';
const CUSTOMER_ID = '22222222-2222-4222-8222-222222222222';
const INQUIRY_ID = '33333333-3333-4333-8333-333333333333';
const RUN_ID = '44444444-4444-4444-8444-444444444444';

const f = (value, status = 'extracted', evidenceText = '') => ({ value, status, evidenceText });

async function seedDemoData(workspaceId) {
  await db.company.upsert({
    where: { workspaceId },
    update: {},
    create: {
      workspaceId,
      name: '深圳智能家居传感器制造商（演示）',
      location: '深圳',
      mainBusiness: '智能家居传感器研发与制造',
      introduction: '演示用企业：面向德国市场的智能家居传感器制造商，产品覆盖门窗磁、温湿度等。',
    },
  });
  await db.product.upsert({
    where: { id: PRODUCT_ID },
    update: {},
    create: {
      id: PRODUCT_ID,
      workspaceId,
      name: '智能家居传感器 XS-100',
      modelNumber: 'XS-100',
      specifications: 'Zigbee 3.0 · ±0.1℃ · DC 3V',
      introduction: '门窗磁传感器，支持 Zigbee 3.0，电池供电。',
      unit: '件',
      unitPrice: '2.35',
      currency: 'EUR',
    },
  });
  await db.customer.upsert({
    where: { id: CUSTOMER_ID },
    update: {},
    create: {
      id: CUSTOMER_ID,
      workspaceId,
      productId: PRODUCT_ID,
      name: 'Münchner Sensor Handel GmbH',
      legalName: 'Münchner Sensor Handel GmbH',
      website: 'https://munich-sensor.example',
      countryCode: 'DE',
      business: '智能家居传感器经销商与系统集成商',
      customerOrigin: 'DEMO',
      verificationStatus: 'VERIFIED',
    },
  });
  await db.inquiry.upsert({
    where: { workspaceId_submitKey: { workspaceId, submitKey: 'demo-inquiry-1' } },
    update: {},
    create: {
      id: INQUIRY_ID,
      workspaceId,
      customerId: CUSTOMER_ID,
      productId: PRODUCT_ID,
      submitKey: 'demo-inquiry-1',
      digest: 'demo-digest',
      fields: {
        product: f('XS-100 智能家居传感器'),
        quantity: f('1000', 'extracted', 'We would like to order 1,000 units.'),
        specifications: f('Zigbee 3.0, battery powered'),
        destination: f('Germany'),
        delivery: f('', 'missing'),
        payment: f('T/T 30% deposit', 'needs_review'),
      },
      risks: [],
      followUpItems: [
        { text: '确认交期', kind: 'missing' },
        { text: '确认付款条件细节', kind: 'review' },
      ],
    },
  });
  // 一条已保存的演示市场报告（失败不阻断演示账户初始化）
  try {
    await db.marketRun.upsert({
      where: { id: RUN_ID },
      update: {},
      create: {
        id: RUN_ID,
        workspaceId,
        productId: PRODUCT_ID,
        countryCode: 'DE',
        provenance: 'MOCK',
        status: 'ok',
        businessStatus: 'LEADS_NEED_REVIEW',
        permissionStatus: 'UNKNOWN',
        providerStatuses: {},
        summary: '演示市场报告（Mock）：德国智能家居传感器需求与候选经销商。',
        marketIntelligence: {},
        savedAt: new Date(),
        searchedAt: new Date(),
      },
    });
  } catch (e) {
    console.error('[seed] demo market report skipped:', e.message);
  }
}

try {
  const account = await db.demoAccount.upsert({
    where: { username },
    update: {},
    create: { username, passwordHash: await hashPassword(password), workspace: { create: { name: username + ' 工作区' } } },
  });
  if (process.env.DEMO_INQUIRY_CUSTOMER === '1') {
    await db.customer.upsert({
      where: { id: account.workspaceId },
      update: {},
      create: { id: account.workspaceId, workspaceId: account.workspaceId, name: '演示客户', customerOrigin: 'DEMO' },
    });
  }
  if (process.env.DEMO_SEED_DATA === '1') {
    try {
      await seedDemoData(account.workspaceId);
      console.log('Demo data (company/product/customer/inquiry) seeded.');
    } catch (e) {
      console.error('[seed] demo data skipped:', e.message);
    }
  }
  console.log('Demo account is ready.');
} finally {
  await db.$disconnect();
}
