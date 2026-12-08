// Local test harness for the Cloudflare Pages Functions.
// Imports the real function modules under Node (cf-pages/package.json sets
// type:module) and calls onRequestGet with a standard Request — the same
// Fetch API surface Cloudflare Workers/Pages provides. This does NOT run
// inside Cloudflare's runtime; it verifies the function logic, routing
// shapes and live upstream calls only.
// Usage: node tools/test-cf-functions.mjs [token days]
import { onRequestGet as reportGet } from '../cf-pages/functions/api/report.js';
import { onRequestGet as searchGet } from '../cf-pages/functions/api/search.js';
import { onRequestGet as healthGet } from '../cf-pages/functions/api/health.js';

const ctx = (url) => ({ request: new Request(url), env: {}, next: async () => new Response('static') });
const brief = (r) => ({
  token: r.token.id, symbol: r.token.symbol, priceUsd: r.snapshot.priceUsd,
  marketCapUsd: r.snapshot.marketCapUsd, chartPoints: r.chart.points.length,
  rangeChangePct: r.derived.rangeChangePct, volatilityPct: r.derived.volatilityPct,
  peers: r.peers ? r.peers.length : null, category: r.category,
  onchain: r.onchain ? { mint: r.onchain.mint, decimals: r.onchain.decimals, supplyUi: r.onchain.supplyUi, error: r.onchain.error || null } : null,
  sources: r.sources.map((s) => `${s.section}:${s.error ? 'ERROR' : 'ok'}`),
});

const health = await healthGet(ctx('http://local/api/health'));
console.log('health', health.status, await health.text());

const token = process.argv[2] || 'solana';
const days = process.argv[3] || '30';
for (const [t, d] of [[token, days], ['bonk', '7']]) {
  const res = await reportGet(ctx(`http://local/api/report?token=${t}&days=${d}`));
  const body = await res.json();
  console.log(`report ${t}/${d}d`, res.status, body.error ? body : brief(body));
}

const s = await searchGet(ctx('http://local/api/search?q=pyth'));
const sj = await s.json();
console.log('search pyth', s.status, (sj.coins || []).slice(0, 3));

const bad = await reportGet(ctx('http://local/api/report?token=notarealtoken123&days=30'));
console.log('bogus token', bad.status, await bad.text().then((x) => x.slice(0, 160)));
