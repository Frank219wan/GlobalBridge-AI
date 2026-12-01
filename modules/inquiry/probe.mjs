import { readFileSync } from 'node:fs';
import { analyzeInquiry, fieldNames, modelConfig } from './analysis.mjs';

const cases = JSON.parse(readFileSync(new URL('../../docs/engineering/inquiry/cases.json', import.meta.url), 'utf8'));

function checkFixture({ expected }, analysis) {
  const differences = [];
  for (const key of fieldNames) {
    const want = expected.fields[key];
    const got = analysis.fields[key];
    if (got.status !== want.status) differences.push(key + '.status');
    if ((key === 'quantity' || want.status === 'missing' || (key === 'deliveryDate' && want.status === 'needs_review')) &&
        got.value !== want.value) differences.push(key + '.value');
  }
  if (expected.risks.length && !analysis.risks.length) differences.push('risks');
  if (expected.followUpItems.length && !analysis.followUpItems.length) differences.push('followUpItems');
  return differences;
}

async function run() {
  const config = modelConfig();
  const showSamples = process.argv.includes('--show-synthetic');
  console.log(JSON.stringify({ model: config.model, endpoint: config.url.href, startedAt: new Date().toISOString() }));
  for (const fixture of cases) {
    const start = performance.now();
    try {
      const { analysis, usage } = await analyzeInquiry(fixture.inquiryText, { config });
      const differences = checkFixture(fixture, analysis);
      console.log(JSON.stringify({ case: fixture.id, elapsedMs: Math.round(performance.now() - start),
        usage, differences, ...(showSamples ? { analysis } : {}) }));
      if (differences.length) process.exitCode = 1;
    } catch (error) {
      console.error(JSON.stringify({ case: fixture.id, elapsedMs: Math.round(performance.now() - start), error: error.code ?? 'PROBE_FAILED' }));
      process.exitCode = 1;
      if (error.code === 'MODEL_THROTTLED' || error.code === 'MODEL_UNAVAILABLE') break;
    }
  }
}

run().catch(error => { console.error(error.code ?? 'PROBE_FAILED'); process.exitCode = 1; });
