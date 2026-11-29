import { body, field, handle, workspace } from '../../../lib/api';
import { analyzeInquiry } from '../../../lib/inquiry-analysis';

export const maxDuration = 30;

export const POST = (request: Request) => handle(async () => {
  await workspace();
  const input = await body(request);
  return analyzeInquiry(field(input, 'text', true, 6000)!);
});
