'use strict';
const PRESETS = [
  { id: 'solana', label: 'SOL · Solana' },
  { id: 'jupiter-exchange-solana', label: 'JUP · Jupiter' },
  { id: 'bonk', label: 'BONK' },
  { id: 'pyth-network', label: 'PYTH' },
  { id: 'dogwifcoin', label: 'WIF · dogwifhat' },
  { id: 'raydium', label: 'RAY · Raydium' },
];
let state = { token: 'solana', days: 30 };

const $ = (s) => document.querySelector(s);
const fmtUsd = (n) => n == null ? '—' : '$' + Number(n).toLocaleString('en-US', { maximumFractionDigits: n < 1 ? 6 : 2 });
const fmtPct = (n) => n == null ? '—' : (n >= 0 ? '+' : '') + Number(n).toFixed(2) + '%';
const fmtNum = (n) => n == null ? '—' : Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function sourceLine(src) {
  if (!src) return '';
  return `Source: ${esc(src.endpoint)} · fetched ${esc(src.fetchedAt)}${src.error ? ' · ERROR: ' + esc(src.error) : ''}`;
}

async function loadReport() {
  const status = $('#status');
  status.className = 'status';
  status.textContent = `Loading report for ${state.token} (${state.days}d)…`;
  $('#report').hidden = true;
  const url = `/api/report?token=${encodeURIComponent(state.token)}&days=${state.days}`;
  try {
    const res = await fetch(url);
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    render(data);
    history.replaceState(null, '', `?token=${encodeURIComponent(state.token)}&days=${state.days}`);
    status.textContent = '';
  } catch (e) {
    status.className = 'status error';
    status.textContent = `Could not load report: ${e.message}. No data is shown rather than invented data — if this is a CoinGecko 429, wait a minute and retry.`;
  }
}

function render(r) {
  const srcFor = (section) => (r.sources || []).find((s) => s.section === section);
  const snap = r.snapshot;
  $('#snapshotCard').innerHTML = `
    <h2>${r.token.image ? `<img src="${esc(r.token.image)}" alt="" width="28" height="28" style="vertical-align:-6px"> ` : ''}${esc(r.token.name)} (${esc(r.token.symbol)})${r.token.rank ? ` · Market cap rank #${r.token.rank}` : ''}</h2>
    ${r.token.description ? `<p>${esc(r.token.description)}…</p>` : ''}
    <div class="grid">
      <div class="metric"><div class="label">Price</div><div class="value">${fmtUsd(snap.priceUsd)}</div></div>
      <div class="metric"><div class="label">Market cap</div><div class="value">${fmtUsd(snap.marketCapUsd)}</div></div>
      <div class="metric"><div class="label">Fully diluted value</div><div class="value">${fmtUsd(snap.fdvUsd)}</div></div>
      <div class="metric"><div class="label">24h volume</div><div class="value">${fmtUsd(snap.volume24hUsd)}</div></div>
      <div class="metric"><div class="label">24h / 7d / 30d</div><div class="value"><span class="${snap.change24hPct >= 0 ? 'pos' : 'neg'}">${fmtPct(snap.change24hPct)}</span> / <span class="${snap.change7dPct >= 0 ? 'pos' : 'neg'}">${fmtPct(snap.change7dPct)}</span> / <span class="${snap.change30dPct >= 0 ? 'pos' : 'neg'}">${fmtPct(snap.change30dPct)}</span></div></div>
      <div class="metric"><div class="label">All-time high</div><div class="value">${fmtUsd(snap.athUsd)}</div></div>
      <div class="metric"><div class="label">Circulating / total supply</div><div class="value">${fmtNum(snap.circulatingSupply)} / ${fmtNum(snap.totalSupply)}</div></div>
    </div>
    <p class="source">${sourceLine(srcFor('snapshot'))}</p>`;

  drawChart(r.chart.points || []);
  const d = r.derived;
  $('#derived').innerHTML = `
    <div class="grid">
      <div class="metric"><div class="label">Range change (${r.chart.days}d)</div><div class="value">${fmtPct(d.rangeChangePct)}</div></div>
      <div class="metric"><div class="label">Volatility (daily-return σ)</div><div class="value">${d.volatilityPct == null ? '—' : d.volatilityPct.toFixed(2) + '%'}</div></div>
      <div class="metric"><div class="label">Drawdown from ATH</div><div class="value">${fmtPct(d.athDrawdownPct)}</div></div>
      <div class="metric"><div class="label">Liquidity: 24h vol / mcap</div><div class="value">${d.volumeToMcap == null ? '—' : (d.volumeToMcap * 100).toFixed(2) + '%'}</div></div>
    </div>
    <p>Derived metrics are computed locally from the CoinGecko data above; formulas: range change = last/first − 1 over the chart series; volatility = standard deviation of daily log returns; liquidity ratio = 24h volume ÷ market cap.</p>`;
  $('#chartSource').textContent = sourceLine(srcFor('chart'));

  const peersCard = $('#peersCard');
  if (r.peers && r.peers.length) {
    peersCard.innerHTML = `<h2>Category peers${r.category ? ` — ${esc(r.category)}` : ''}</h2>
      <table><thead><tr><th>Token</th><th>Price</th><th>Market cap</th><th>24h</th></tr></thead><tbody>
      ${r.peers.map((p) => `<tr class="${p.isSelf ? 'self' : ''}"><td>${esc(p.name)} (${esc(p.symbol)})</td><td>${fmtUsd(p.price)}</td><td>${fmtUsd(p.marketCap)}</td><td class="${p.change24hPct >= 0 ? 'pos' : 'neg'}">${fmtPct(p.change24hPct)}</td></tr>`).join('')}
      </tbody></table><p class="source">${sourceLine(srcFor('peers'))}</p>`;
  } else {
    peersCard.innerHTML = `<h2>Category peers</h2><p>Peer data unavailable for this token right now (no category listed, or the category endpoint errored). Nothing is shown instead of guessing.</p><p class="source">${sourceLine(srcFor('peers'))}</p>`;
  }

  $('#riskCard').innerHTML = `<h2>Rule-based risk flags</h2>
    <p>Simple, explainable rules run over the numbers above — not a rating, not advice.</p>
    ${(r.riskFlags || []).map((f) => `<div class="flag ${esc(f.level)}"><strong>${esc(f.level.toUpperCase())}</strong> — ${esc(f.text)}</div>`).join('')}`;

  const oc = r.onchain;
  $('#onchainCard').innerHTML = oc ? `<h2>Solana on-chain mint</h2>
    ${oc.error ? `<p>On-chain lookup failed: ${esc(oc.error)}</p>` : `
    <div class="grid">
      <div class="metric"><div class="label">Mint</div><div class="value" style="font-size:.8rem;word-break:break-all">${esc(oc.mint)}</div></div>
      <div class="metric"><div class="label">On-chain supply (UI)</div><div class="value">${fmtNum(oc.supplyUi)}</div></div>
      <div class="metric"><div class="label">Decimals</div><div class="value">${oc.decimals ?? '—'}</div></div>
      <div class="metric"><div class="label">Mint authority</div><div class="value" style="font-size:.8rem;word-break:break-all">${esc(oc.mintAuthority || 'None (revoked / fixed supply)')}</div></div>
      <div class="metric"><div class="label">Freeze authority</div><div class="value" style="font-size:.8rem;word-break:break-all">${esc(oc.freezeAuthority || 'None')}</div></div>
    </div>`}
    <p class="source">Source: Solana JSON-RPC getTokenSupply + getAccountInfo via ${esc(oc.rpc)} · fetched ${esc(oc.fetchedAt)}</p>`
    : `<h2>Solana on-chain mint</h2><p>CoinGecko does not list a Solana mint address for this token, so no on-chain panel is shown.</p>`;

  $('#sourceList').innerHTML = (r.sources || []).map((s) => `<li><strong>${esc(s.section)}</strong>: ${esc(s.endpoint)} — fetched ${esc(s.fetchedAt)}${s.error ? ' — ' + esc(s.error) : ''}</li>`).join('');
  $('#generatedAt').textContent = r.generatedAt;
  $('#disclaimer').textContent = r.disclaimer;
  $('#report').hidden = false;
}

function drawChart(points) {
  const canvas = $('#chart');
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!points.length) { ctx.fillText('No chart data', 10, 20); return; }
  const vals = points.map((p) => p[1]);
  const min = Math.min(...vals), max = Math.max(...vals);
  const pad = (max - min) * 0.08 || 1;
  const x = (i) => (i / (points.length - 1)) * (canvas.width - 16) + 8;
  const y = (v) => canvas.height - 12 - ((v - (min - pad)) / ((max + pad) - (min - pad))) * (canvas.height - 24);
  ctx.beginPath();
  points.forEach((p, i) => { i === 0 ? ctx.moveTo(x(i), y(p[1])) : ctx.lineTo(x(i), y(p[1])); });
  ctx.strokeStyle = '#7c4dff'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#888'; ctx.font = '12px system-ui';
  ctx.fillText(`High ${fmtUsd(max)}`, 8, 14);
  ctx.fillText(`Low ${fmtUsd(min)}`, 8, canvas.height - 2);
}

function init() {
  const presetBox = $('#presets');
  PRESETS.forEach((p) => {
    const b = document.createElement('button');
    b.textContent = p.label;
    b.onclick = () => { state.token = p.id; loadReport(); };
    presetBox.appendChild(b);
  });
  document.querySelectorAll('.ranges button').forEach((b) => {
    b.onclick = () => {
      document.querySelectorAll('.ranges button').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      state.days = Number(b.dataset.days);
      loadReport();
    };
  });
  $('#searchForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const q = $('#searchInput').value.trim();
    if (!q) return;
    const box = $('#searchResults');
    box.textContent = 'Searching CoinGecko…';
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || res.status);
      if (!data.coins.length) { box.textContent = 'No matches on CoinGecko.'; return; }
      box.innerHTML = '';
      data.coins.forEach((c) => {
        const a = document.createElement('a');
        a.href = '#'; a.textContent = `${c.name} (${c.symbol})`;
        a.onclick = (ev) => { ev.preventDefault(); state.token = c.id; loadReport(); };
        box.appendChild(a);
      });
    } catch (err) { box.textContent = `Search failed: ${err.message}`; }
  });
  $('#copyLink').onclick = async () => {
    try { await navigator.clipboard.writeText(location.href); $('#copyLink').textContent = 'Link copied ✓'; }
    catch (_) { $('#copyLink').textContent = location.href; }
    setTimeout(() => { $('#copyLink').textContent = 'Copy shareable link'; }, 2000);
  };
  const params = new URLSearchParams(location.search);
  if (params.get('token')) state.token = params.get('token');
  if ([7, 30, 90].includes(Number(params.get('days')))) {
    state.days = Number(params.get('days'));
    document.querySelectorAll('.ranges button').forEach((x) => x.classList.toggle('active', Number(x.dataset.days) === state.days));
  }
  loadReport();
}
init();
