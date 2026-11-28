import { generateReply } from './reply.mjs';
import { InquiryError } from '../model.mjs';
import { quoteDefaults } from './quote-defaults.mjs';
import { createServer } from 'node:http';
import { readFileSync, mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { openRecords, RecordError } from './store.mjs';

const port = Number(process.env.INQUIRY_DEMO_PORT || 4376);
const host = '127.0.0.1';
const origin = 'http://' + host + ':' + port;
const dir = new URL('../.demo-data/',import.meta.url);
mkdirSync(dir,{recursive:true});
const store = openRecords(process.env.INQUIRY_DEMO_DB || fileURLToPath(new URL('inquiries.sqlite',dir)));
const html = readFileSync(new URL('../dist/inquiry-demo.html',import.meta.url));
const sample = JSON.parse(readFileSync(new URL('../../../docs/engineering/inquiry/api-examples.json',import.meta.url))).steps[0].body;
// Standalone loopback demo only. A's deployed routes must derive this value from a session.
const workspace = 'local-c-demo';
async function jsonBody(req) {
  let bytes=0; const chunks=[];
  for await (const chunk of req) {
    bytes+=chunk.length;
    if(bytes>128*1024) throw new RecordError(422,'TOO_LARGE','请求过长。');
    chunks.push(chunk);
  }
  try {return JSON.parse(Buffer.concat(chunks).toString());} catch {throw new RecordError(422,'INVALID_JSON','需要 JSON 正文。');}
}
createServer(async(req,res)=>{
  const requestId=randomUUID();
  res.setHeader('cache-control','no-store');
  function json(status,body) {res.writeHead(status,{'content-type':'application/json; charset=utf-8'});res.end(JSON.stringify(body));}
  try {
    if(req.headers.host!==host+':'+port || (req.headers.origin && req.headers.origin!==origin))
      throw new RecordError(403,'FORBIDDEN','仅供本机演示。');
    const url=new URL(req.url,origin);
    if(req.method==='GET' && /^\/(?:inquiries(?:\/(?:new|[a-f\d-]{36}))?)?$/.test(url.pathname)) {
      res.writeHead(200,{'content-type':'text/html; charset=utf-8'});return res.end(html.toString().replace('<html lang=', '<html data-records="local" lang='));
    }
    const reply = /^\/api\/inquiries\/([a-f\d-]{36})\/reply$/.exec(url.pathname);
    if (reply) {
      if (req.method !== 'POST') throw new RecordError(405,'METHOD_NOT_ALLOWED','需要 POST。');
      if (!req.headers['content-type']?.startsWith('application/json')) throw new RecordError(422,'INVALID_INPUT','需要 JSON 请求。');
      return json(200,await generateReply(()=>store.get(workspace,reply[1]),await jsonBody(req)));
    }
    const prefill = /^\/api\/inquiries\/([a-f\d-]{36})\/quote-defaults$/.exec(url.pathname);
    if (prefill && req.method === 'GET') return json(200,quoteDefaults(store.get(workspace,prefill[1])));
    const match=/^\/api\/inquiries(?:\/([a-f\d-]{36}))?$/.exec(url.pathname);
    if(!match) throw new RecordError(404,'NOT_FOUND','路径不存在。');
    const id=match[1];
    if(req.method==='GET') return json(200,id?store.get(workspace,id):store.list(workspace,url.searchParams.get('cursor')));
    if(!req.headers['content-type']?.startsWith('application/json')) throw new RecordError(422,'INVALID_INPUT','需要 JSON 请求。');
    const body=await jsonBody(req);
    if (!body || typeof body !== 'object' || ['workspaceId','inquiryText'].some(k=>Object.hasOwn(body,k)))
      throw new RecordError(422,'INVALID_INPUT','仅接收核实字段。');
    if(req.method==='POST' && !id) {
      if(body.customerId!==sample.customerId || body.productId!==sample.productId) throw new RecordError(404,'NOT_FOUND','本地客户或产品不存在。');
      const result=store.create(workspace,req.headers['idempotency-key'],body);
      return json(result.created?201:200,result.record);
    }
    if(req.method==='PATCH' && id) return json(200,store.update(workspace,id,body));
    throw new RecordError(405,'METHOD_NOT_ALLOWED','请求方式不支持。');
  } catch(error) {
    const known=error instanceof RecordError || error instanceof InquiryError;
    json(known?error.status:500,{message:known?error.message:'处理失败。',code:known?error.code:'INTERNAL_ERROR',requestId});
  }
}).listen(port,host,()=>console.log(origin+'/inquiries'));
