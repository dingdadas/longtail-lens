# Demo video script — LongTail Lens (target: 2:30, hard limit 3:00)

Format: screen recording, browser + terminal, no face cam needed. Record at 1080p, zoom browser to 110–125% so text is readable.

## Shot list

| Time | Shot | Narration (approx.) |
|---|---|---|
| 0:00–0:15 | Landing page, title visible | "Crypto reports are full of numbers you can't check. LongTail Lens generates a Solana token due-diligence report where every single number shows where it came from — the exact CoinGecko API endpoint, and when it was fetched." |
| 0:15–0:40 | Click **BONK** preset, report loads; scroll snapshot | "One click on a preset — or search any CoinGecko token — and you get price, market cap, FDV, volume, and 24h/7d/30d changes. Note the source line under the section: endpoint and timestamp." |
| 0:40–1:05 | Chart section; switch 7d → 90d | "The chart comes from CoinGecko's market_chart endpoint. Derived metrics — range change, volatility as daily-return standard deviation, ATH drawdown, volume-to-market-cap liquidity — are computed locally, and the formulas are printed right here." |
| 1:05–1:30 | Peers table + risk flags | "Same-category peers from the markets endpoint, with our token highlighted. Then rule-based risk flags: each one is a transparent threshold over the numbers above, explained in plain English — not a black-box score." |
| 1:30–1:55 | Solana on-chain mint panel | "Because this token lives on Solana, Lens cross-checks the chain itself: mint supply, decimals, and whether mint or freeze authority still exists — straight from Solana mainnet RPC." |
| 1:55–2:15 | Copy shareable link, paste in a fresh tab, report restores | "Every report is a link. Token and range live in the URL, so a report you share is the report they see." |
| 2:15–2:30 | Sources & attribution section; end card | "If CoinGecko rate-limits us, the app says so — it never invents a number. Data by CoinGecko API, built on Solana, for the Long Tail hackathon. LongTail Lens — check the source, not the hype." |

## Recording checklist

- [ ] Pre-load one report before recording so the live take is a cache-fast reload; if a real 429 appears, keep it in — it demonstrates the honest-error design (then retry once).
- [ ] Hide bookmarks bar / personal tabs; use a clean browser profile.
- [ ] Captions: burn in or upload .srt — judges may watch muted.
- [ ] Upload unlisted/public to YouTube or Loom; verify the link opens in an incognito window.
- [ ] End card text: project name, GitHub URL, live URL, "Data: CoinGecko API · Chain: Solana".
