/** Resolve the expected browser Origin without trusting a forwarded Host. */
export function originDecision(request, configured = '') {
  if (request.headers.get('sec-fetch-site') === 'cross-site') return 'DENIED';
  const requestUrl = new URL(request.url);
  const host = request.headers.get('host');
  let hostUrl = null;
  if (host) {
    try { hostUrl = new URL(`${requestUrl.protocol}//${host}`); }
    catch { return 'DENIED'; }
    if (hostUrl.host !== host || hostUrl.username || hostUrl.password) return 'DENIED';
  }
  if (!configured && hostUrl && hostUrl.host !== requestUrl.host) {
    const loopback = ['localhost', '127.0.0.1', '[::1]'];
    if (!loopback.includes(requestUrl.hostname) || !loopback.includes(hostUrl.hostname) || hostUrl.port !== requestUrl.port)
      return 'DENIED';
  }
  const origin = request.headers.get('origin');
  if (!origin) return 'ALLOWED';
  let expected = requestUrl.origin;
  if (configured) {
    try {
      const publicUrl = new URL(configured);
      if (!['http:', 'https:'].includes(publicUrl.protocol) || publicUrl.pathname !== '/' || publicUrl.search || publicUrl.hash)
        return 'CONFIG_ERROR';
      if (hostUrl && hostUrl.host !== requestUrl.host && hostUrl.host !== publicUrl.host) return 'DENIED';
      expected = publicUrl.origin;
    } catch { return 'CONFIG_ERROR'; }
  } else if (hostUrl && hostUrl.host !== requestUrl.host) expected = hostUrl.origin;
  return origin === expected ? 'ALLOWED' : 'DENIED';
}
