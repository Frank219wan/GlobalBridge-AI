// 配置一致性自检：核对应用运行期环境变量是否在 .env.example 声明、在 docker-compose 透传。
// 运行：node scripts/check-config.mjs
import { readFileSync } from 'node:fs';

const required = [
  'DATABASE_URL',
  'DEMO_USERNAME',
  'DEMO_PASSWORD',
  'DEMO_SEED_DATA',
  'DASHSCOPE_API_KEY',
  'INQUIRY_MODEL_ID',
  'INQUIRY_MODEL_BASE_URL',
  'APP_PUBLIC_ORIGIN',
  'SEARCH_INTELLIGENCE_MODE',
  'MARKET_LLM_ENABLED',
  'ZHIHU_ACCESS_SECRET',
  'EXA_API_KEY',
  'TAVILY_API_KEY',
  'MARKET_SOURCE_POLICIES_JSON',
  'INQUIRY_BASE_URL',
];

const env = readFileSync('.env.example', 'utf8');
const compose = readFileSync('docker-compose.yml', 'utf8');
const inEnv = (k) => new RegExp(`^${k}=`, 'm').test(env);
const inCompose = (k) => new RegExp(`${k}:`).test(compose);

let fail = 0;
for (const k of required) {
  if (k === 'DATABASE_URL') {
    // compose 下由 entrypoint.sh 用 POSTGRES_* 组装 DATABASE_URL
    if (!/POSTGRES_PASSWORD/.test(compose) || !/DATABASE_URL/.test(readFileSync('docker/entrypoint.sh', 'utf8'))) {
      console.log('MISS  DATABASE_URL: compose/entrypoint 未组装');
      fail++;
    }
    continue;
  }
  if (!inEnv(k)) {
    console.log('MISS  .env.example:', k);
    fail++;
  }
  if (!inCompose(k)) {
    console.log('MISS  docker-compose app.environment:', k);
    fail++;
  }
}

console.log(fail === 0 ? '✅ 配置自检通过：运行期关键变量均已声明与透传' : `❌ 配置自检失败 ${fail} 项`);
process.exit(fail === 0 ? 0 : 1);
