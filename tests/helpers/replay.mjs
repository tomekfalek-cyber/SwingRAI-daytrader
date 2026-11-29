// Odtwarzanie rynku dla worker.js: mock Bybit (kline/tickers/orderbook), Fear&Greed, KV, zegar. Dane syntetyczne albo z CSV.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const SYMS = { BTCUSDT: [95000, 0.0012], ETHUSDT: [3500, 0.0016], SOLUSDT: [180, 0.0022], XRPUSDT: [2.4, 0.002], PEPEUSDT: [0.000012, 0.0032] };

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Syntetyczne świece 5m: błądzenie losowe z dryfem (regime: up|down|flat). */
export function synthData({ seed = 12345, days = 1, hist = 1500, drift = 0.00008, start = Date.UTC(2026, 10, 30) } = {}) {
  const rnd = mulberry32(seed), gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  const N = hist + days * 288 + 10, t0 = start - hist * 300000, data = {};
  for (const [sym, [p0, v]] of Object.entries(SYMS)) {
    const b = []; let p = p0;
    for (let i = 0; i < N; i++) { const o = p; p = o * Math.exp(drift + gauss() * v); b.push({ t: t0 + i * 300000, o, h: Math.max(o, p) * (1 + Math.abs(gauss()) * v * 0.35), l: Math.min(o, p) * (1 - Math.abs(gauss()) * v * 0.35), c: p, v: 50 + rnd() * 100 }); }
    data[sym] = b;
  }
  return { data, hist };
}

/** CSV Bybit/własny: ts(ms lub s), open, high, low, close, volume (nagłówek opcjonalny). */
export function parseBarsCsv(text) {
  const out = [];
  for (const line of text.trim().split(/\r?\n/)) {
    const p = line.split(/[;,]/); let t = +p[0]; if (!isFinite(t)) continue; if (t < 1e11) t *= 1000;
    out.push({ t, o: +p[1], h: +p[2], l: +p[3], c: +p[4], v: +p[5] || 0 });
  }
  return out.sort((a, b) => a.t - b.t);
}

export async function createReplay({ data, hist, workerUrl, config = {}, state = null, withTestExports = false }) {
  let IDX = hist;
  const agg = (b, mins, limit) => { const k = mins / 5, out = []; for (let e = IDX - ((IDX + 1) % k); e >= k - 1 && out.length < limit; e -= k) { const st = e - k + 1; let h = -1e99, l = 1e99, v = 0; for (let j = st; j <= e; j++) { h = Math.max(h, b[j].h); l = Math.min(l, b[j].l); v += b[j].v; } out.push([String(b[st].t), String(b[st].o), String(h), String(l), String(b[e].c), String(v), '0']); } return out; };
  const jr = o => ({ ok: true, status: 200, json: async () => o, text: async () => JSON.stringify(o) });
  const first = Object.values(data)[0];
  const realFetch = globalThis.fetch, realST = globalThis.setTimeout, RealDate = Date;
  globalThis.fetch = async (url) => {
    const u = new URL(String(url)), d = data[u.searchParams.get('symbol')] || first;
    if (u.pathname === '/v5/market/kline') { const iv = u.searchParams.get('interval'); const mins = iv === 'D' ? 1440 : iv === 'W' ? 10080 : +iv; return jr({ retCode: 0, result: { list: agg(d, mins, +u.searchParams.get('limit') || 200) } }); }
    if (u.pathname === '/v5/market/tickers') return jr({ retCode: 0, result: { list: [{ lastPrice: String(d[IDX].c) }] } });
    if (u.pathname === '/v5/market/orderbook') { const p = d[IDX].c; return jr({ retCode: 0, result: { b: [[String(p * 0.9999), '10']], a: [[String(p * 1.0001), '9']] } }); }
    if (String(url).includes('alternative.me')) return jr({ data: [{ value: '55', value_classification: 'Neutral' }] });
    return jr({});
  };
  globalThis.setTimeout = fn => { Promise.resolve().then(fn); return 0; };
  let NOW = 0; globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(NOW); } static now() { return NOW; } };

  const store = new Map();
  const KV = { get: async k => store.has(k) ? store.get(k) : null, put: async (k, v) => { store.set(k, String(v)); }, delete: async k => { store.delete(k); } };
  store.set('config', JSON.stringify({ active: true, mode: 'paper', tp: 0.02, sl: 0.01, trail: 0.008, maxPos: 3, posSize: 12, riskPct: 1.25, paperBalance: 1000, minScore: 45, fgMin: 10, revxApiKey: '', revxPrivKey: '', tgToken: '', tgChat: '', ...config }));
  if (state) store.set('state', JSON.stringify(state));
  const env = { SWINGAI_REVOLUT_KV: KV, AUTH_SECRET: 'x' };

  let url = workerUrl;
  if (withTestExports) { // dokleja eksport funkcji pomocniczych do KOPII modułu (oryginał bez zmian)
    const src = readFileSync(new URL(workerUrl), 'utf8') + '\nexport const __test = { aiEdgeStatus, buildEdgeReport, formatEdgeReport, killSwitchCheck, spearman, resolveShadows, openShadow };\n';
    const f = join(mkdtempSync(join(tmpdir(), 'wk-')), 'w.mjs'); writeFileSync(f, src); url = 'file://' + f;
  }
  const mod = await import(url.href || url);
  const read = () => JSON.parse(store.get('state') || '{}');
  return {
    mod, env, store, read, hist, data,
    async step(c) { IDX = hist + c; NOW = first[IDX].t + 300000; let pr; await mod.default.scheduled({}, env, { waitUntil: p => { pr = p; } }); await pr; return read(); },
    now: () => NOW, RealDate,
    restore() { globalThis.fetch = realFetch; globalThis.setTimeout = realST; globalThis.Date = RealDate; }
  };
}
