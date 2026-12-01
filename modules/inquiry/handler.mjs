import { randomUUID } from 'node:crypto';
import { analyzeInquiry, InquiryError } from './analysis.mjs';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function inputFields(body) {
  const fieldErrors = {};
  for (const key of ['customerId', 'productId']) {
    if (typeof body?.[key] !== 'string' || !uuid.test(body[key])) fieldErrors[key] = '需要有效的 UUID。';
  }
  if (typeof body?.inquiryText !== 'string' || !body.inquiryText.trim() || [...body.inquiryText].length > 12000) {
    fieldErrors.inquiryText = '请输入 1 至 12,000 个字符。';
  }
  if (body && Object.hasOwn(body, 'workspaceId')) fieldErrors.workspaceId = '工作区由服务端会话确定。';
  if (Object.keys(fieldErrors).length) throw new InquiryError(422, 'INVALID_INPUT', '请核对输入。', fieldErrors);
  return { customerId: body.customerId, productId: body.productId, inquiryText: body.inquiryText };
}

// A supplies session lookup and a workspace-scoped check for BOTH references before any model call.
export function createAnalysisPost({ getWorkspace, hasReferences, reserveCall, analyze = analyzeInquiry }) {
  for (const dependency of [getWorkspace, hasReferences, reserveCall]) {
    if (typeof dependency !== 'function') throw new TypeError('Session, reference and quota adapters are required.');
  }
  return async function POST(request) {
    const requestId = randomUUID();
    const headers = { 'Cache-Control': 'no-store', 'X-Request-Id': requestId };
    try {
      const workspaceId = await getWorkspace(request);
      if (!workspaceId) throw new InquiryError(401, 'UNAUTHENTICATED', '请先登录。');
      let body;
      try { body = await request.json(); } catch { throw new InquiryError(422, 'INVALID_JSON', '需要 JSON 请求正文。'); }
      const { customerId, productId, inquiryText } = inputFields(body);
      if (!await hasReferences({ workspaceId, customerId, productId })) throw new InquiryError(404, 'NOT_FOUND', '客户或产品不可用。');
      if (!await reserveCall(workspaceId)) throw new InquiryError(429, 'WORKSPACE_LIMIT', '工作区调用次数已达上限。');
      const { analysis } = await analyze(inquiryText);
      return Response.json(analysis, { headers });
    } catch (cause) {
      const error = cause instanceof InquiryError ? cause : new InquiryError(500, 'INTERNAL_ERROR', '询盘分析暂不可用。');
      return Response.json({ code: error.code, message: error.message, requestId, fieldErrors: error.fieldErrors }, { status: error.status, headers });
    }
  };
}
