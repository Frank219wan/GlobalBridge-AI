import { database } from './db.mjs';
const dailyLimit = 20;
export async function reserveCall(workspaceId: string) {
  const day = new Date().toISOString().slice(0, 10);
  const updated = await database().$executeRaw`
      INSERT INTO inquiry_quotas (workspace_id, day, calls)
      VALUES (${workspaceId}::uuid, ${day}::date, 1)
      ON CONFLICT (workspace_id, day) DO UPDATE
      SET calls = inquiry_quotas.calls + 1
      WHERE inquiry_quotas.calls < ${dailyLimit}
    `;
  return updated === 1;
}
