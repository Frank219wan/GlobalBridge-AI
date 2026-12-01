import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';

import {RecordError, invalid, conflict, fieldsOf, notes, text, object} from './confirmed.mjs';
export {RecordError} from './confirmed.mjs';
export function openRecords(file) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS inquiries(workspace TEXT, id TEXT, submit_key TEXT, digest TEXT,
    version INTEGER NOT NULL, updated TEXT NOT NULL, payload TEXT NOT NULL,
    PRIMARY KEY(workspace,id), UNIQUE(workspace,submit_key));
    CREATE INDEX IF NOT EXISTS inquiry_list ON inquiries(workspace,updated DESC,id DESC);`);
  const decode = row => ({...JSON.parse(row.payload), id:row.id, version:row.version, updatedAt:row.updated});
  function get(workspace,id) {
    const row = db.prepare('SELECT * FROM inquiries WHERE workspace=? AND id=?').get(workspace,id);
    if (!row) throw new RecordError(404,'NOT_FOUND','找不到此询盘。');
    return decode(row);
  }
  return {
    close: () => db.close(), get,
    create(workspace,key,body) {
      if (!text(key) || key.length>128 || !object(body) || !text(body.customerId) || !text(body.productId)) invalid();
      const data = {customerId:body.customerId, productId:body.productId, fields:fieldsOf(body.fields),
        risks:notes(body.risks), followUpItems:notes(body.followUpItems)};
      const digest=createHash('sha256').update(JSON.stringify(data)).digest('hex');
      const id=randomUUID(), now=new Date().toISOString();
      const payload=JSON.stringify({...data,status:'confirmed',createdAt:now});
      const info=db.prepare('INSERT INTO inquiries VALUES(?,?,?,?,1,?,?) ON CONFLICT(workspace,submit_key) DO NOTHING')
        .run(workspace,id,key,digest,now,payload);
      const row=db.prepare('SELECT * FROM inquiries WHERE workspace=? AND submit_key=?').get(workspace,key);
      if (row.digest!==digest) conflict();
      return {created:!!info.changes,record:decode(row)};
    },
    update(workspace,id,body) {
      const previous=get(workspace,id);
      if (!object(body) || !Number.isSafeInteger(body.version) || body.version<1) invalid();
      const fields={...previous.fields,...fieldsOf(body.fields,true)};
      const next={customerId:previous.customerId,productId:previous.productId,status:'confirmed',createdAt:previous.createdAt,
        fields,risks:body.risks===undefined?previous.risks:notes(body.risks),
        followUpItems:body.followUpItems===undefined?previous.followUpItems:notes(body.followUpItems)};
      const info=db.prepare('UPDATE inquiries SET payload=?,updated=?,version=version+1 WHERE workspace=? AND id=? AND version=?')
        .run(JSON.stringify(next),new Date().toISOString(),workspace,id,body.version);
      if (!info.changes) conflict();
      return get(workspace,id);
    },
    list(workspace,cursor) {
      let after=['',''];
      if(cursor) {
        try { after=JSON.parse(Buffer.from(cursor,'base64url').toString()); } catch { invalid(); }
        if (!Array.isArray(after)||after.length!==2||!after.every(text)) invalid();
      }
      const rows=db.prepare('SELECT * FROM inquiries WHERE workspace=? AND (?=\'\' OR (updated,id)<(?,?)) ORDER BY updated DESC,id DESC LIMIT 21')
        .all(workspace,after[0],...after);
      const items=rows.slice(0,20).map(decode);
      const last=items.at(-1);
      return {items,nextCursor:rows.length>20?Buffer.from(JSON.stringify([last.updatedAt,last.id])).toString('base64url'):null};
    }
  };
}
