import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const databaseUrl = process.env.DATABASE_URL?.trim() ||
  parseEnv(readFileSync(new URL('./.env', import.meta.url), 'utf8')).DATABASE_URL?.trim();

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
