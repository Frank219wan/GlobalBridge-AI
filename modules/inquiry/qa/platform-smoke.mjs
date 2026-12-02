// Run against an isolated loopback platform instance and its disposable PostgreSQL database.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { database } from '../../../lib/db.mjs';
import { hashPassword } from '../../../lib/password.mjs';
const base = new URL(process.env.INQUIRY_QA_ORIGIN);
assert.equal(base.hostname, '127.0.0.1');
assert.equal(new URL(process.env.DATABASE_URL).hostname, '127.0.0.1');
const db = database();
const sample = JSON.parse(
  readFileSync(
    new URL(
      '../../../docs/engineering/inquiry/api-examples.json',
      import.meta.url
    )
  )
).steps[1].body;
async function call(path, method = 'GET', body, cookie = '', extra = {}) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: { cookie, 'Content-Type': 'application/json', ...extra },
    body: body ? JSON.stringify(body) : undefined,
  });
  return {
    status: response.status,
    data: await response.json(),
    cookie: response.headers.get('set-cookie')?.split(';')[0],
  };
}
async function account() {
  const username = 'qa-' + randomUUID(),
    password = randomUUID();
  const a = await db.demoAccount.create({
    data: {
      username,
      passwordHash: await hashPassword(password),
      workspace: { create: { name: username } },
    },
  });
  const login = await call('/api/session', 'POST', { username, password });
  assert.equal(login.status, 200);
  return { w: a.workspaceId, cookie: login.cookie };
}
try {
  const root = '/api/inquiries';
  assert.equal((await call(root)).status, 401);
  const a = await account(),
    b = await account();
  const customer = await db.customer.create({
    data: { workspaceId: a.w, name: 'QA Customer' },
  });
  const company = await call(
    '/api/company',
    'PUT',
    { name: 'QA Company', version: 0 },
    a.cookie
  );
  assert.equal(company.status, 200);
  const product = await call(
    '/api/products',
    'POST',
    { name: 'Smart Home Sensor', specifications: 'KNX', introduction: 'Building automation', unit: 'Stück', unitPrice: '2.35', currency: 'EUR' },
    a.cookie
  );
  assert.equal(product.status, 201);
  const input = {
    ...sample,
    customerId: customer.id,
    productId: product.data.id,
  };
  if (process.env.INQUIRY_QA_MARKET_MOCK === '1') {
    const legacy = await call('/api/customers/' + customer.id, 'GET', undefined, a.cookie);
    assert.equal(legacy.status, 200);
    assert.deepEqual(legacy.data.evidence, []);
    const run = await call('/api/market-runs', 'POST', {productId: product.data.id, countryCode: 'DE'}, a.cookie);
    assert.equal(run.status, 201);
    assert.equal(run.data.provenance, 'MOCK');
    const candidate = run.data.candidates.find(c => c.recommendationStatus === 'RECOMMENDED');
    assert.ok(candidate);
    const imported = await call('/api/customers', 'POST', {runId: run.data.runId, candidateId: candidate.id}, a.cookie);
    assert.equal(imported.status, 201);
    assert.equal(imported.data.productId, product.data.id);
    input.customerId = imported.data.id;
    const handoff = await fetch(new URL('/customers/' + input.customerId, base), {headers: {cookie: a.cookie}});
    assert.equal(handoff.status, 200);
    const html = await handoff.text();
    assert.ok(html.includes('customerId=' + input.customerId + '&amp;productId=' + input.productId));
  }
  const header = { 'Idempotency-Key': randomUUID() };
  const create = () => call(root, 'POST', input, a.cookie, header);
  const pair = await Promise.all([create(), create()]);
  assert.deepEqual(pair.map((r) => r.status).sort(), [200, 201]);
  const id = pair[0].data.id;
  assert.equal(pair[1].data.id, id);
  const url = root + '/' + id;
  assert.equal((await call(root, 'POST', input, b.cookie, header)).status, 404);
  assert.equal(
    (
      await call(
        root,
        'POST',
        { ...input, risks: ['changed'] },
        a.cookie,
        header
      )
    ).status,
    409
  );
  assert.equal((await call(url, 'GET', undefined, b.cookie)).status, 404);
  assert.equal(
    (await call(root, 'GET', undefined, b.cookie)).data.items.length,
    0
  );
  const patch = {
    version: 1,
    fields: { quantity: { ...input.fields.quantity, value: 1250 } },
  };
  assert.equal((await call(url, 'PATCH', patch, b.cookie)).status, 404);
  assert.equal((await call(url, 'PATCH', patch, a.cookie)).status, 200);
  assert.equal((await call(url, 'PATCH', patch, a.cookie)).status, 409);
  const prefill = (
    await call(url + '/quote-defaults', 'GET', undefined, a.cookie)
  ).data;
  assert.deepEqual(
    [
      prefill.version,
      prefill.quantity,
      prefill.unitPrice,
      prefill.currency,
      prefill.companyId,
    ],
    [2, 1250, '2.35', 'EUR', company.data.id]
  );
  for (const language of ['en', 'de']) {
    const result = await call(
      url + '/reply',
      'POST',
      { language, version: 2 },
      a.cookie
    );
    assert.equal(result.status, 200);
    assert.equal(result.data.version, 2);
    assert.equal(result.data.mode, 'template');
    assert.ok(
      result.data.body.includes(
        language === 'en' ? '1,250 units' : '1.250 Stück'
      )
    );
  }
  assert.equal(
    (
      await call(
        url + '/reply',
        'POST',
        { language: 'en', version: 1 },
        a.cookie
      )
    ).status,
    409
  );
  await call(
    url,
    'PATCH',
    {
      version: 2,
      fields: { quantity: { ...patch.fields.quantity, unit: 'cartons' } },
    },
    a.cookie
  );
  assert.equal(
    (await call(url + '/quote-defaults', 'GET', undefined, a.cookie)).data
      .unitPrice,
    null
  );
  assert.equal(
    (
      await call(
        '/api/inquiry-analyses',
        'POST',
        {
          customerId: customer.id,
          productId: product.data.id,
          inquiryText: 'test',
        },
        b.cookie
      )
    ).status,
    404
  );
  console.log(
    'PASS authenticated PostgreSQL workflow: scoped references, concurrent idempotency, isolation, version conflicts, catalogue pricing and bilingual replies.'
  );
} finally {
  await db.$disconnect();
}
