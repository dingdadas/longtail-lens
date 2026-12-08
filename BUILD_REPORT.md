# Build Report — LongTail Lens

Built 2026-12-08 for the Superteam Earn "Long Tail" hackathon, **Analytics, Data & Media track** (CoinGecko × Superteam). Building phase only: nothing was submitted, no account was registered, no API key was claimed, nothing was pushed to GitHub.

## What was built

"LongTail Lens" — a Solana token due-diligence report tool. Pick/search a token and it generates a shareable report where **every number is traceable** to its CoinGecko API source (endpoint + fetched-at timestamp rendered per section). If an upstream call fails, the UI shows an honest error instead of invented data.

Features:
- Preset Solana-ecosystem tokens (ids verified live against the CoinGecko search/markets API on 2026-12-08: `solana`, `jupiter-exchange-solana`, `bonk`, `pyth-network`, `dogwifcoin`, `raydium`) + free search by name/id via CoinGecko `/search`
- Time ranges 7 / 30 / 90 days; shareable URLs `?token=<id>&days=<n>` restore a report, with a copy-link button
- Sections: price & market snapshot; price chart (canvas, from `market_chart`); ATH drawdown; volatility (std. dev. of daily log returns); 24h volume ÷ market-cap liquidity ratio; category peers table (tries the coin's listed categories in order until one resolves to a CoinGecko category with data); rule-based risk flags with plain-English explanations and a not-financial-advice disclaimer
- Solana on-chain mint panel (public mainnet RPC `getTokenSupply` + `getAccountInfo`): supply, decimals, mint/freeze authority — shown when CoinGecko lists a Solana mint address
- Backend: zero-dependency Node http server; CoinGecko proxy/aggregation with 60s in-memory cache; optional `COINGECKO_API_KEY` (demo/pro header); honest 429/404 error propagation

## Files

```
server.js            API + static server (no dependencies)
public/index.html    Single-page UI
public/app.js        Rendering, canvas chart, shareable URLs
public/style.css     Responsive light/dark styling
package.json         start/check scripts
README.md            Setup, CoinGecko-usage section, attribution
.env.example         PORT / COINGECKO_API_KEY / COINGECKO_API_PLAN / SOLANA_RPC_URL
DEMO.md              <3-minute demo video script + shot list (not yet recorded)
.gitignore
BUILD_REPORT.md      This file
```

## How to run

```bash
node server.js          # or npm start — http://localhost:8787
curl "http://localhost:8787/api/report?token=solana&days=30"
```

## Test results (real runs, 2026-12-08 ~11:57 UTC)

- `node --check server.js && node --check public/app.js` → **OK**
- `GET /api/health` → `{"ok":true,"service":"longtail-lens","coingeckoKeyConfigured":false}`
- `GET /api/report?token=solana&days=30` → **HTTP 200**, 28,473 bytes of real CoinGecko data: SOL price $60.18, market cap $35.74B, 24h volume $3.26B, 721 chart points, range change −32.83%, volatility 2.64%, ATH drawdown −79.48%, vol/mcap 9.13%, category "Smart Contract Platform" with 10 peers, risk flags medium/low/low, all 3 sources OK. (On-chain panel correctly empty for SOL itself — CoinGecko lists no Solana mint platform address for the native coin.)
- `GET /api/report?token=bonk&days=7` → **HTTP 200**: mint `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263`, on-chain panel live from Solana RPC (decimals 5, supply 87,994,262,176,925.12993, mint & freeze authority both null). After a fix to iterate categories, peers resolve via "Solana Ecosystem" (10 peers).
- `GET /api/report?token=jupiter-exchange-solana&days=90` → **HTTP 200**: JUP $0.2011, 2,161 chart points, category "Exchange-based Tokens", 10 peers, mint `JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN`, on-chain OK.
- `GET /api/search?q=pyth` → real results (`pyth-network` rank 110 first).
- Error state: `GET /api/report?token=notarealtoken123` → **HTTP 404** with the upstream CoinGecko error and source URL — no fabricated data.
- Rate limiting: no 429 was hit during testing (requests were spaced; 60s cache is in place). The 429 path is implemented and surfaced as an explicit error message in API + UI, but was not live-triggered in this session.

## Known limitations

- Public CoinGecko tier without a key is rate-limited; heavy demo use may hit 429s (handled honestly, but a Demo key will make the live demo smoother).
- Peer comparison depends on CoinGecko category slugs; tokens whose categories don't resolve show "peers unavailable" rather than a guess.
- Volatility sampling approximates daily closes from the `market_chart` series (index-spaced sampling), documented in code and UI formulas.
- No deployment yet — runs locally; frontend is static + one Node file, so any Node host / container works.

## What remains for submission (deadline 2026-12-15)

1. **Claim the free CoinGecko Analyst API key by Dec 12, 23:59 UTC** (Tally form from the track page; needs ding's email — not done, no account registered).
2. Create the public GitHub repo and push (local repo is committed; the saved GitHub token is gist-only, so pushing needs ding to create the repo / provide a repo-scoped token).
3. Deploy for a live link (e.g. any Node host) and set `COINGECKO_API_KEY` there.
4. Record the demo video using DEMO.md (< 3 min, screen recording), upload to YouTube/Loom.
5. Submit on Superteam Earn under ding's own account before **2026-12-15** (winners announced Dec 22).
