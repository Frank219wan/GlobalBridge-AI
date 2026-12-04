import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const envPath = new URL('./.env', import.meta.url);
const databaseUrl = process.env.DATABASE_URL?.trim() ||
  (existsSync(envPath) ? parseEnv(readFileSync(envPath, 'utf8')).DATABASE_URL?.trim() : undefined);

if (!databaseUrl) {
  throw new Error('Set DATABASE_URL in the environment or the project .env file.');
}

// Neon exposes the same endpoint directly when the hostname omits "-pooler".
const cliUrl = new URL(databaseUrl);
if (cliUrl.hostname.endsWith('.neon.tech')) {
  cliUrl.hostname = cliUrl.hostname.replace(/-pooler\./, '.');
}

export default {
  schema: 'prisma/schema.prisma',
  datasource: { url: cliUrl.href },
};
