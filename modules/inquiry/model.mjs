export class InquiryError extends Error {
  constructor(status, code, message, fieldErrors) {
    super(message);
    this.status = status; this.code = code; this.fieldErrors = fieldErrors;
  }
}

export function invalidOutput() {
  return new InquiryError(503, 'INVALID_MODEL_OUTPUT', '模型输出无效，请重试。');
}

export function modelConfig(env = process.env) {
  const { DASHSCOPE_API_KEY: key, INQUIRY_MODEL_ID: model, INQUIRY_MODEL_BASE_URL: base } = env;
  let url;
  try { url = new URL(base); } catch { /* handled below */ }
  if (!key?.trim() || !model?.trim() || url?.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new InquiryError(503, 'MODEL_NOT_CONFIGURED', '请配置服务端模型 ID、HTTPS Base URL 和凭证。');
  }
  url.pathname = url.pathname.replace(/\/+$/, '') + '/chat/completions';
  return { key, model, url };
}

export async function requestModelJson(instructions, input, { config = modelConfig(), fetchImpl = fetch, timeoutMs = 25000 } = {}) {
  const signal = AbortSignal.timeout(timeoutMs);
  let completion;
  try {
    const response = await fetchImpl(config.url, {
      method: 'POST', redirect: 'error', signal,
      headers: { Authorization: 'Bearer ' + config.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: config.model, messages: [{ role: 'system', content: instructions }, { role: 'user', content: input }],
        response_format: { type: 'json_object' }, enable_thinking: false, stream: false,
      }),
    });
    if (!response.ok) {
      if (response.status === 504 || response.status === 408) throw new InquiryError(504, 'MODEL_TIMEOUT', '模型请求超时，请重试。');
      if (response.status === 429) throw new InquiryError(503, 'MODEL_THROTTLED', '模型服务繁忙，请稍后重试。');
      throw new InquiryError(503, 'MODEL_UNAVAILABLE', '模型服务暂不可用。');
    }
    completion = await response.json();
  } catch (error) {
    if (signal.aborted) throw new InquiryError(504, 'MODEL_TIMEOUT', '模型请求超时，请重试。');
    if (error instanceof InquiryError) throw error;
    if (error instanceof SyntaxError) throw invalidOutput();
    throw new InquiryError(503, 'MODEL_UNAVAILABLE', '模型服务暂不可用。');
  }
  const choice = completion?.choices?.[0];
  if (choice?.finish_reason !== 'stop' || typeof choice.message?.content !== 'string') throw invalidOutput();
  let candidate;
  try { candidate = JSON.parse(choice.message.content); } catch { throw invalidOutput(); }
  const usage = {};
  for (const key of ['prompt_tokens', 'completion_tokens', 'total_tokens']) {
    if (Number.isSafeInteger(completion.usage?.[key]) && completion.usage[key] >= 0) usage[key] = completion.usage[key];
  }
  return { candidate, usage };
}
