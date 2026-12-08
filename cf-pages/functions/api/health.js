// GET /api/health
import { jsonResponse } from './_report.js';

export async function onRequestGet(context) {
  const env = context.env || {};
  return jsonResponse(200, {
    ok: true,
    service: 'longtail-lens',
    runtime: 'cloudflare-pages-functions',
    time: new Date().toISOString(),
    coingeckoKeyConfigured: Boolean(env.COINGECKO_API_KEY),
  });
}
