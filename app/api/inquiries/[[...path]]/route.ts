import { body, Failure, handle, workspace } from '../../../../lib/api';
import { reserveCall } from '../../../../lib/inquiry-quota';
import {
  createInquiry,
  listInquiries,
  platformDefaults,
  readInquiry,
  updateInquiry,
} from '../../../../lib/inquiry-records.mjs';
import { generateReply } from '../../../../modules/inquiry/records/reply.mjs';
import { RecordError } from '../../../../modules/inquiry/records/confirmed.mjs';
import {
  InquiryError,
  requestModelJson,
} from '../../../../modules/inquiry/model.mjs';

export const maxDuration = 30;
type Context = { params: Promise<{ path?: string[] }> };
async function route(request: Request, ctx: Context) {
  let created = false;
  const response = await handle(async () => {
    const w = await workspace();
    const path = (await ctx.params).path ?? [];
    const [id, action] = path;
    try {
      if (request.method === 'GET') {
        if (!id)
          return await listInquiries(
            w,
            new URL(request.url).searchParams.get('cursor')
          );
        if (path.length === 1) return await readInquiry(w, id);
        if (path.length === 2 && action === 'quote-defaults')
          return await platformDefaults(w, id);
      } else {
        const input = await body(request);
        if ('inquiryText' in input || 'workspaceId' in input)
          throw new Failure(422, 'INVALID', '仅接收当前会话的确认字段。');
        if (!id && request.method === 'POST') {
          const result = await createInquiry(
            w,
            request.headers.get('Idempotency-Key'),
            input
          );
          created = result.created;
          return result.record;
        }
        if (path.length === 1 && request.method === 'PATCH')
          return await updateInquiry(w, id, input);
        if (
          path.length === 2 &&
          action === 'reply' &&
          request.method === 'POST'
        ) {
          return await generateReply(() => readInquiry(w, id), input, {
            model: async (prompt: string, payload: string) => {
              if (!(await reserveCall(w)))
                throw new Failure(
                  429,
                  'WORKSPACE_LIMIT',
                  '今日工作区模型调用次数已用完。'
                );
              return requestModelJson(prompt, payload);
            },
          });
        }
      }
      throw new Failure(404, 'NOT_FOUND', '接口不存在。');
    } catch (error) {
      if (error instanceof RecordError || error instanceof InquiryError)
        throw new Failure(error.status, error.code, error.message);
      throw error;
    }
  });
  return created && response.ok
    ? new Response(response.body, { status: 201, headers: response.headers })
    : response;
}
export { route as GET, route as POST, route as PATCH };
