import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
const [template, script, style, cases, examples, records, replyUi] = await Promise.all([
  read('./page.html'), read('./review.mjs'), read('./page.css'),
  read('../../../docs/engineering/inquiry/cases.json'), read('../../../docs/engineering/inquiry/api-examples.json'), read('./records-ui.mjs'), read('./reply-ui.mjs'),
]);
const { customerId, productId } = JSON.parse(examples).steps[0].body;
const data = JSON.stringify({ cases: JSON.parse(cases), customerId, productId }).replaceAll('<', '\\u003c');
const html = template.replace('/* DEMO_CSS */', () => style)
  .replace('/* DEMO_DATA */', () => data).replace('/* DEMO_SCRIPT */', () => script + '\n' + records + '\n' + replyUi + '\nstartRecords().catch(e => { $("message").textContent=e.message; $("listError").textContent=e.message; });');
const directory = new URL('../dist/', import.meta.url);
await mkdir(directory, { recursive: true });
const file = new URL('inquiry-demo.html', directory);
await writeFile(file, html);
console.log(fileURLToPath(file));
