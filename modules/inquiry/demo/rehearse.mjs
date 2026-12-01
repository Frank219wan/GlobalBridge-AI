import {mkdirSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {openRecords} from '../records/store.mjs';

const args = process.argv.slice(2);
if (args.length > 1 || (args.length && !/^[A-Za-z0-9_-]{1,40}$/.test(args[0]))) {
  throw new Error('用法：node demo/rehearse.mjs [场次名]。场次名可使用 1–40 个字母、数字、下划线或短横线。');
}
const session = args[0] || 'main';
const directory = new URL('../.demo-data/', import.meta.url);
mkdirSync(directory, {recursive:true});
process.env.INQUIRY_DEMO_DB = fileURLToPath(new URL('rehearsal-'+session+'.sqlite',directory));
process.env.INQUIRY_DEMO_PORT ||= '4392';
// This entry point is reproducible even on a workstation configured for live probes.
for (const key of ['DASHSCOPE_API_KEY','INQUIRY_MODEL_ID','INQUIRY_MODEL_BASE_URL']) delete process.env[key];

await import('./build.mjs');
const {steps} = JSON.parse(readFileSync(new URL('../../../docs/engineering/inquiry/api-examples.json',import.meta.url),'utf8'));
const create = steps.find(s=>s.method === 'POST' && s.path === '/api/inquiries');
const update = steps.find(s=>s.method === 'PATCH' && s.http === 200);
const store = openRecords(process.env.INQUIRY_DEMO_DB);
try {
  let {record} = store.create('local-c-demo','d12-reference-v1',create.body);
  if (record.version === 1) record = store.update('local-c-demo',record.id,update.body);
  console.log('排练场次 '+session+' · 合成询盘 / 本地模板');
  console.log('参考询盘 http://127.0.0.1:'+process.env.INQUIRY_DEMO_PORT+'/inquiries/'+record.id+' · v'+record.version);
} finally { store.close(); }
await import('../records/server.mjs');
