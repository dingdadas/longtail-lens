# LongTail Lens 🔍

**Solana token due-diligence reports where every number is traceable.**

Pick a token, get a shareable, easy-to-understand report: price & market snapshot, price chart, ATH drawdown, volatility, liquidity ratio, category peers, rule-based risk flags, and a Solana on-chain mint panel. Every section shows the exact CoinGecko API endpoint it came from and when it was fetched — if a figure can't be verified at its source, it isn't shown. No invented numbers, ever.

Built for the **Superteam Earn "Long Tail" hackathon — Analytics, Data & Media track** (CoinGecko × Superteam).

> For information only. Not financial advice.

## Quick start

Requires Node.js ≥ 18. No dependencies, no build step.

```bash
git clone <this-repo> longtail-lens
cd longtail-lens
cp .env.example .env   # optional — only needed for an API key / custom port
npm start              # or: node server.js
# open http://localhost:8787
```

Try it:

- `http://localhost:8787/?token=solana&days=30`
- `http://localhost:8787/?token=bonk&days=7`
- API: `GET /api/report?token=solana&days=30`, `GET /api/search?q=pyth`, `GET /api/health`

Preset tokens (CoinGecko ids verified live on 2026-12-08): `solana`, `jupiter-exchange-solana`, `bonk`, `pyth-network`, `dogwifcoin`, `raydium`.

## How CoinGecko data is used

CoinGecko API powers the **core** of the product — the report does not exist without it:

| Report section | CoinGecko endpoint |
|---|---|
| Search | `GET https://api.coingecko.com/api/v3/search?query=…` |
| Price & market snapshot (price, market cap, FDV, 24h volume, 24h/7d/30d change, ATH/ATL, supplies, categories, Solana platform address) | `GET /api/v3/coins/{id}?market_data=true…` |
| Price chart, range change, volatility | `GET /api/v3/coins/{id}/market_chart?vs_currency=usd&days={7\|30\|90}` |
| Category comparables (peer table) | `GET /api/v3/coins/markets?vs_currency=usd&category={category}&order=market_cap_desc` |

Derived metrics are computed locally from those responses, with formulas displayed in the UI: range change (last/first − 1), volatility (standard deviation of daily log returns), ATH drawdown (CoinGecko's `ath_change_percentage`), liquidity ratio (24h volume ÷ market cap). Rule-based risk flags are transparent thresholds over the same figures, each with a plain-English explanation.

**Traceability:** every report payload and every UI section carries its source endpoint(s) and fetch timestamp(s) (see the `sources` array in `/api/report`). Responses are cached in memory for 60s to respect public-tier rate limits. On an upstream error (e.g. HTTP 429) the API returns an honest error and the UI shows an error state instead of stale or fabricated numbers.

**API key (optional):** set `COINGECKO_API_KEY` (and `COINGECKO_API_PLAN=demo|pro`) in `.env`; the server sends it as the `x-cg-demo-api-key` / `x-cg-pro-api-key` header. Without a key, the public tier is used.

## How Solana is used

When CoinGecko lists a Solana platform address for a token, the server queries Solana mainnet JSON-RPC (`getTokenSupply`, `getAccountInfo`, default `https://api.mainnet-beta.solana.com`, override with `SOLANA_RPC_URL`) and shows the mint's on-chain supply, decimals, and mint/freeze authorities — so a reader can cross-check CoinGecko's supply figures against the chain itself, and see at a glance whether new supply can still be minted.

## Project structure

```
server.js          Zero-dependency Node http server: static files + /api/*
public/index.html  Single-page UI (no build step)
public/app.js      Report rendering, canvas chart, shareable ?token=&days= URLs
public/style.css   Responsive styling (light/dark)
.env.example       PORT, COINGECKO_API_KEY/PLAN, SOLANA_RPC_URL
DEMO.md            3-minute demo video script / shot list
BUILD_REPORT.md    Build & verification notes
```

Shareable reports: the URL query (`?token=<coingecko-id>&days=<7|30|90>`) fully restores a report, and the UI has a "Copy shareable link" button.

## Attribution

Data provided by [CoinGecko](https://www.coingecko.com) and the CoinGecko API. On-chain data from the Solana mainnet public RPC. This is an independent hackathon project, not affiliated with CoinGecko, Solana, or Superteam.

## License

MIT
