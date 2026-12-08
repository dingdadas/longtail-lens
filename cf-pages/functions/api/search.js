// GET /api/search?q=<query>
import { cgFetch, jsonResponse, errorResponse } from './_report.js';

export async function onRequestGet(context) {
  try {
    const u = new URL(context.request.url);
    const q = (u.searchParams.get('q') || '').trim();
    if (!q) return jsonResponse(400, { error: 'Missing q parameter' });
    const r = await cgFetch(`/search?query=${encodeURIComponent(q)}`, context.env || {});
    const coins = (r.data.coins || []).slice(0, 10).map((c) => ({
      id: c.id, name: c.name, symbol: String(c.symbol || '').toUpperCase(), rank: c.market_cap_rank,
    }));
    return jsonResponse(200, { query: q, coins, source: { endpoint: r.url, fetchedAt: r.fetchedAt } });
  } catch (e) {
    return errorResponse(e);
  }
}
