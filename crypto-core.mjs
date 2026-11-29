// crypto-core.mjs — czysta logika daytrade crypto (fee, bez look-ahead)
export const FEE = 0.0009;
export const DEFAULTS = {
  riskPct: 1.0, slPct: 0.008, tpPct: 0.016, maxTradesDay: 8,
  cooldown: 3, warmup: 80, minVolR: 0.45, timeStopBars: 36
};
export function sessionKey(t) { return new Date(t).toISOString().slice(0, 10); }
export function prepare(bars) {
  const n = bars.length, ret = new Array(n).fill(0), volR = new Array(n).fill(1);
  for (let i = 1; i < n; i++) ret[i] = (bars[i].c - bars[i - 1].c) / bars[i - 1].c;
  for (let i = 20; i < n; i++) {
    let s = 0; for (let j = i - 20; j < i; j++) s += bars[j].v || 1;
    volR[i] = s > 0 ? (bars[i].v || 1) / (s / 20) : 1;
  }
  const rsi = new Array(n).fill(50);
  let avgU = 0, avgD = 0;
  for (let i = 1; i < n; i++) {
    const d = bars[i].c - bars[i - 1].c, u = d > 0 ? d : 0, dn = d < 0 ? -d : 0;
    if (i <= 14) { avgU += u; avgD += dn; if (i === 14) { avgU /= 14; avgD /= 14; rsi[i] = avgD === 0 ? 100 : 100 - 100 / (1 + avgU / avgD); } }
    else { avgU = (avgU * 13 + u) / 14; avgD = (avgD * 13 + dn) / 14; rsi[i] = avgD === 0 ? 100 : 100 - 100 / (1 + avgU / avgD); }
  }
  const ema20 = new Array(n).fill(NaN);
  let k = 2 / 21, e = bars[0].c;
  for (let i = 0; i < n; i++) { e = i === 0 ? bars[i].c : bars[i].c * k + e * (1 - k); ema20[i] = e; }
  return { bars, ret, volR, rsi, ema20 };
}
export function signalAt(ctx, i, cfg = DEFAULTS) {
  if (i < cfg.warmup || i >= ctx.bars.length - 1) return null;
  if (ctx.volR[i] < cfg.minVolR) return null;
  const c = ctx.bars[i].c, e = ctx.ema20[i], r = ctx.rsi[i];
  const mom3 = i >= 3 ? (c - ctx.bars[i - 3].c) / ctx.bars[i - 3].c : 0;
  if (r <= 42 && mom3 > -0.01 && c >= e * 0.998) return { i, side: 'LONG', setup: 'bounce', score: 50 + (42 - r) };
  if (c > e && mom3 > 0.004 && r >= 48 && r <= 68) return { i, side: 'LONG', setup: 'momentum', score: 55 + Math.min(15, mom3 * 1000) };
  if (r >= 58 && mom3 < 0.01 && c <= e * 1.002) return { i, side: 'SHORT', setup: 'fade', score: 50 + (r - 58) };
  if (c < e && mom3 < -0.004 && r <= 52 && r >= 32) return { i, side: 'SHORT', setup: 'momentum', score: 55 + Math.min(15, -mom3 * 1000) };
  return null;
}
export function simulateTrade(ctx, sig, cfg = DEFAULTS) {
  const b = ctx.bars, e = sig.i + 1;
  if (e >= b.length) return null;
  const dir = sig.side === 'LONG' ? 1 : -1, fee = FEE;
  const entry = b[e].o * (1 + dir * fee);
  const sl = entry * (1 - dir * cfg.slPct), tp = entry * (1 + dir * cfg.tpPct);
  const rt = entry * fee * 2, stopDist = Math.abs(entry - sl);
  if (stopDist <= 0) return null;
  let exitPx = null, why = null, j = e;
  for (; j < b.length; j++) {
    const bar = b[j];
    if (dir === 1) { if (bar.l <= sl) { exitPx = sl; why = 'stop'; break; } if (bar.h >= tp) { exitPx = tp; why = 'target'; break; } }
    else { if (bar.h >= sl) { exitPx = sl; why = 'stop'; break; } if (bar.l <= tp) { exitPx = tp; why = 'target'; break; } }
    if (j - e + 1 >= cfg.timeStopBars) { exitPx = bar.c; why = 'time'; break; }
  }
  if (exitPx == null) { j = b.length - 1; exitPx = b[j].c; why = 'end'; }
  const exitFill = exitPx * (1 - dir * fee);
  const netR = ((exitFill - entry) * dir - rt) / stopDist;
  return { entryIdx: e, exitIdx: j, side: sig.side, setup: sig.setup, exit: why, day: sessionKey(b[e].t), netR, score: sig.score, bars: j - e + 1 };
}
export function backtest(bars, over = {}) {
  const cfg = { ...DEFAULTS, ...over }, ctx = prepare(bars), trades = [], dayN = {};
  let free = 0;
  for (let i = cfg.warmup; i < bars.length - 1; i++) {
    if (i < free) continue;
    const sig = signalAt(ctx, i, cfg); if (!sig) continue;
    const day = sessionKey(bars[i].t); if ((dayN[day] || 0) >= cfg.maxTradesDay) continue;
    const tr = simulateTrade(ctx, sig, cfg); if (!tr) continue;
    trades.push(tr); dayN[tr.day] = (dayN[tr.day] || 0) + 1; free = tr.exitIdx + 1 + cfg.cooldown;
  }
  return { trades, cfg, ctx };
}
export function summarize(trades) {
  const n = trades.length; if (!n) return { n: 0, sredniaR: 0, sumaR: 0, winrate: 0 };
  const wins = trades.filter(t => t.netR > 0), sumaR = trades.reduce((s, t) => s + t.netR, 0);
  return { n, sredniaR: +(sumaR / n).toFixed(3), sumaR: +sumaR.toFixed(2), winrate: +(100 * wins.length / n).toFixed(1) };
}
export function perSetup(trades, minN = 20) {
  const g = new Map();
  for (const t of trades) { const k = t.setup + '/' + t.side; if (!g.has(k)) g.set(k, []); g.get(k).push(t); }
  return [...g.entries()].map(([setup, arr]) => {
    const s = summarize(arr);
    return { setup, n: s.n, sredniaR: s.sredniaR, winrate: s.winrate, sumaR: s.sumaR, wiarygodne: s.n >= minN, allowed: s.n >= minN && s.sredniaR > 0 };
  }).sort((a, b) => b.n - a.n);
}
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function randomBaseline(res, runs = 200, seed = 7) {
  const { ctx, cfg, trades } = res, rng = mulberry32(seed), n = trades.length;
  if (!n) return [];
  const elig = []; for (let i = cfg.warmup; i < ctx.bars.length - 1; i++) if (ctx.volR[i] >= cfg.minVolR) elig.push(i);
  const out = [];
  for (let r = 0; r < runs; r++) {
    const picks = new Set(); while (picks.size < Math.min(n, elig.length)) picks.add(elig[Math.floor(rng() * elig.length)]);
    let free = 0, sum = 0;
    for (const i of [...picks].sort((a, b) => a - b)) {
      if (i < free) continue;
      const side = rng() < 0.5 ? 'SHORT' : 'LONG';
      const tr = simulateTrade(ctx, { i, side, setup: 'rand', score: 50 }, cfg);
      if (!tr) continue; sum += tr.netR; free = tr.exitIdx + 1 + cfg.cooldown;
    }
    out.push(sum);
  }
  return out;
}
export function percentileOf(value, arr) {
  if (!arr.length) return null;
  return +(100 * arr.filter(x => x < value).length / arr.length).toFixed(1);
}
export function walkForward(bars, opts = {}) {
  const trainBars = opts.trainBars || 2000, testBars = opts.testBars || 500, step = opts.stepBars || testBars;
  const windows = [], oosTrades = [];
  for (let start = 0; start + trainBars + testBars < bars.length; start += step) {
    const train = bars.slice(start, start + trainBars);
    const test = bars.slice(Math.max(0, start + trainBars - 80), start + trainBars + testBars);
    let best = null;
    for (const tp of [0.012, 0.016, 0.022]) {
      const res = backtest(train, { tpPct: tp }); const s = summarize(res.trades);
      if (s.n >= 15 && (!best || s.sredniaR > best.sredniaR)) best = { tpPct: tp, ...s };
    }
    const tpPct = best ? best.tpPct : DEFAULTS.tpPct;
    const testRes = backtest(test, { tpPct });
    const t0 = bars[start + trainBars].t;
    const pure = testRes.trades.filter(t => testRes.ctx.bars[t.entryIdx].t >= t0);
    const s = summarize(pure);
    windows.push({ trainN: best ? best.n : 0, trainR: best ? best.sredniaR : 0, testN: s.n, testSredniaR: s.sredniaR, tpPct });
    oosTrades.push(...pure);
  }
  return { windows, oosTrades, oos: summarize(oosTrades), setups: perSetup(oosTrades) };
}
export function verdict(oos, windows, percentile, criteria = {}) {
  const minN = criteria.minN || 80, minR = criteria.minR || 0.05, minWinFrac = criteria.minWinFrac || 0.6;
  const checks = [
    { kryterium: '>= ' + minN + ' transakcji OOS', wartosc: oos.n, ok: oos.n >= minN },
    { kryterium: 'srednia R OOS >= ' + minR, wartosc: oos.sredniaR, ok: oos.sredniaR >= minR },
    { kryterium: '>= ' + (minWinFrac * 100) + '% okien testowych na plusie', wartosc: (windows.filter(w => w.testN > 0 && w.testSredniaR > 0).length) + '/' + windows.filter(w => w.testN > 0).length, ok: windows.filter(w => w.testN > 0).length > 0 && windows.filter(w => w.testN > 0 && w.testSredniaR > 0).length / windows.filter(w => w.testN > 0).length >= minWinFrac },
    { kryterium: 'lepsza niz >= 90% losowych', wartosc: percentile, ok: percentile != null && percentile >= 90 }
  ];
  return { pass: checks.every(c => c.ok), checks };
}
export function demoBars(days = 90, seed = 11) {
  let s = seed;
  const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());
  const out = []; let p = 100; const start = Date.UTC(2026, 0, 5);
  for (let t = start; t < start + days * 864e5; t += 3e5) {
    const ret = gauss() * 0.002, o = p; p = o * Math.exp(ret);
    out.push({ t, o, h: Math.max(o, p) * (1 + Math.abs(gauss()) * 0.0008), l: Math.min(o, p) * (1 - Math.abs(gauss()) * 0.0008), c: p, v: 500 + r() * 1500 });
  }
  return out;
}
export function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/);
  const head = lines[0].toLowerCase().split(/[;,]/).map(s => s.trim());
  const ix = (...names) => head.findIndex(h => names.includes(h));
  const it = ix('datetime', 'time', 'date', 'timestamp'), io ex = ix('open', 'o'), ih = ix('high', 'h');
  const il = ix('low', 'l'), ic = ix('close', 'c'), iv = ix('volume', 'v', 'vol');
  if ([it, io, ih, il, ic].some(x => x < 0)) throw new Error('CSV: datetime,open,high,low,close');
  const out = [];
  for (let r = 1; r < lines.length; r++) {
    const p = lines[r].split(/[;,]/);
    let t = /^\d+$/.test(p[it]) ? +p[it] : Date.parse(p[it].includes('T') ? p[it] : p[it].replace(' ', 'T') + 'Z');
    if (t < 1e11) t *= 1000;
    const bar = { t, o: +p[io], h: +p[ih], l: +p[il], c: +p[ic], v: iv >= 0 ? +p[iv] || 0 : 1 };
    if (Number.isFinite(bar.t) && bar.h >= bar.l && bar.c > 0) out.push(bar);
  }
  return out.sort((a, b) => a.t - b.t);
}
