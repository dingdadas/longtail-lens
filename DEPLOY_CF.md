# Deploy LongTail Lens to Cloudflare Pages — step by step

Package: `cf-pages/` in this repo (zipped as `longtail-lens-cf-pages.zip`).
It is the same app as the Node version (`server.js`), converted to
Cloudflare Pages: static files at the root + Pages Functions under
`functions/api/` implementing `/api/health`, `/api/search`, `/api/report`
with the same CoinGecko + Solana RPC logic, honest-error behavior and a
60-second best-effort cache. Logic was verified locally under Node on
2026-12-08 (see PROGRESS_2026-12-08.md) — no live Cloudflare deploy has
happened yet.

Account: ding's Cloudflare account (dingguanfu@126.com), the same one that
hosts quyuanfang.top and the cfnew project. Free plan is enough.

## Upload steps (Pages dashboard, direct upload)

1. Log in at https://dash.cloudflare.com (ding's account).
2. Left sidebar → **Workers & Pages** → **Create** → **Pages** →
   **Upload assets**.
3. Project name: `longtail-lens` → **Create project**.
4. Upload `longtail-lens-cf-pages.zip` (the zip whose root contains
   `index.html`, `app.js`, `style.css` and the `functions/` folder —
   do NOT zip the parent folder around it).
   Alternatively drag the unzipped `cf-pages/` folder contents.
5. **Deploy site**. First URL will be `https://longtail-lens.pages.dev`.
6. (Recommended, after the CoinGecko Analyst key is claimed on/before
   Dec 12) Add the API key: project → **Settings → Environment variables**
   → Production → add `COINGECKO_API_KEY` (secret) and, if the key is a
   Demo-plan key, `COINGECKO_API_PLAN=demo`. Redeploy (Deployments →
   ⋯ → Retry deployment) so Functions pick it up. Optional:
   `SOLANA_RPC_URL` to override the public mainnet RPC.
7. Verify on the live URL:
   - `https://longtail-lens.pages.dev/api/health` → `{"ok":true,...,"runtime":"cloudflare-pages-functions"}`
   - Open the homepage, click **BONK** — report loads and the Solana
     on-chain panel shows the mint `DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263`.
   - `?token=solana&days=30` restores the SOL report from the URL.

## Optional: custom subdomain

Only if wanted (not required for the hackathon submission — the
pages.dev URL is a valid live link): project → **Custom domains** →
`lens.quyuanfang.top` → confirm the CNAME Cloudflare offers. Do not touch
existing DNS records for quyuanfang.top.

## Notes / gotchas

- Pages Functions free tier: 100k requests/day — far above demo needs.
- The in-memory cache lives per Cloudflare isolate, so it is
  best-effort; a cold request can still hit a CoinGecko 429, which the
  UI surfaces honestly (same as the Node version).
- `cf-pages/package.json` (`"type":"module"`) exists only so the
  Functions can be imported and tested under Node locally; Cloudflare
  ignores it.
- Redeploys of an existing project: Workers & Pages → `longtail-lens` →
  **Create deployment** → upload the new zip. (cfnew lesson: if an
  upload silently does not take, delete and re-create the project.)
