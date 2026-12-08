'use strict';
/*
 * LongTail Lens — zero-dependency Node server.
 * Serves the static frontend and proxies/aggregates CoinGecko + Solana RPC
 * data into a single traceable report payload. Every section of the report
 * carries the source endpoint it came from and the time it was fetched.
 * No numbers are ever fabricated: upstream errors are surfaced as errors.
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

// --- tiny .env loader (no dependencies) ---
try {
  const envFile = path.join(__dirname, '.env');
  if (fs.existsSync(envFile)) {
    for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
    }
  }
} catch (_) { /* ignore */ }

const PORT = Number(process.env.PORT || 8787);
const CG_BASE = 'https://api.coingecko.com/api/v3';
const CG_KEY = process.env.COINGECKO_API_KEY || '';
const CG_PLAN = (process.env.COINGECKO_API_PLAN || 'demo').toLowerCase();
const SOLANA_RPC = process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';
const PUBLIC_DIR = path.join(__dirname, 'public');

// --- in-memory cache to soften CoinGecko public-tier rate limits ---
const cache = new Map(); // key -> { at, ttl, data }
function cacheGet(key) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < hit.ttl) return hit.data;
  if (hit) cache.delete(key);
  return null;
}
function cacheSet(key, data, ttl = 60_000) { cache.set(key, { at: Date.now(), ttl, data }); }

function cgHeaders() {
  const h = { accept: 'application/json', 'user-agent': 'longtail-lens/1.0' };
  if (CG_KEY) h[CG_PLAN === 'pro' ? 'x-cg-pro-api-key' : 'x-cg-demo-api-key'] = CG_KEY;
  return h;
}

async function cgFetch(pathname) {
  const url = CG_BASE + pathname;
  const cached = cacheGet(url);
  if (cached) return { data: cached, url, fetchedAt: new Date().toISOString(), fromCache: true };
  const res = await fetch(url, { headers: cgHeaders() });
  const fetchedAt = new Date().toISOString();
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`CoinGecko request failed: HTTP ${res.status}${res.status === 429 ? ' (rate limited — wait a minute and retry)' : ''}`);
    err.status = res.status;
    err.url = url;
    err.body = body.slice(0, 300);
    throw err;
  }
  const data = await res.json();
  cacheSet(url, data);
  return { data, url, fetchedAt, fromCache: false };
}

async function solanaRpc(method, params) {
  const res = await fetch(SOLANA_RPC, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!res.ok) throw new Error(`Solana RPC HTTP ${res.status}`);
  const json = await res.json();
  if (json.error) throw new Error(`Solana RPC error: ${json.error.message || JSON.stringify(json.error)}`);
  return json.result;
}

// --- analytics helpers (all computed from fetched data, formulas shown in UI) ---
function pctChange(prices) {
  if (!prices || prices.length < 2) return null;
  const first = prices[0][1], last = prices[prices.length - 1][1];
  if (!first) return null;
  return ((last - first) / first) * 100;
}
function volatility(prices) {
  // Standard deviation of daily log returns, in %.
  if (!prices || prices.length < 3) return null;
  const daily = [];
  // sample roughly one point per day: market_chart returns hourly for <=90d on public tier,
  // so take points spaced by index to approximate daily closes.
  const step = Math.max(1, Math.floor(prices.length / 90));
  const closes = [];
  for (let i = 0; i < prices.length; i += step) closes.push(prices[i][1]);
  closes.push(prices[prices.length - 1][1]);
  for (let i = 1; i < closes.length; i++) {
    if (closes[i - 1] > 0 && closes[i] > 0) daily.push(Math.log(closes[i] / closes[i - 1]));
  }
  if (daily.length < 2) return null;
  const mean = daily.reduce((a, b) => a + b, 0) / daily.length;
  const variance = daily.reduce((a, b) => a + (b - mean) ** 2, 0) / (daily.length - 1);
  return Math.sqrt(variance) * 100;
}

function buildRiskFlags(coin, derived) {
  const flags = [];
  const md = coin.market_data || {};
  const athChange = md.ath_change_percentage && md.ath_change_percentage.usd;
  if (typeof athChange === 'number' && athChange < -80) {
    flags.push({ level: 'high', text: `Down ${Math.abs(athChange).toFixed(1)}% from its all-time high — deep drawdown; recovery is not guaranteed.` });
  } else if (typeof athChange === 'number' && athChange < -50) {
    flags.push({ level: 'medium', text: `Down ${Math.abs(athChange).toFixed(1)}% from its all-time high.` });
  }
  if (typeof derived.volatilityPct === 'number') {
    if (derived.volatilityPct > 8) flags.push({ level: 'high', text: `High volatility: daily-return standard deviation is ${derived.volatilityPct.toFixed(1)}% over the selected range.` });
    else if (derived.volatilityPct > 4) flags.push({ level: 'medium', text: `Elevated volatility: daily-return standard deviation is ${derived.volatilityPct.toFixed(1)}% over the selected range.` });
    else flags.push({ level: 'low', text: `Volatility is comparatively contained (${derived.volatilityPct.toFixed(1)}% daily-return std. dev.) for a crypto asset — still volatile vs. traditional markets.` });
  }
  if (typeof derived.volumeToMcap === 'number') {
    if (derived.volumeToMcap < 0.02) flags.push({ level: 'medium', text: `Thin trading: 24h volume is only ${(derived.volumeToMcap * 100).toFixed(1)}% of market cap — large orders may move the price.` });
    else flags.push({ level: 'low', text: `24h volume equals ${(derived.volumeToMcap * 100).toFixed(1)}% of market cap.` });
  }
  const circ = md.circulating_supply, total = md.total_supply;
  if (circ && total && total > 0) {
    const ratio = circ / total;
    if (ratio < 0.5) flags.push({ level: 'medium', text: `Only ${(ratio * 100).toFixed(0)}% of total supply is circulating — future unlocks/emissions can dilute holders.` });
  }
  if (!coin.categories || coin.categories.length === 0) {
    flags.push({ level: 'medium', text: 'CoinGecko lists no category for this token, so peer comparison is limited.' });
  }
  if (flags.length === 0) flags.push({ level: 'low', text: 'No rule-based flags triggered. This is not a safety guarantee.' });
  return flags;
}

async function buildReport(id, days) {
  const sources = [];
  const coinRes = await cgFetch(`/coins/${encodeURIComponent(id)}?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false`);
  sources.push({ section: 'snapshot', endpoint: coinRes.url, fetchedAt: coinRes.fetchedAt });
  const coin = coinRes.data;
  if (!coin || !coin.id) throw new Error(`Unknown CoinGecko id: ${id}`);

  const chartRes = await cgFetch(`/coins/${encodeURIComponent(id)}/market_chart?vs_currency=usd&days=${days}`);
  sources.push({ section: 'chart', endpoint: chartRes.url, fetchedAt: chartRes.fetchedAt });
  const prices = (chartRes.data && chartRes.data.prices) || [];

  const md = coin.market_data || {};
  const num = (v) => (typeof v === 'number' ? v : null);
  const mcap = md.market_cap && num(md.market_cap.usd);
  const vol24 = md.total_volume && num(md.total_volume.usd);
  const derived = {
    rangeChangePct: pctChange(prices),
    volatilityPct: volatility(prices),
    athDrawdownPct: md.ath_change_percentage ? num(md.ath_change_percentage.usd) : null,
    volumeToMcap: mcap && vol24 ? vol24 / mcap : null,
  };

  // Category comparables: try the coin's listed categories in order until one
  // resolves to a CoinGecko category slug (not every display name does).
  let peers = null, peersSource = null, category = null;
  const candidateCategories = (coin.categories || []).filter(Boolean);
  let lastPeerError = null;
  for (const candidate of candidateCategories) {
    const slug = candidate.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    try {
      const peerRes = await cgFetch(`/coins/markets?vs_currency=usd&category=${encodeURIComponent(slug)}&order=market_cap_desc&per_page=10&page=1&price_change_percentage=24h`);
      if (Array.isArray(peerRes.data) && peerRes.data.length) {
        category = candidate;
        peersSource = { section: 'peers', endpoint: peerRes.url, fetchedAt: peerRes.fetchedAt };
        sources.push(peersSource);
        peers = peerRes.data.map((p) => ({
          id: p.id, name: p.name, symbol: String(p.symbol || '').toUpperCase(),
          price: p.current_price, marketCap: p.market_cap, rank: p.market_cap_rank,
          change24hPct: p.price_change_percentage_24h, isSelf: p.id === coin.id,
        }));
        break;
      }
    } catch (e) { lastPeerError = e; }
  }
  if (!peers && candidateCategories.length) {
    // honest: peers section will show unavailable, not invented data
    sources.push({ section: 'peers', endpoint: `${CG_BASE}/coins/markets?category=…`, fetchedAt: new Date().toISOString(), error: lastPeerError ? lastPeerError.message : 'No listed category resolved to a CoinGecko category with data' });
  }

  // Solana on-chain mint info, if CoinGecko lists a Solana platform address.
  let onchain = null;
  const mint = coin.platforms && coin.platforms.solana;
  if (mint) {
    try {
      const supply = await solanaRpc('getTokenSupply', [mint]);
      const info = await solanaRpc('getAccountInfo', [mint, { encoding: 'jsonParsed' }]);
      const parsed = info && info.value && info.value.data && info.value.data.parsed && info.value.data.parsed.info;
      onchain = {
        mint, rpc: SOLANA_RPC, fetchedAt: new Date().toISOString(),
        decimals: supply && supply.value ? supply.value.decimals : null,
        supplyUi: supply && supply.value ? supply.value.uiAmountString : null,
        mintAuthority: parsed ? parsed.mintAuthority : null,
        freezeAuthority: parsed ? parsed.freezeAuthority : null,
      };
    } catch (e) {
      onchain = { mint, rpc: SOLANA_RPC, fetchedAt: new Date().toISOString(), error: e.message };
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    disclaimer: 'For information only. Not financial advice. Crypto assets are volatile; verify figures at the source endpoints listed in this report.',
    token: {
      id: coin.id, name: coin.name, symbol: String(coin.symbol || '').toUpperCase(),
      image: coin.image && coin.image.large, rank: coin.market_cap_rank,
      categories: coin.categories || [], assetPlatform: coin.asset_platform_id || null,
      solanaMint: mint || null,
      description: ((coin.description && coin.description.en) || '').replace(/<[^>]+>/g, '').slice(0, 420),
    },
    snapshot: {
      priceUsd: md.current_price ? num(md.current_price.usd) : null,
      marketCapUsd: mcap, fdvUsd: md.fully_diluted_valuation ? num(md.fully_diluted_valuation.usd) : null,
      volume24hUsd: vol24,
      change24hPct: md.price_change_percentage_24h ?? null,
      change7dPct: md.price_change_percentage_7d ?? null,
      change30dPct: md.price_change_percentage_30d ?? null,
      athUsd: md.ath ? num(md.ath.usd) : null, athDate: md.ath_date ? md.ath_date.usd : null,
      atlUsd: md.atl ? num(md.atl.usd) : null,
      circulatingSupply: md.circulating_supply ?? null, totalSupply: md.total_supply ?? null, maxSupply: md.max_supply ?? null,
    },
    chart: { days, points: prices },
    derived, category, peers,
    riskFlags: buildRiskFlags(coin, derived),
    onchain, sources,
  };
}

// --- HTTP plumbing ---
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png' };
function sendJson(res, status, obj) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (u.pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, service: 'longtail-lens', time: new Date().toISOString(), coingeckoKeyConfigured: Boolean(CG_KEY) });
    }
    if (u.pathname === '/api/search') {
      const q = (u.searchParams.get('q') || '').trim();
      if (!q) return sendJson(res, 400, { error: 'Missing q parameter' });
      const r = await cgFetch(`/search?query=${encodeURIComponent(q)}`);
      const coins = (r.data.coins || []).slice(0, 10).map((c) => ({ id: c.id, name: c.name, symbol: String(c.symbol || '').toUpperCase(), rank: c.market_cap_rank }));
      return sendJson(res, 200, { query: q, coins, source: { endpoint: r.url, fetchedAt: r.fetchedAt } });
    }
    if (u.pathname === '/api/report') {
      const id = (u.searchParams.get('token') || 'solana').trim().toLowerCase();
      const daysRaw = Number(u.searchParams.get('days') || 30);
      const days = [7, 30, 90].includes(daysRaw) ? daysRaw : 30;
      if (!/^[a-z0-9-]+$/.test(id)) return sendJson(res, 400, { error: 'Invalid token id' });
      const report = await buildReport(id, days);
      return sendJson(res, 200, report);
    }
    // static files
    let filePath = u.pathname === '/' ? path.join(PUBLIC_DIR, 'index.html') : path.join(PUBLIC_DIR, u.pathname);
    if (!filePath.startsWith(PUBLIC_DIR) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('Not found');
    }
    res.writeHead(200, { 'content-type': MIME[path.extname(filePath)] || 'application/octet-stream' });
    return res.end(fs.readFileSync(filePath));
  } catch (e) {
    const status = e.status === 429 ? 429 : (e.status || 502);
    return sendJson(res, status, { error: e.message, source: e.url || null });
  }
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`LongTail Lens running at http://localhost:${PORT}`));
}
module.exports = { server, buildReport };
