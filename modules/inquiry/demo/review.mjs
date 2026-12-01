const data = JSON.parse(document.getElementById('data').textContent);
const $ = id => document.getElementById(id);
const fieldInfo = {
  product: ['产品要求', 'product'], quantity: ['采购数量', 'quantity'],
  specification: ['技术规格', 'spec'], destination: ['交货目的地', 'destination'],
  deliveryDate: ['交期', 'delivery'], paymentTerms: ['付款条件', 'payment'],
};
const statusNames = { extracted: '已提取', missing: '待补充', needs_review: '需核实' };
const input = $('source');
let analysis, handoff, selection, originalSource, manual = false, dirty = false;
const controls = new Map();

function element(tag, text, css) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (css) el.className = css;
  return el;
}
function count() {
  $('count').textContent = [...input.value].length.toLocaleString() + ' / 12,000';
}
function choose() {
  selection = $('sample').value;
  originalSource = data.cases.find(row => row.id === selection)?.inquiryText ?? '';
  input.value = originalSource;
  $('message').textContent = '';
  $('manual').hidden = true;
  count();
}
$('sample').onchange = () => {
  if (input.value !== originalSource && !window.confirm('切换样例会替换当前正文，继续吗？')) {
    $('sample').value = selection;
    return;
  }
  choose();
};
input.oninput = () => { count(); $('message').textContent = ''; $('manual').hidden = true; };

function editBox(id, value) {
  const box = document.createElement('input');
  box.id = id;
  box.value = value ?? '';
  box.autocomplete = 'off';
  return box;
}
function fieldRow(key, field) {
  const [label, hook] = fieldInfo[key];
  const row = element('div', undefined, 'field');
  row.dataset.testid = 'inquiry-field';
  row.dataset.field = hook;
  const head = element('div', undefined, 'field-head');
  const title = element('label', label);
  const box = editBox('edit-' + key, field.value);
  title.htmlFor = box.id;
  const badge = element('span', manual ? '手工录入' : statusNames[field.status], 'status ' + field.status);
  head.append(title, badge);
  row.append(head);
  let unit, accept;
  if (key === 'quantity') {
    box.inputMode = 'numeric';
    const group = element('div', undefined, 'quantity');
    const qtyLabel = element('label', '数量');
    const unitLabel = element('label', '单位');
    unit = editBox('edit-unit', field.unit);
    qtyLabel.append(box); unitLabel.append(unit); group.append(qtyLabel, unitLabel); row.append(group);
  } else row.append(box);
  const evidence = field.evidenceText ? '原文依据  ·  ' + field.evidenceText
    : savedRecord ? '此记录仅保留已核实字段。' : manual ? '请根据客户正文或后续沟通填写。' : '原文未提供此项，可补充或留待追问。';
  row.append(element('p', evidence, 'evidence'));
  if (field.status === 'needs_review' && field.value !== null) {
    const confirm = element('label', undefined, 'check');
    accept = document.createElement('input');
    accept.type = 'checkbox';
    accept.checked = Boolean(savedRecord && field.resolution !== 'unresolved');
    confirm.append(accept, ' 已核实原文中的待确认值');
    row.append(confirm);
  }
  controls.set(key, { box, unit, accept, badge });
  return row;
}
function showReview(result, isManual) {
  analysis = result;
  manual = isManual;
  dirty = false;
  controls.clear();
  $('fields').replaceChildren(...Object.keys(fieldInfo).map(key => fieldRow(key, result.fields[key])));
  const notes = [...result.risks, ...result.followUpItems];
  $('hintList').replaceChildren(...notes.map(text => element('li', text)));
  $('hints').hidden = !notes.length;
  $('hintTitle').textContent = '风险与建议追问';
  $('summary').textContent = isManual ? '手动核实' : '样例分析结果';
  $('empty').hidden = true;
  $('review').hidden = false;
  input.readOnly = true;
  $('sample').disabled = true;
  $('analyze').hidden = $('manual').hidden = true;
  $('restart').hidden = false;
  $('confirm').disabled = false;
  $('message').textContent = isManual ? '已保留正文，请填写已核实的采购条件。' : '已载入样例结果，可以逐项修订。';
}
function validSource() {
  if (!input.value.trim() || [...input.value].length > 12000) {
    $('message').textContent = '请输入 1 至 12,000 个字符，正文已保留。';
    return false;
  }
  return true;
}
$('analyze').onclick = () => {
  if (!validSource()) return;
  const found = data.cases.find(row => row.inquiryText === input.value.trim());
  if (found) showReview(found.expected, false);
  else {
    $('message').textContent = '正文与三份离线样例均不匹配。可以修改后重试，或保留正文手动核实。';
    $('manual').hidden = false;
  }
};
$('manual').onclick = () => {
  if (!validSource()) return;
  const fields = Object.fromEntries(Object.keys(fieldInfo).map(key => [key, {
    value: null, status: 'missing', evidenceText: null, ...(key === 'quantity' ? { unit: null } : {}),
  }]));
  showReview({ fields, risks: [], followUpItems: [] }, true);
};
$('restart').onclick = () => {
  if ((dirty || handoff) && !window.confirm('重新录入会清除本次修订和交接预览，保留原文。继续吗？')) return;
  if (savedRecord) { location.assign('/inquiries/new'); return; }
  submitKey = crypto.randomUUID();
  analysis = handoff = undefined;
  dirty = false;
  controls.clear();
  $('review').hidden = $('handoff').hidden = $('hints').hidden = $('restart').hidden = true;
  $('empty').hidden = $('analyze').hidden = input.readOnly = $('sample').disabled = false;
  $('summary').textContent = '待分析';
  $('message').textContent = $('validation').textContent = '';
  input.focus();
};
$('review').oninput = event => {
  const badge = event.target.closest('.field')?.querySelector('.status');
  if (badge) { badge.textContent = '待确认修订'; badge.className = 'status needs_review'; }
  dirty = true;
  $('handoff').hidden = true;
  $('replyPanel').hidden = true;
  $('validation').textContent = '';
  $('confirm').disabled = false;
  $('summary').textContent = '待确认修订';
};

function currentFields() {
  const fields = {};
  for (const [key, { box, unit, accept }] of controls) {
    const initial = analysis.fields[key];
    let value = box.value.trim() || null;
    let unitValue = unit?.value.trim() || null;
    if (key === 'quantity' && value !== null) {
      if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) {
        box.focus(); throw new Error('采购数量必须是可精确表示的正整数。');
      }
      if (!unitValue) { unit.focus(); throw new Error('请补充数量单位，再确认交接。'); }
      value = Number(value);
    }
    const changed = value !== initial.value || (key === 'quantity' && unitValue !== initial.unit);
    const resolved = value !== null && (changed || (accept ? accept.checked : initial.status === 'extracted' || initial.resolution === 'edited' || initial.resolution === 'accepted'));
    if (!resolved) { value = null; unitValue = null; }
    fields[key] = { value, status: initial.status, resolution: resolved ? (changed ? 'edited' : initial.resolution === 'edited' ? 'edited' : 'accepted') : 'unresolved',
      evidenceText: null, ...(key === 'quantity' ? { unit: unitValue } : {}) };
  }
  return fields;
}
$('review').onsubmit = async event => {
  event.preventDefault();
  let fields;
  try { fields = currentFields(); }
  catch (error) { $('validation').textContent = error.message; return; }
  const snapshot = JSON.stringify(fields);
  if (durable) {
    const layout = document.querySelector('.layout');
    if (layout.inert) return;
    layout.inert = true;
    try {
      const record = await saveReviewed(fields);
      handoff = {id:record.id,version:record.version,snapshot};
      renderTransfer(record.fields,record.version);
      $('message').textContent='已保存，可从询盘列表重新打开。';
    } catch (error) { $('validation').textContent=error.message; }
    finally { layout.inert=false; }
    return;
  }
  const version = handoff ? handoff.version + Number(handoff.snapshot !== snapshot) : 1;
  handoff = { id: handoff?.id ?? crypto.randomUUID(), version, snapshot };
  renderTransfer(fields,version);
};
function renderTransfer(fields,version) {
  const resolutions = {edited:'已修订', accepted:'已确认', unresolved:'待核实'};
  const provenance = {extracted:'原文已提取', missing:'原文缺项', needs_review:'原文需核实'};
  for (const [key, field] of Object.entries(fields)) {
    const {badge} = controls.get(key);
    badge.textContent = resolutions[field.resolution] + ' · ' + (manual ? '手工录入' : provenance[field.status]);
    badge.className = field.resolution === 'unresolved' ? 'status needs_review' : 'status';
  }
  $('hintTitle').textContent = '初次分析时的风险与追问';
  if (durable) {
    showReplyPanel(version);
    $('quoteDefaults').href='/api/inquiries/'+handoff.id+'/quote-defaults';
    $('quoteDefaults').hidden=false;
  }
  const transfer = { inquiryId: handoff.id, version, customerId: savedRecord?.customerId ?? data.customerId, productId: savedRecord?.productId ?? data.productId,
    quantity: fields.quantity.value, unit: fields.quantity.unit };
  $('payload').textContent = JSON.stringify(transfer, null, 2);
  $('handoffQty').textContent = transfer.quantity === null ? '待补全' : transfer.quantity.toLocaleString() + ' ' + transfer.unit;
  const pending = Object.keys(fields).filter(key => fields[key].resolution === 'unresolved').map(key => fieldInfo[key][0]);
  $('pending').textContent = '版本 ' + version + ' · ' + (pending.length ? '待补全或追问：' + pending.join('、') : '六项采购条件已确认');
  $('summary').textContent = '已确认 · v' + version;
  $('handoff').hidden = false;
  $('confirm').disabled = true;
  $('validation').textContent = '';
  $('handoff').focus();
}
choose();
