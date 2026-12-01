export class RecordError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const invalid = () => {
  throw new RecordError(422, 'INVALID_INPUT', '请核对字段、数量单位和提交键。');
};
export const conflict = () => {
  throw new RecordError(
    409,
    'CONFLICT',
    '记录已变更或提交键已使用，请重新打开记录核对。'
  );
};
const keys = [
  'product',
  'quantity',
  'specification',
  'destination',
  'deliveryDate',
  'paymentTerms',
];
export const object = (x) =>
  x !== null && typeof x === 'object' && !Array.isArray(x);
export const text = (x) =>
  typeof x === 'string' && x.trim().length > 0 && x.length <= 2000;
export function fieldsOf(raw, partial = false) {
  if (
    !object(raw) ||
    !Object.keys(raw).length ||
    Object.keys(raw).some((k) => !keys.includes(k))
  )
    invalid();
  const fields = {};
  for (const k of keys) {
    if (partial && !Object.hasOwn(raw, k)) continue;
    const f = raw[k];
    if (
      !object(f) ||
      !['extracted', 'missing', 'needs_review'].includes(f.status) ||
      !['unresolved', 'accepted', 'edited'].includes(f.resolution) ||
      f.evidenceText !== null
    )
      invalid();
    if (f.resolution === 'unresolved') {
      if (f.value !== null || (k === 'quantity' && f.unit !== null)) invalid();
    } else if (k === 'quantity') {
      if (!Number.isSafeInteger(f.value) || f.value <= 0 || !text(f.unit))
        invalid();
    } else if (!text(f.value)) invalid();
    fields[k] = {
      value: f.value,
      status: f.status,
      evidenceText: null,
      resolution: f.resolution,
      ...(k === 'quantity' ? { unit: f.unit } : {}),
    };
  }
  return fields;
}
export function notes(value) {
  if (!Array.isArray(value) || value.length > 100 || !value.every(text))
    invalid();
  return value;
}
