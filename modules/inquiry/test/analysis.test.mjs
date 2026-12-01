import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { analyzeInquiry, modelConfig } from '../analysis.mjs';
import { createAnalysisPost } from '../handler.mjs';

const fixtures = JSON.parse(readFileSync(new URL('../../../docs/engineering/inquiry/cases.json', import.meta.url), 'utf8'));
const config = modelConfig({ DASHSCOPE_API_KEY: 'synthetic-key', INQUIRY_MODEL_ID: 'test-model', INQUIRY_MODEL_BASE_URL: 'https://example.invalid/compatible-mode/v1/' });
const ids = { customerId: '00000000-0000-4000-8000-000000000022', productId: '00000000-0000-4000-8000-000000000011' };
function completion(content, finish_reason = 'stop') {
  return Response.json({ choices: [{ finish_reason, message: { content } }], usage: { total_tokens: 42 } });
}
function request(body) {
  return new Request('http://localhost/api/inquiry-analyses', { method: 'POST', body: JSON.stringify(body) });
}
function route(options) {
  return createAnalysisPost({ getWorkspace: async () => 'test-workspace', hasReferences: async () => true,
    reserveCall: async () => true, analyze: async () => assert.fail('unexpected model call'), ...options });
}

for (const { id, inquiryText, expected } of fixtures) {
  test(id + ' goes through request, provider adapter and validation', async () => {
    const post = route({
      hasReferences: async refs => { assert.deepEqual(refs, { workspaceId: 'test-workspace', ...ids }); return true; },
      analyze: text => analyzeInquiry(text, { config, fetchImpl: async (url, options) => {
        const payload = JSON.parse(options.body);
        assert.equal(url.href, 'https://example.invalid/compatible-mode/v1/chat/completions');
        assert.equal(payload.messages[1].content, inquiryText);
        assert.equal(payload.response_format.type, 'json_object');
        return completion(JSON.stringify(expected));
      } }),
    });
    const response = await post(request({ ...ids, inquiryText }));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await response.json(), expected);
  });
}

const good = { ...ids, inquiryText: fixtures[0].inquiryText };
for (const [name, body, options, status] of [
  ['expired session', good, { getWorkspace: async () => null }, 401],
  ['unavailable reference', good, { hasReferences: async () => false }, 404],
  ['client workspace', { ...good, workspaceId: 'fake' }, {}, 422],
  ['invalid ID', { ...good, customerId: 'x' }, {}, 422],
  ['overlong body', { ...good, inquiryText: 'a'.repeat(12001) }, {}, 422],
  ['empty inquiry', { ...good, inquiryText: '   ' }, {}, 422],
  ['workspace limit', good, { reserveCall: async () => false }, 429],
]) {
  test(name, async () => {
    const response = await route(options)(request(body));
    assert.equal(response.status, status);
    const result = await response.json();
    assert.equal(result.requestId, response.headers.get('x-request-id'));
    assert.ok(result.code && result.message);
  });
}

const forged = structuredClone(fixtures[0].expected);
forged.fields.product.evidenceText = 'not found in inquiry';
const inconsistent = structuredClone(fixtures[0].expected);
inconsistent.missingFields = ['quantity'];
for (const [name, makeResponse, code] of [
  ['forged evidence', () => completion(JSON.stringify(forged)), 'INVALID_MODEL_OUTPUT'],
  ['inconsistent missing list', () => completion(JSON.stringify(inconsistent)), 'INVALID_MODEL_OUTPUT'],
  ['missing fields', () => completion('{}'), 'INVALID_MODEL_OUTPUT'],
  ['malformed JSON', () => completion('broken'), 'INVALID_MODEL_OUTPUT'],
  ['truncated response', () => completion(JSON.stringify(fixtures[0].expected), 'length'), 'INVALID_MODEL_OUTPUT'],
  ['provider throttled', () => new Response(null, { status: 429 }), 'MODEL_THROTTLED'],
  ['provider unavailable', () => new Response('private details', { status: 401 }), 'MODEL_UNAVAILABLE'],
  ['provider timeout', () => new Response(null, { status: 504 }), 'MODEL_TIMEOUT'],
]) {
  test(name, async () => {
    const post = route({ analyze: text => analyzeInquiry(text, { config, fetchImpl: makeResponse }) });
    const response = await post(request(good));
    assert.equal(response.status, code === 'MODEL_TIMEOUT' ? 504 : 503);
    assert.equal((await response.json()).code, code);
  });
}

test('deadline aborts a pending request', async () => {
  const fetchImpl = (_url, { signal }) => new Promise((_resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('deadline did not abort')), 1000);
    signal.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); }, { once: true });
  });
  await assert.rejects(analyzeInquiry(good.inquiryText, { config, fetchImpl, timeoutMs: 5 }), { code: 'MODEL_TIMEOUT', status: 504 });
});

test('missing model configuration', () => {
  assert.throws(() => modelConfig({}), { code: 'MODEL_NOT_CONFIGURED' });
});
