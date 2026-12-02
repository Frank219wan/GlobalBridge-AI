import { database } from '../lib/db.mjs';
import { hashPassword } from '../lib/password.mjs';
const username = process.env.DEMO_USERNAME?.trim();
const password = process.env.DEMO_PASSWORD;
if (!username || !password || password.length < 12 || password.length > 256 || username.length > 100)
  throw new Error('Set DEMO_USERNAME and DEMO_PASSWORD (12–256 characters) locally.');
const db = database();
try {
  const account = await db.demoAccount.upsert({
    where: { username }, update: {},
    create: { username, passwordHash: await hashPassword(password),
      workspace: { create: { name: username + ' 工作区' } } }
  });
  if (process.env.DEMO_INQUIRY_CUSTOMER === '1') {
    await db.customer.upsert({
      where: { id: account.workspaceId },
      update: {},
      create: { id: account.workspaceId, workspaceId: account.workspaceId, name: '演示客户', customerOrigin: 'DEMO' }
    });
  }
  console.log('Demo account is ready.');
} finally { await db.$disconnect(); }
