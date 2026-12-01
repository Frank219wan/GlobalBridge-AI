let draftVersion = null, editedReply = false;
function showReplyPanel(version) {
  $('replyPanel').hidden = false;
  if (draftVersion !== null && draftVersion !== version) {
    $('replyStatus').textContent = '询盘已更新。下方保留旧稿，请按新版本重新生成。';
    $('copyReply').disabled = true;
  }
}
$('replySubject').oninput = $('replyText').oninput = () => { editedReply = true; };
$('generateReply').onclick = async () => {
  if (!savedRecord || $('generateReply').disabled) return;
  if (editedReply && !window.confirm('生成新回复会覆盖已编辑的草稿，继续吗？')) return;
  const {id,version} = savedRecord;
  const language = $('replyLang').value;
  $('generateReply').disabled = $('replyLang').disabled = true;
  $('replySubject').readOnly = $('replyText').readOnly = true;
  $('replyStatus').textContent = '正在生成…';
  try {
    const reply = await api('/api/inquiries/'+id+'/reply', {method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({version,language})});
    if (savedRecord?.id !== id || savedRecord.version !== reply.version) throw new Error('询盘已更新，请重新生成。');
    draftVersion = reply.version;
    editedReply = false;
    $('replySubject').value = reply.subject;
    $('replyText').value = reply.body;
    $('draft').hidden = $('copyReply').disabled = false;
    $('followUps').replaceChildren(...(reply.followUpItems.length ? reply.followUpItems : ['暂无待追问事项']).map(item=>element('li',item)));
    $('replyStatus').textContent = (reply.mode === 'template' ? '本地模板' : '模型辅助编排')+' · '+reply.language.toUpperCase()+' · 询盘 v'+reply.version;
  } catch(error) {
    if (error.status === 409 || error.status === 404) $('copyReply').disabled = true;
    $('replyStatus').textContent = error.message;
  }
  finally {
    $('generateReply').disabled = $('replyLang').disabled = false;
    $('replySubject').readOnly = $('replyText').readOnly = false;
  }
};
$('copyReply').onclick = async () => {
  try {
    await navigator.clipboard.writeText($('replySubject').value+'\n\n'+$('replyText').value);
    $('replyStatus').textContent = '已复制当前主题和正文 · v'+draftVersion;
  } catch { $('replyStatus').textContent = '浏览器未允许复制，可手动选中主题和正文复制。'; }
};
