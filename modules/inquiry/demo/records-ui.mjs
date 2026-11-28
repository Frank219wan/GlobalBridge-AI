// Embedded only in the demo HTML. The localhost server explicitly enables record storage.
const durable = document.documentElement.dataset.records === 'local';
let submitKey = crypto.randomUUID();
let savedRecord = null;
async function api(path, options) {
  let response, body;
  try { response = await fetch(path,options); }
  catch { throw new Error('网络连接中断，输入已保留，请重试。'); }
  try { body = await response.json(); }
  catch { throw new Error('服务响应无法读取，请重试。'); }
  if (!response.ok) {
    const label = body?.message || '无法访问询盘记录。';
    const error = new Error(label + (body?.requestId ? ' 请求编号 ' + body.requestId : ''));
    error.status = response.status;
    throw error;
  }
  return body;
}
async function saveReviewed(fields) {
  const dataToSave = savedRecord ? {version:savedRecord.version, fields}
    : {customerId:data.customerId, productId:data.productId, fields, risks:analysis.risks, followUpItems:analysis.followUpItems};
  const saved = await api(savedRecord ? '/api/inquiries/'+savedRecord.id : '/api/inquiries', {
    method:savedRecord?'PATCH':'POST', headers:{'Content-Type':'application/json','Idempotency-Key':submitKey}, body:JSON.stringify(dataToSave)
  });
  history.replaceState(null,'','/inquiries/'+saved.id);
  savedRecord = saved;
  return saved;
}
async function startRecords() {
  if (!durable) return;
  $('navRecords').hidden=false;
  $('confirm').textContent='确认并保存询盘';
  const path=location.pathname;
  if (path==='/inquiries' || path==='/') {
    document.querySelector('.layout').hidden=true;
    document.querySelector('h1').textContent='已确认询盘';
    document.querySelector('.intro').textContent='打开一条记录，核对已保存字段和交接数量。';
    const list=$('recordsList'); list.hidden=false;
    let cursor=null;
    async function loadPage() {
      $('more').disabled=true;
      try {
        const result=await api('/api/inquiries'+(cursor?'?cursor='+encodeURIComponent(cursor):''));
        for (const record of result.items) {
          const line=element('p'), a=element('a',record.fields.product.value || '产品待补充');
          a.href='/inquiries/'+record.id;
          line.append(a,' · '+(record.fields.quantity.value??'数量待补')+' '+(record.fields.quantity.unit??'')+
            ' · v'+record.version+' · '+new Date(record.updatedAt).toLocaleString()); $('rows').append(line);
        }
        if (!result.items.length && !cursor) $('rows').textContent='暂无已确认询盘。';
        cursor=result.nextCursor; $('more').hidden=!cursor;
      } finally { $('more').disabled=false; }
    }
    $('more').onclick=()=>loadPage().catch(e=>{ $('listError').textContent=e.message; });
    await loadPage();
  } else if (path!=='/inquiries/new') {
    $('analyze').hidden=true; $('sample').disabled=true; input.readOnly=true; input.value=''; count();
    const record=await api('/api'+path);
    savedRecord=record;
    showReview({fields:record.fields, risks:record.risks, followUpItems:record.followUpItems},false);
    document.querySelector('.source > h2').textContent='已保存询盘';
    document.querySelector('.source > .muted').textContent='原文仅在首次录入时可见。';
    $('restart').hidden=true;
    $('message').textContent='已读取保存版本 v'+record.version+'。修改后可再次保存。';
    handoff={id:record.id,version:record.version,snapshot:JSON.stringify(record.fields)};
    renderTransfer(record.fields,record.version);
  }
}
